require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const { createTables, db } = require('./database/schema');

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
createTables();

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

// Serve static files from frontend build
app.use(express.static(path.join(__dirname, '../../frontend/dist')));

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

// Create default admin user (for development)
const createAdminUser = async () => {
  try {
    const adminExists = db.prepare('SELECT id FROM admin_users').get();
    if (!adminExists) {
      const bcrypt = require('bcryptjs');
      const passwordHash = await bcrypt.hash('admin123', 12);
      
      const result = db.prepare(
        'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)'
      ).run('admin', 'admin@dxchess.com', passwordHash, 'admin');
      
      db.prepare('INSERT INTO admin_users (user_id, permissions) VALUES (?, ?)').run(result.lastInsertRowid, 'admin');
      
      console.log('Default admin user created: admin@dxchess.com / admin123');
    }
  } catch (error) {
    console.log('Admin user check completed');
  }
};

createAdminUser();

// Serve frontend for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../../frontend/dist/index.html'));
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

module.exports = app;
