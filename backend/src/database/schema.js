const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new Database(path.join(__dirname, '../dx_staking.db'));

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Create tables
const createTables = () => {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      lichess_username TEXT UNIQUE,
      lichess_verified INTEGER DEFAULT 0,
      wallet_balance REAL DEFAULT 0,
      locked_balance REAL DEFAULT 0,
      total_staked REAL DEFAULT 0,
      total_winnings REAL DEFAULT 0,
      total_fees_paid REAL DEFAULT 0,
      matches_won INTEGER DEFAULT 0,
      matches_lost INTEGER DEFAULT 0,
      matches_draw INTEGER DEFAULT 0,
      role TEXT DEFAULT 'user',
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Matches table
  db.exec(`
    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_code TEXT UNIQUE NOT NULL,
      player1_id INTEGER NOT NULL,
      player2_id INTEGER,
      stake_amount REAL NOT NULL,
      total_pot REAL NOT NULL,
      lichess_game_id TEXT,
      lichess_game_url TEXT,
      time_control TEXT NOT NULL,
      game_type TEXT DEFAULT 'rated',
      status TEXT DEFAULT 'open',
      winner_id INTEGER,
      payout_amount REAL,
      platform_fee REAL,
      player1_confirmed INTEGER DEFAULT 0,
      player2_confirmed INTEGER DEFAULT 0,
      game_completed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (player1_id) REFERENCES users(id),
      FOREIGN KEY (player2_id) REFERENCES users(id),
      FOREIGN KEY (winner_id) REFERENCES users(id)
    )
  `);

  // Transactions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      match_id INTEGER,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      fee REAL DEFAULT 0,
      balance_after REAL NOT NULL,
      status TEXT DEFAULT 'completed',
      description TEXT,
      reference_id TEXT UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (match_id) REFERENCES matches(id)
    )
  `);

  // Open challenges table
  db.exec(`
    CREATE TABLE IF NOT EXISTS open_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      stake_amount REAL NOT NULL,
      time_control TEXT NOT NULL,
      game_type TEXT DEFAULT 'rated',
      min_rating INTEGER,
      max_rating INTEGER,
      expires_at DATETIME,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Audit log table
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Admin users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      permissions TEXT DEFAULT 'admin',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  console.log('Database tables created successfully');
};

module.exports = { db, createTables };
