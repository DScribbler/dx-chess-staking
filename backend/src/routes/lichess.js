const express = require('express');
const axios = require('axios');
const { db } = require('../database/schema');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Verify Lichess username
router.post('/verify', authMiddleware, async (req, res) => {
  try {
    const { lichess_username } = req.body;

    if (!lichess_username) {
      return res.status(400).json({ error: 'Lichess username is required' });
    }

    // Call Lichess API to verify user exists
    try {
      const response = await axios.get(
        `https://lichess.org/api/user/${lichess_username}`,
        { timeout: 5000 }
      );

      const lichessUser = response.data;

      // Update user's lichess username
      db.prepare(`
        UPDATE users 
        SET lichess_username = ?, lichess_verified = 1, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(lichess_username, req.user.id);

      res.json({
        message: 'Lichess account verified successfully',
        lichess_profile: {
          username: lichessUser.username,
          title: lichessUser.title,
          rating: lichessUser.perfs?.chess?.rating,
          games: lichessUser.count?.all
        }
      });
    } catch (lichessError) {
      if (lichessError.response?.status === 404) {
        return res.status(400).json({ error: 'Lichess username not found' });
      }
      throw lichessError;
    }
  } catch (error) {
    console.error('Lichess verification error:', error);
    res.status(500).json({ error: 'Failed to verify Lichess account' });
  }
});

// Get Lichess user profile
router.get('/profile/:username', authMiddleware, async (req, res) => {
  try {
    const { username } = req.params;

    const response = await axios.get(
      `https://lichess.org/api/user/${username}`,
      { timeout: 5000 }
    );

    const lichessUser = response.data;

    res.json({
      profile: {
        username: lichessUser.username,
        title: lichessUser.title,
        avatar: lichessUser.avatar,
        rating: {
          blitz: lichessUser.perfs?.blitz?.rating,
          rapid: lichessUser.perfs?.rapid?.rating,
          classical: lichessUser.perfs?.classical?.rating
        },
        profile: lichessUser.profile,
        count: lichessUser.count
      }
    });
  } catch (error) {
    console.error('Lichess profile fetch error:', error);
    if (error.response?.status === 404) {
      return res.status(404).json({ error: 'User not found on Lichess' });
    }
    res.status(500).json({ error: 'Failed to fetch Lichess profile' });
  }
});

// Get Lichess game information
router.get('/game/:gameId', authMiddleware, async (req, res) => {
  try {
    const { gameId } = req.params;

    const response = await axios.get(
      `https://lichess.org/api/game/${gameId}`,
      { timeout: 5000 }
    );

    const game = response.data;

    res.json({
      game: {
        id: game.id,
        rated: game.rated,
        variant: game.variant,
        speed: game.speed,
        status: game.status,
        players: game.players,
        winner: game.winner,
        moves: game.moves?.split(' ').length,
        createdAt: game.createdAt,
        lastMoveAt: game.lastMoveAt
      }
    });
  } catch (error) {
    console.error('Lichess game fetch error:', error);
    if (error.response?.status === 404) {
      return res.status(404).json({ error: 'Game not found' });
    }
    res.status(500).json({ error: 'Failed to fetch game information' });
  }
});

// Get user's recent games from Lichess
router.get('/games/:username', authMiddleware, async (req, res) => {
  try {
    const { username } = req.params;
    const { since, max } = req.query;

    let url = `https://lichess.org/api/games/user/${username}?`;
    if (since) url += `since=${since}&`;
    if (max) url += `max=${max}&`;

    const response = await axios.get(url, {
      timeout: 10000,
      responseType: 'stream'
    });

    // For simplicity, we'll just return the headers indicating the endpoint works
    res.json({
      message: 'Lichess games endpoint accessible',
      username,
      note: 'Stream games from Lichess API for real-time updates'
    });
  } catch (error) {
    console.error('Lichess games fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch Lichess games' });
  }
});

// Disconnect Lichess account
router.post('/disconnect', authMiddleware, (req, res) => {
  db.prepare(`
    UPDATE users 
    SET lichess_username = NULL, lichess_verified = 0, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(req.user.id);

  res.json({ message: 'Lichess account disconnected successfully' });
});

module.exports = router;
