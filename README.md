# DX Chess Staking Platform

A peer-to-peer chess staking platform powered by Lichess. Stake real money on chess matches with automatic game verification and payouts.

## Features

- 💰 Real-money chess stakes (₦500 minimum)
- 🎯 Lichess integration for game verification
- 🔒 Secure escrow system for stakes
- 📊 Transparent 1.5% platform fee
- 📱 Responsive React frontend
- ⚡ Node.js/Express backend

## Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

1. **Clone and setup:**
```bash
# Create project folder
mkdir dx-chess-staking
cd dx-chess-staking

# Set up backend
mkdir backend
cd backend
npm init -y
# (Copy backend files here)
cd ..

# Set up frontend
mkdir frontend
cd frontend
npm create vite@latest . -- --template react
# (Copy frontend files here)
cd ..
```

2. **Install dependencies:**

```bash
# Backend
cd backend
npm install express cors bcryptjs jsonwebtoken better-sqlite3 axios dotenv express-validator helmet morgan

# Frontend
cd ../frontend
npm install react-router-dom axios zustand
npm install -D tailwindcss postcss autoprefixer vite
```

3. **Configure environment:**

```bash
# Backend
cd backend
cp .env.example .env
# Edit .env with your settings
```

4. **Run development:**

```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

## Project Structure

```
dx-chess-staking/
├── backend/
│   ├── src/
│   │   ├── database/schema.js
│   │   ├── middleware/auth.js
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── wallet.js
│   │   │   ├── lichess.js
│   │   │   ├── matches.js
│   │   │   ├── gameResults.js
│   │   │   └── admin.js
│   │   └── index.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── store/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
│
└── README.md
```

## Git Setup & GitHub Push

### 1. Initialize Git Repository
```bash
cd dx-chess-staking
git init
```

### 2. Create .gitignore
```bash
# Create .gitignore file
echo "node_modules/
.env
*.log
.DS_Store
dist/
build/" > .gitignore
```

### 3. Stage and Commit
```bash
git add .
git commit -m "Initial commit: DX Chess Staking MVP"
```

### 4. Create GitHub Repository
1. Go to https://github.com/new
2. Create a new repository (e.g., "dx-chess-staking")
3. Don't initialize with README (we already have one)

### 5. Push to GitHub
```bash
# Add remote
git remote add origin https://github.com/YOUR_USERNAME/dx-chess-staking.git

# Push to GitHub
git branch -M main
git push -u origin main
```

### Future Updates
```bash
# After making changes
git add .
git commit -m "Your commit message"
git push
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/profile` - Get user profile

### Wallet
- `GET /api/wallet/balance` - Get balance & transactions
- `POST /api/wallet/fund` - Fund wallet
- `POST /api/wallet/withdraw` - Withdraw funds

### Matches
- `POST /api/matches/create` - Create new match
- `GET /api/matches/open` - Get open challenges
- `POST /api/matches/accept/:code` - Accept match
- `GET /api/matches/my` - Get user's matches

### Lichess
- `POST /api/lichess/verify` - Verify Lichess account
- `GET /api/lichess/profile/:username` - Get Lichess profile

### Game Results
- `POST /api/games/verify/:matchCode` - Verify game & payout

### Admin
- `GET /api/admin/dashboard` - Platform statistics
- `GET /api/admin/users` - User management
- `GET /api/admin/matches` - Match management

## Environment Variables

```env
PORT=3001
NODE_ENV=development
JWT_SECRET=your-secret-key
PLATFORM_FEE_PERCENTAGE=1.5
MIN_STAKE_AMOUNT=500
LICHESS_API_URL=https://lichess.org/api
FRONTEND_URL=http://localhost:5173
```

## License

MIT License
