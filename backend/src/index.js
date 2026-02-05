require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const { initDatabase } = require('./database/schema');

// Import routes
const authRoutes = require('./routes/auth');
const walletRoutes = require('./routes/wallet');
const lichessRoutes = require('./routes/lichess');
const matchRoutes = require('./routes/matches');
const gameResultsRoutes = require('./routes/gameResults');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize database
initDatabase().then(() => {
  // Middleware
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }));

  app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
  }));

  app.use(morgan('combined'));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/lichess', lichessRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/games', gameResultsRoutes);
  app.use('/api/admin', adminRoutes);

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'healthy', 
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    });
  });

  // Platform info
  app.get('/api/platform/info', (req, res) => {
    res.json({
      name: 'DX Chess Staking',
      version: '1.0.0',
      features: {
        min_stake: parseInt(process.env.MIN_STAKE_AMOUNT) || 500,
        platform_fee_percentage: parseFloat(process.env.PLATFORM_FEE_PERCENTAGE) || 1.5,
        supported_time_controls: ['blitz', 'rapid', 'classical'],
        supported_game_types: ['rated', 'casual']
      },
      lichess_integration: true
    });
  });

  // Error handling middleware
  app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  // Start server
  app.listen(PORT, () => {
    console.log(`🚀 DX Chess Staking API running on http://localhost:${PORT}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}/api/admin/dashboard`);
    console.log(`💰 Min stake: ₦${process.env.MIN_STAKE_AMOUNT || 500}`);
    console.log(`📈 Platform fee: ${process.env.PLATFORM_FEE_PERCENTAGE || 1.5}%`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});

module.exports = app;
