const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../dx_staking.db');

let db = null;

// Initialize database
const initDatabase = async () => {
  const SQL = await initSqlJs();
  
  // Load existing database or create new one
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  createTables();
  console.log('Database initialized successfully');
};

// Create tables
const createTables = () => {
  // Users table
  db.run(`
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
  db.run(`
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
  db.run(`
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
  db.run(`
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
  db.run(`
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
  db.run(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      permissions TEXT DEFAULT 'admin',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  saveDatabase();
};

// Save database to file
const saveDatabase = () => {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
};

// Helper functions (compatibility wrapper)
const prepare = (sql) => ({
  get: (...params) => {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      return row;
    }
    stmt.free();
    return undefined;
  },
  all: (...params) => {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  },
  run: (...params) => {
    db.run(sql, params);
    saveDatabase();
    return { lastInsertRowid: db.exec("SELECT last_insert_rowid()")[0]?.values[0]?.[0] };
  }
});

// Transaction helper
const transaction = (callback) => {
  db.run("BEGIN TRANSACTION");
  try {
    const result = callback();
    db.run("COMMIT");
    saveDatabase();
    return result;
  } catch (error) {
    db.run("ROLLBACK");
    throw error;
  }
};

module.exports = { 
  db: {
    prepare,
    run: (sql, params) => {
      db.run(sql, params || []);
      saveDatabase();
    },
    exec: (sql) => {
      db.run(sql);
      saveDatabase();
    },
    transaction
  },
  initDatabase,
  createTables,
  saveDatabase
};
