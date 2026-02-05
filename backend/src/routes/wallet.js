const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../database/schema');
const { authMiddleware } = require('../middleware/auth');
const crypto = require('crypto');

const router = express.Router();

// Get wallet balance and history
router.get('/balance', authMiddleware, (req, res) => {
  const user = req.user;
  
  const transactions = db.prepare(`
    SELECT * FROM transactions 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT 50
  `).all(user.id);

  res.json({
    wallet: {
      available_balance: user.wallet_balance - user.locked_balance,
      locked_balance: user.locked_balance,
      total_balance: user.wallet_balance,
      total_staked: user.total_staked,
      total_winnings: user.total_winnings,
      total_fees_paid: user.total_fees_paid
    },
    transactions
  });
});

// Fund wallet (placeholder for payment integration)
router.post('/fund', authMiddleware, [
  body('amount').isFloat({ min: 100 }).withMessage('Minimum funding amount is ₦100'),
  body('payment_method').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { amount, payment_method } = req.body;
    const referenceId = `FUND_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // Start transaction
    const transaction = db.transaction(() => {
      // Update wallet balance
      const newBalance = req.user.wallet_balance + amount;
      db.prepare('UPDATE users SET wallet_balance = ? WHERE id = ?').run(newBalance, req.user.id);

      // Record transaction
      db.prepare(`
        INSERT INTO transactions (user_id, type, amount, balance_after, description, reference_id)
        VALUES (?, 'fund', ?, ?, 'Wallet funding', ?)
      `).run(req.user.id, amount, newBalance, referenceId);

      return { newBalance, referenceId };
    })();

    res.json({
      message: 'Funding initiated successfully',
      reference_id: transaction.referenceId,
      amount: amount,
      new_balance: transaction.newBalance,
      status: 'pending_verification'
    });
  } catch (error) {
    console.error('Funding error:', error);
    res.status(500).json({ error: 'Funding failed' });
  }
});

// Withdraw funds
router.post('/withdraw', authMiddleware, [
  body('amount').isFloat({ min: parseInt(process.env.MIN_WITHDRAWAL_AMOUNT) || 100 })
    .withMessage(`Minimum withdrawal amount is ₦${process.env.MIN_WITHDRAWAL_AMOUNT || 100}`),
  body('bank_account').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { amount, bank_account } = req.body;
    const availableBalance = req.user.wallet_balance - req.user.locked_balance;

    if (amount > availableBalance) {
      return res.status(400).json({ error: 'Insufficient available balance' });
    }

    const referenceId = `WD_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // Start transaction
    const transaction = db.transaction(() => {
      // Update wallet balance
      const newBalance = req.user.wallet_balance - amount;
      db.prepare('UPDATE users SET wallet_balance = ? WHERE id = ?').run(newBalance, req.user.id);

      // Record transaction
      db.prepare(`
        INSERT INTO transactions (user_id, type, amount, balance_after, description, reference_id, status)
        VALUES (?, 'withdraw', ?, ?, 'Withdrawal request', ?, 'pending')
      `).run(req.user.id, -amount, newBalance, referenceId);

      return { newBalance, referenceId };
    })();

    res.json({
      message: 'Withdrawal request submitted successfully',
      reference_id: transaction.referenceId,
      amount: amount,
      new_balance: transaction.newBalance,
      status: 'pending_processing',
      estimated_processing_time: '24-48 hours'
    });
  } catch (error) {
    console.error('Withdrawal error:', error);
    res.status(500).json({ error: 'Withdrawal failed' });
  }
});

// Get transaction history
router.get('/transactions', authMiddleware, (req, res) => {
  const { page = 1, limit = 20, type } = req.query;
  const offset = (page - 1) * limit;

  let query = 'SELECT * FROM transactions WHERE user_id = ?';
  const params = [req.user.id];

  if (type && type !== 'all') {
    query += ' AND type = ?';
    params.push(type);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const transactions = db.prepare(query).all(...params);

  const countQuery = 'SELECT COUNT(*) as total FROM transactions WHERE user_id = ?' + 
                      (type && type !== 'all' ? ' AND type = ?' : '');
  const countParams = type && type !== 'all' ? [req.user.id, type] : [req.user.id];
  const { total } = db.prepare(countQuery).get(...countParams);

  res.json({
    transactions,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// Verify payment callback (for payment gateway webhook)
router.post('/payment/callback', async (req, res) => {
  try {
    const { reference_id, status, amount } = req.body;

    const transaction = db.prepare('SELECT * FROM transactions WHERE reference_id = ?').get(reference_id);
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    if (transaction.status === 'completed') {
      return res.json({ message: 'Transaction already processed' });
    }

    if (status === 'success') {
      db.transaction(() => {
        db.prepare(`
          UPDATE transactions SET status = 'completed' WHERE id = ?
        `).run(transaction.id);

        db.prepare(`
          UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?
        `).run(amount, transaction.user_id);
      })();

      res.json({ message: 'Payment verified successfully' });
    } else {
      db.prepare('UPDATE transactions SET status = ? WHERE id = ?').run('failed', transaction.id);
      res.json({ message: 'Payment failed' });
    }
  } catch (error) {
    console.error('Payment callback error:', error);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

module.exports = router;
