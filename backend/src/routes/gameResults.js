const express = require('express');
const axios = require('axios');
const { db } = require('../database/schema');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Verify Lichess game and process results
router.post('/verify/:matchCode', authMiddleware, async (req, res) => {
  try {
    const { matchCode } = req.params;
    const { lichess_game_url, lichess_game_id } = req.body;

    // Get match
    const match = db.prepare(`
      SELECT m.*, 
             p1.username as player1_username, p1.lichess_username as player1_lichess,
             p2.username as player2_username, p2.lichess_username as player2_lichess
      FROM matches m
      JOIN users p1 ON m.player1_id = p1.id
      LEFT JOIN users p2 ON m.player2_id = p2.id
      WHERE m.match_code = ? AND m.status = 'pending_game'
    `).get(matchCode);

    if (!match) {
      return res.status(404).json({ error: 'Match not found or not in pending state' });
    }

    // Verify user is part of match
    if (match.player1_id !== req.user.id && match.player2_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to verify this match' });
    }

    // Get game ID from URL if provided
    let gameId = lichess_game_id;
    if (!gameId && lichess_game_url) {
      const urlParts = lichess_game_url.split('/');
      gameId = urlParts[urlParts.length - 1];
    }

    if (!gameId) {
      return res.status(400).json({ error: 'Lichess game ID or URL required' });
    }

    // Fetch game from Lichess
    let gameData;
    try {
      const response = await axios.get(`https://lichess.org/api/game/${gameId}`, {
        timeout: 5000
      });
      gameData = response.data;
    } catch (lichessError) {
      if (lichessError.response?.status === 404) {
        return res.status(400).json({ error: 'Game not found on Lichess' });
      }
      throw lichessError;
    }

    // Validate game
    const errors = [];

    // Check time control
    if (gameData.speed !== match.time_control) {
      errors.push(`Game time control (${gameData.speed}) doesn't match match time control (${match.time_control})`);
    }

    // Check game type (rated/casual)
    if (gameData.rated !== (match.game_type === 'rated')) {
      errors.push(`Game type doesn't match (expected ${match.game_type})`);
    }

    // Check players
    const playerColors = ['white', 'black'];
    const players = gameData.players || [];
    const playerNames = players.map(p => p.user.name.toLowerCase());
    
    const player1Lichess = match.player1_lichess?.toLowerCase();
    const player2Lichess = match.player2_lichess?.toLowerCase();

    if (!playerNames.includes(player1Lichess)) {
      errors.push(`Player 1 (${match.player1_username}) not found in game`);
    }
    if (!playerNames.includes(player2Lichess)) {
      errors.push(`Player 2 (${match.player2_username}) not found in game`);
    }

    // Check game status
    if (gameData.status !== 'finished') {
      errors.push('Game is not finished');
    }

    if (errors.length > 0) {
      return res.status(400).json({ 
        error: 'Game validation failed',
        details: errors,
        game_data: {
          id: gameData.id,
          status: gameData.status,
          speed: gameData.speed,
          rated: gameData.rated,
          players: playerNames
        }
      });
    }

    // Determine winner
    let winnerId = null;
    let result = 'draw';

    if (gameData.winner) {
      result = gameData.winner.color === 'white' ? 'white' : 'black';
      
      const winnerColor = gameData.winner.color;
      if (winnerColor === 'white' && players[0]?.user.name.toLowerCase() === player1Lichess) {
        winnerId = match.player1_id;
      } else if (winnerColor === 'black' && players[1]?.user.name.toLowerCase() === player1Lichess) {
        winnerId = match.player1_id;
      } else if (winnerColor === 'white' && players[0]?.user.name.toLowerCase() === player2Lichess) {
        winnerId = match.player2_id;
      } else if (winnerColor === 'black' && players[1]?.user.name.toLowerCase() === player2Lichess) {
        winnerId = match.player2_id;
      }
    }

    // Process payout
    const payout = db.transaction(() => {
      let winnerPayout = 0;
      let player1PayoutChange = 0;
      let player2PayoutChange = 0;

      if (winnerId) {
        // Winner takes all minus platform fee
        winnerPayout = match.total_pot - match.platform_fee;
        
        if (winnerId === match.player1_id) {
          winnerPayout = winnerPayout;
          player1PayoutChange = match.stake_amount + winnerPayout;
          player2PayoutChange = -match.stake_amount;
          
          // Update winner stats
          db.prepare(`
            UPDATE users 
            SET wallet_balance = wallet_balance + ?,
                locked_balance = locked_balance - ?,
                total_winnings = total_winnings + ?,
                total_fees_paid = total_fees_paid + ?,
                matches_won = matches_won + 1,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(winnerPayout + match.stake_amount, match.stake_amount, winnerPayout, match.platform_fee, match.player1_id);
          
          db.prepare(`
            UPDATE users 
            SET locked_balance = locked_balance - ?,
                matches_lost = matches_lost + 1,
                total_staked = total_staked + ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(match.stake_amount, match.stake_amount, match.player2_id);
        } else {
          winnerPayout = winnerPayout;
          player1PayoutChange = -match.stake_amount;
          player2PayoutChange = match.stake_amount + winnerPayout;

          db.prepare(`
            UPDATE users 
            SET locked_balance = locked_balance - ?,
                matches_lost = matches_lost + 1,
                total_staked = total_staked + ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(match.stake_amount, match.stake_amount, match.player1_id);
          
          db.prepare(`
            UPDATE users 
            SET wallet_balance = wallet_balance + ?,
                locked_balance = locked_balance - ?,
                total_winnings = total_winnings + ?,
                total_fees_paid = total_fees_paid + ?,
                matches_won = matches_won + 1,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(winnerPayout + match.stake_amount, match.stake_amount, winnerPayout, match.platform_fee, match.player2_id);
        }
      } else {
        // Draw - refund both stakes
        player1PayoutChange = match.stake_amount;
        player2PayoutChange = match.stake_amount;

        db.prepare(`
          UPDATE users 
          SET wallet_balance = wallet_balance + ?,
              locked_balance = locked_balance - ?,
              matches_draw = matches_draw + 1,
              total_staked = total_staked + ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id IN (?, ?)
        `).run(match.stake_amount, match.stake_amount, match.stake_amount, match.player1_id, match.player2_id);
      }

      // Update match
      db.prepare(`
        UPDATE matches 
        SET status = 'completed',
            winner_id = ?,
            payout_amount = ?,
            lichess_game_id = ?,
            lichess_game_url = ?,
            game_completed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(winnerId, winnerPayout || 0, gameId, `https://lichess.org/${gameId}`, match.id);

      // Record transactions
      const getBalance = (userId) => {
        return db.prepare('SELECT wallet_balance FROM users WHERE id = ?').get(userId).wallet_balance;
      };

      db.prepare(`
        INSERT INTO transactions (user_id, match_id, type, amount, fee, balance_after, description)
        VALUES (?, ?, 'payout', ?, 0, ?, 'Payout from match ' || ?)
      `).run(match.player1_id, match.id, player1PayoutChange, getBalance(match.player1_id), matchCode);

      if (match.player2_id) {
        db.prepare(`
          INSERT INTO transactions (user_id, match_id, type, amount, fee, balance_after, description)
          VALUES (?, ?, 'payout', ?, 0, ?, 'Payout from match ' || ?)
        `).run(match.player2_id, match.id, player2PayoutChange, getBalance(match.player2_id), matchCode);
      }

      return {
        result: winnerId ? 'win' : 'draw',
        winner: winnerId ? (winnerId === match.player1_id ? match.player1_username : match.player2_username) : null,
        winner_id: winnerId,
        payout: winnerPayout,
        platform_fee: match.platform_fee,
        total_pot: match.total_pot
      };
    })();

    res.json({
      message: 'Game verified and payout processed successfully',
      result: payout,
      game: {
        id: gameId,
        url: `https://lichess.org/${gameId}`,
        status: gameData.status,
        winner_color: gameData.winner?.color,
        players: playerNames
      }
    });

  } catch (error) {
    console.error('Game verification error:', error);
    res.status(500).json({ error: 'Failed to verify game' });
  }
});

// Report game result manually (for disputes)
router.post('/report/:matchCode', authMiddleware, async (req, res) => {
  try {
    const { matchCode } = req.params;
    const { result, reason } = req.body;

    const match = db.prepare(`
      SELECT * FROM matches 
      WHERE match_code = ? AND status = 'pending_game'
    `).get(matchCode);

    if (!match) {
      return res.status(404).json({ error: 'Match not found or not in pending state' });
    }

    if (match.player1_id !== req.user.id && match.player2_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Create dispute record
    db.prepare(`
      INSERT INTO audit_logs (user_id, action, details, ip_address)
      VALUES (?, 'game_dispute', ?, ?)
    `).run(req.user.id, JSON.stringify({ match_code: matchCode, result, reason }), req.ip);

    res.json({
      message: 'Dispute reported. Admin will review.',
      match_code: matchCode
    });
  } catch (error) {
    console.error('Dispute report error:', error);
    res.status(500).json({ error: 'Failed to report dispute' });
  }
});

module.exports = router;
