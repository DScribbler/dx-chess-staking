const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../database/schema');
const { authMiddleware } = require('../middleware/auth');
const crypto = require('crypto');

const router = express.Router();

// Generate unique match code
const generateMatchCode = () => {
  return `DX${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
};

// Get platform fee percentage
const getPlatformFee = (totalPot) => {
  const feePercentage = parseFloat(process.env.PLATFORM_FEE_PERCENTAGE) || 1.5;
  return Math.round(totalPot * (feePercentage / 100) * 100) / 100;
};

// Create a new match/challenge
router.post('/create', authMiddleware, [
  body('stake_amount')
    .isFloat({ min: parseInt(process.env.MIN_STAKE_AMOUNT) || 500 })
    .withMessage(`Minimum stake amount is ₦${process.env.MIN_STAKE_AMOUNT || 500}`),
  body('time_control')
    .isIn(['blitz', 'rapid', 'classical'])
    .withMessage('Time control must be blitz, rapid, or classical'),
  body('game_type')
    .optional()
    .isIn(['rated', 'casual'])
    .withMessage('Game type must be rated or casual')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { stake_amount, time_control, game_type = 'rated', description } = req.body;
    const user = req.user;

    // Validate Lichess account
    if (!user.lichess_verified || !user.lichess_username) {
      return res.status(400).json({ 
        error: 'Lichess account verification required before creating matches',
        require_verification: true 
      });
    }

    // Check balance
    const availableBalance = user.wallet_balance - user.locked_balance;
    if (stake_amount > availableBalance) {
      return res.status(400).json({ 
        error: 'Insufficient balance',
        required: stake_amount,
        available: availableBalance
      });
    }

    const matchCode = generateMatchCode();
    const totalPot = stake_amount * 2;
    const platformFee = getPlatformFee(totalPot);

    // Start transaction
    const match = db.transaction(() => {
      // Create match
      const result = db.prepare(`
        INSERT INTO matches (match_code, player1_id, stake_amount, total_pot, time_control, game_type, platform_fee)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(matchCode, user.id, stake_amount, totalPot, time_control, game_type, platformFee);

      // Lock the stake amount
      db.prepare(`
        UPDATE users 
        SET locked_balance = locked_balance + ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(stake_amount, user.id);

      // Record transaction
      db.prepare(`
        INSERT INTO transactions (user_id, match_id, type, amount, fee, balance_after, description)
        VALUES (?, ?, 'stake_lock', ?, ?, ?, 'Stake locked for match ' || ?)
      `).run(user.id, result.lastInsertRowid, -stake_amount, 0, availableBalance - stake_amount, matchCode);

      // Update open challenge
      db.prepare(`
        INSERT INTO open_challenges (user_id, stake_amount, time_control, game_type)
        VALUES (?, ?, ?, ?)
      `).run(user.id, stake_amount, time_control, game_type);

      return {
        match_id: result.lastInsertRowid,
        match_code: matchCode,
        stake_amount,
        total_pot: totalPot,
        platform_fee: platformFee,
        potential_winnings: totalPot - platformFee
      };
    })();

    res.status(201).json({
      message: 'Match created successfully',
      match: {
        id: match.match_id,
        code: match.match_code,
        stake_amount: match.stake_amount,
        total_pot: match.total_pot,
        platform_fee: match.platform_fee,
        potential_winnings: match.potential_winnings,
        time_control: time_control,
        game_type: game_type,
        status: 'open',
        lichess_game_link: null
      }
    });
  } catch (error) {
    console.error('Match creation error:', error);
    res.status(500).json({ error: 'Failed to create match' });
  }
});

// Get open challenges
router.get('/open', authMiddleware, (req, res) => {
  const { time_control, min_stake, max_stake, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT oc.*, u.username, u.lichess_username, u.matches_won, u.matches_lost
    FROM open_challenges oc
    JOIN users u ON oc.user_id = u.id
    WHERE oc.is_active = 1 AND oc.user_id != ?
  `;
  const params = [req.user.id];

  if (time_control) {
    query += ' AND oc.time_control = ?';
    params.push(time_control);
  }

  if (min_stake) {
    query += ' AND oc.stake_amount >= ?';
    params.push(parseFloat(min_stake));
  }

  if (max_stake) {
    query += ' AND oc.stake_amount <= ?';
    params.push(parseFloat(max_stake));
  }

  query += ' ORDER BY oc.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const challenges = db.prepare(query).all(...params);

  // Filter out own challenges (done in query) and get total count
  let countQuery = `
    SELECT COUNT(*) as total 
    FROM open_challenges oc
    WHERE oc.is_active = 1 AND oc.user_id != ?
  `;
  const countParams = [req.user.id];

  if (time_control) {
    countQuery += ' AND oc.time_control = ?';
    countParams.push(time_control);
  }

  const { total } = db.prepare(countQuery).get(...countParams);

  res.json({
    challenges,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// Accept a match
router.post('/accept/:matchCode', authMiddleware, [
  body('lichess_game_url')
    .optional()
    .isURL({ protocols: ['https'], host: 'lichess.org' })
    .withMessage('Please provide a valid Lichess game URL')
], async (req, res) => {
  try {
    const { matchCode } = req.params;
    const { lichess_game_url } = req.body;
    const user = req.user;

    // Get match
    const match = db.prepare(`
      SELECT m.*, u.username as player1_username, u.lichess_username as player1_lichess
      FROM matches m
      JOIN users u ON m.player1_id = u.id
      WHERE m.match_code = ? AND m.status = 'open'
    `).get(matchCode);

    if (!match) {
      return res.status(404).json({ error: 'Match not found or already filled' });
    }

    if (match.player1_id === user.id) {
      return res.status(400).json({ error: 'Cannot accept your own match' });
    }

    // Validate Lichess account
    if (!user.lichess_verified || !user.lichess_username) {
      return res.status(400).json({ 
        error: 'Lichess account verification required before accepting matches',
        require_verification: true 
      });
    }

    // Check balance
    const availableBalance = user.wallet_balance - user.locked_balance;
    if (match.stake_amount > availableBalance) {
      return res.status(400).json({ 
        error: 'Insufficient balance',
        required: match.stake_amount,
        available: availableBalance
      });
    }

    // Start transaction
    const result = db.transaction(() => {
      // Update match
      db.prepare(`
        UPDATE matches 
        SET player2_id = ?, status = 'pending_game', lichess_game_url = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(user.id, lichess_game_url || null, match.id);

      // Lock opponent's stake
      db.prepare(`
        UPDATE users 
        SET locked_balance = locked_balance + ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(match.stake_amount, user.id);

      // Remove from open challenges
      db.prepare('DELETE FROM open_challenges WHERE user_id = ? AND is_active = 1')
        .run(match.player1_id);

      // Record transaction
      db.prepare(`
        INSERT INTO transactions (user_id, match_id, type, amount, fee, balance_after, description)
        VALUES (?, ?, 'stake_lock', ?, ?, ?, 'Stake locked for match ' || ?)
      `).run(user.id, match.id, -match.stake_amount, 0, availableBalance - match.stake_amount, matchCode);

      return {
        match_id: match.id,
        match_code: matchCode,
        opponent: match.player1_username,
        opponent_lichess: match.player1_lichess,
        your_lichess: user.lichess_username,
        stake_amount: match.stake_amount,
        total_pot: match.total_pot,
        platform_fee: match.platform_fee,
        potential_winnings: match.total_pot - match.platform_fee,
        lichess_game_url: lichess_game_url
      };
    })();

    res.json({
      message: 'Match accepted successfully',
      match: {
        id: result.match_id,
        code: result.match_code,
        opponent: result.opponent,
        opponent_lichess: result.opponent_lichess,
        your_lichess: result.your_lichess,
        stake_amount: result.stake_amount,
        total_pot: result.total_pot,
        platform_fee: result.platform_fee,
        potential_winnings: result.potential_winnings,
        lichess_game_url: result.lichess_game_url,
        status: 'pending_game'
      }
    });
  } catch (error) {
    console.error('Match acceptance error:', error);
    res.status(500).json({ error: 'Failed to accept match' });
  }
});

// Get user's matches
router.get('/my', authMiddleware, (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT m.*,
           p1.username as player1_username, p1.lichess_username as player1_lichess,
           p2.username as player2_username, p2.lichess_username as player2_lichess
    FROM matches m
    JOIN users p1 ON m.player1_id = p1.id
    LEFT JOIN users p2 ON m.player2_id = p2.id
    WHERE m.player1_id = ? OR m.player2_id = ?
  `;
  const params = [req.user.id, req.user.id];

  if (status && status !== 'all') {
    query += ' AND m.status = ?';
    params.push(status);
  }

  query += ' ORDER BY m.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const matches = db.prepare(query).all(...params);

  let countQuery = `
    SELECT COUNT(*) as total 
    FROM matches 
    WHERE player1_id = ? OR player2_id = ?
  `;
  const countParams = [req.user.id, req.user.id];

  if (status && status !== 'all') {
    countQuery += ' AND status = ?';
    countParams.push(status);
  }

  const { total } = db.prepare(countQuery).get(...countParams);

  res.json({
    matches: matches.map(m => ({
      id: m.id,
      code: m.match_code,
      opponent: m.player1_id === req.user.id ? m.player2_username : m.player1_username,
      opponent_lichess: m.player1_id === req.user.id ? m.player2_lichess : m.player1_lichess,
      your_lichess: m.player1_id === req.user.id ? m.player1_lichess : m.player2_lichess,
      stake_amount: m.stake_amount,
      total_pot: m.total_pot,
      platform_fee: m.platform_fee,
      time_control: m.time_control,
      game_type: m.game_type,
      status: m.status,
      winner: m.winner_id,
      payout: m.payout_amount,
      created_at: m.created_at,
      completed_at: m.game_completed_at
    })),
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// Get match details
router.get('/:matchCode', authMiddleware, (req, res) => {
  const { matchCode } = req.params;

  const match = db.prepare(`
    SELECT m.*,
           p1.username as player1_username, p1.lichess_username as player1_lichess,
           p2.username as player2_username, p2.lichess_username as player2_lichess,
           w.username as winner_username
    FROM matches m
    JOIN users p1 ON m.player1_id = p1.id
    LEFT JOIN users p2 ON m.player2_id = p2.id
    LEFT JOIN users w ON m.winner_id = w.id
    WHERE m.match_code = ?
  `).get(matchCode);

  if (!match) {
    return res.status(404).json({ error: 'Match not found' });
  }

  // Check if user is part of match or admin
  if (match.player1_id !== req.user.id && match.player2_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  res.json({
    match: {
      id: match.id,
      code: match.match_code,
      player1: {
        username: match.player1_username,
        lichess_username: match.player1_lichess
      },
      player2: match.player2_id ? {
        username: match.player2_username,
        lichess_username: match.player2_lichess
      } : null,
      stake_amount: match.stake_amount,
      total_pot: match.total_pot,
      platform_fee: match.platform_fee,
      time_control: match.time_control,
      game_type: match.game_type,
      status: match.status,
      winner: match.winner_id ? {
        id: match.winner_id,
        username: match.winner_username
      } : null,
      payout: match.payout_amount,
      lichess_game_url: match.lichess_game_url,
      created_at: match.created_at,
      completed_at: match.game_completed_at
    }
  });
});

module.exports = router;
