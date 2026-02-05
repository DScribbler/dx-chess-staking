const express = require('express');
const { db } = require('../database/schema');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Dashboard statistics
router.get('/dashboard', adminMiddleware, (req, res) => {
  const stats = {};

  // User stats
  stats.users = {
    total: db.prepare('SELECT COUNT(*) as count FROM users').get().count,
    active: db.prepare('SELECT COUNT(*) as count FROM users WHERE is_active = 1').get().count,
    verified_lichess: db.prepare('SELECT COUNT(*) as count FROM users WHERE lichess_verified = 1').get().count
  };

  // Match stats
  stats.matches = {
    total: db.prepare('SELECT COUNT(*) as count FROM matches').get().count,
    open: db.prepare('SELECT COUNT(*) as count FROM matches WHERE status = "open"').get().count,
    pending: db.prepare('SELECT COUNT(*) as count FROM matches WHERE status = "pending_game"').get().count,
    completed: db.prepare('SELECT COUNT(*) as count FROM matches WHERE status = "completed"').get().count
  };

  // Financial stats
  const completedMatches = db.prepare(`
    SELECT SUM(stake_amount * 2) as total_volume, SUM(platform_fee) as total_fees
    FROM matches WHERE status = 'completed'
  `).get();

  stats.financial = {
    total_volume: completedMatches.total_volume || 0,
    total_fees: completedMatches.total_fees || 0,
    average_stake: completedMatches.total_volume && completedMatches.count 
      ? (completedMatches.total_volume / (completedMatches.count * 2)) 
      : 0
  };

  // Recent activity
  stats.recent_matches = db.prepare(`
    SELECT m.*, 
           p1.username as p1_name, p2.username as p2_name
    FROM matches m
    JOIN users p1 ON m.player1_id = p1.id
    LEFT JOIN users p2 ON m.player2_id = p2.id
    ORDER BY m.created_at DESC
    LIMIT 10
  `).all();

  res.json({ stats });
});

// Get all users (paginated)
router.get('/users', adminMiddleware, (req, res) => {
  const { page = 1, limit = 20, search, verified } = req.query;
  const offset = (page - 1) * limit;

  let query = 'SELECT * FROM users WHERE 1=1';
  const params = [];

  if (search) {
    query += ' AND (username LIKE ? OR email LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  if (verified !== undefined) {
    query += ' AND lichess_verified = ?';
    params.push(verified === 'true' ? 1 : 0);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const users = db.prepare(query).all(...params);

  let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
  const countParams = [];

  if (search) {
    countQuery += ' AND (username LIKE ? OR email LIKE ?)';
    countParams.push(`%${search}%`, `%${search}%`);
  }

  if (verified !== undefined) {
    countQuery += ' AND lichess_verified = ?';
    countParams.push(verified === 'true' ? 1 : 0);
  }

  const { total } = db.prepare(countQuery).get(...countParams);

  res.json({
    users: users.map(u => ({
      id: u.id,
      username: u.username,
      email: u.email,
      wallet_balance: u.wallet_balance,
      locked_balance: u.locked_balance,
      lichess_verified: u.lichess_verified,
      lichess_username: u.lichess_username,
      matches_won: u.matches_won,
      matches_lost: u.matches_lost,
      total_staked: u.total_staked,
      created_at: u.created_at,
      is_active: u.is_active
    })),
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// Get all matches (paginated)
router.get('/matches', adminMiddleware, (req, res) => {
  const { page = 1, limit = 20, status, date_from, date_to } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT m.*, 
           p1.username as p1_name, p1.lichess_username as p1_lichess,
           p2.username as p2_name, p2.lichess_username as p2_lichess
    FROM matches m
    JOIN users p1 ON m.player1_id = p1.id
    LEFT JOIN users p2 ON m.player2_id = p2.id
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    query += ' AND m.status = ?';
    params.push(status);
  }

  if (date_from) {
    query += ' AND m.created_at >= ?';
    params.push(date_from);
  }

  if (date_to) {
    query += ' AND m.created_at <= ?';
    params.push(date_to);
  }

  query += ' ORDER BY m.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const matches = db.prepare(query).all(...params);

  let countQuery = 'SELECT COUNT(*) as total FROM matches WHERE 1=1';
  const countParams = [];

  if (status) {
    countQuery += ' AND status = ?';
    countParams.push(status);
  }

  const { total } = db.prepare(countQuery).get(...countParams);

  res.json({
    matches: matches.map(m => ({
      id: m.id,
      code: m.match_code,
      player1: { username: m.p1_name, lichess: m.p1_lichess },
      player2: m.p2_name ? { username: m.p2_name, lichess: m.p2_lichess } : null,
      stake_amount: m.stake_amount,
      total_pot: m.total_pot,
      platform_fee: m.platform_fee,
      status: m.status,
      winner: m.winner_id,
      time_control: m.time_control,
      game_type: m.game_type,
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

// Manual payout/adjustment
router.post('/payout/:matchId', adminMiddleware, (req, res) => {
  try {
    const { matchId } = req.params;
    const { winner_id, amount } = req.body;

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    // Manual payout transaction
    db.transaction(() => {
      const payoutAmount = amount || (match.total_pot - match.platform_fee);
      
      // Unlock and pay winner
      db.prepare(`
        UPDATE users 
        SET wallet_balance = wallet_balance + ?,
            locked_balance = locked_balance - ?,
            total_winnings = total_winnings + ?,
            total_fees_paid = total_fees_paid + ?,
            matches_won = matches_won + 1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(payoutAmount + match.stake_amount, match.stake_amount, payoutAmount, match.platform_fee, winner_id);

      // Lose for loser
      const loserId = winner_id === match.player1_id ? match.player2_id : match.player1_id;
      db.prepare(`
        UPDATE users 
        SET locked_balance = locked_balance - ?,
            matches_lost = matches_lost + 1,
            total_staked = total_staked + ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(match.stake_amount, match.stake_amount, loserId);

      // Update match
      db.prepare(`
        UPDATE matches 
        SET status = 'completed',
            winner_id = ?,
            payout_amount = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(winner_id, payoutAmount, matchId);

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (user_id, action, details)
        VALUES (?, 'manual_payout', ?)
      `).run(req.user.id, JSON.stringify({ match_id: matchId, winner_id, amount: payoutAmount }));
    })();

    res.json({ message: 'Manual payout completed', match_id: matchId, winner_id, amount });
  } catch (error) {
    console.error('Manual payout error:', error);
    res.status(500).json({ error: 'Failed to process manual payout' });
  }
});

// Cancel/refund match
router.post('/cancel/:matchId', adminMiddleware, (req, res) => {
  try {
    const { matchId } = req.params;
    const { reason } = req.body;

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    if (!['open', 'pending_game'].includes(match.status)) {
      return res.status(400).json({ error: 'Can only cancel open or pending matches' });
    }

    db.transaction(() => {
      // Unlock balances
      db.prepare(`
        UPDATE users 
        SET locked_balance = locked_balance - ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(match.stake_amount, match.player1_id);

      if (match.player2_id) {
        db.prepare(`
          UPDATE users 
          SET locked_balance = locked_balance - ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(match.stake_amount, match.player2_id);
      }

      // Update match status
      db.prepare(`
        UPDATE matches 
        SET status = 'cancelled',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(matchId);

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (user_id, action, details)
        VALUES (?, 'match_cancelled', ?)
      `).run(req.user.id, JSON.stringify({ match_id: matchId, reason }));
    })();

    res.json({ message: 'Match cancelled and stakes refunded', match_id: matchId });
  } catch (error) {
    console.error('Match cancellation error:', error);
    res.status(500).json({ error: 'Failed to cancel match' });
  }
});

// Get audit logs
router.get('/logs', adminMiddleware, (req, res) => {
  const { page = 1, limit = 50, user_id, action } = req.query;
  const offset = (page - 1) * limit;

  let query = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];

  if (user_id) {
    query += ' AND user_id = ?';
    params.push(user_id);
  }

  if (action) {
    query += ' AND action LIKE ?';
    params.push(`%${action}%`);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const logs = db.prepare(query).all(...params);

  res.json({
    logs,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total: db.prepare('SELECT COUNT(*) as total FROM audit_logs WHERE 1=1' + 
                         (user_id ? ' AND user_id = ?' : '') +
                         (action ? ' AND action LIKE ?' : ''))
        .get(...params.slice(0, -2)).total
    }
  });
});

// Toggle user status
router.post('/users/:userId/toggle', adminMiddleware, (req, res) => {
  const { userId } = req.params;

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  db.prepare(`
    UPDATE users 
    SET is_active = NOT is_active, 
        updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(userId);

  res.json({ 
    message: `User ${user.is_active ? 'deactivated' : 'activated'} successfully`,
    user_id: userId,
    is_active: !user.is_active
  });
});

module.exports = router;
