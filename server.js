const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { sha256Hex, generateMinesSync, computePayout, cryptoRandomHex } = require('./mines');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('../frontend/dist')); // optional serve built frontend

const PORT = process.env.PORT || 3000;

const games = new Map();
let nextGameId = 1;

app.post('/api/createGame', (req, res) => {
  try {
    const { bet, rows, cols, minesCount, currency, tip3Root } = req.body;
    if (!bet || bet <= 0) return res.status(400).json({ error: 'Invalid bet' });

    const gameId = (nextGameId++).toString();
    const seed = cryptoRandomHex(32);
    const nonce = Date.now().toString();
    const commit = sha256Hex(seed + '|' + nonce);

    const game = {
      gameId,
      seed, nonce, commit,
      stake: Number(bet),
      rows: rows || 5,
      cols: cols || 5,
      minesCount: minesCount || 5,
      currency: currency || 'TON',
      tip3Root: tip3Root || null,
      createdAt: Date.now(),
      settled: false
    };
    games.set(gameId, game);

    // WARNING: Do NOT return seed in production. This is for PoC/development only.
    res.json({ gameId, commit, seed_preview: seed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/api/reveal', (req, res) => {
  try {
    const { gameId, opened } = req.body;
    const g = games.get(String(gameId));
    if (!g) return res.status(404).json({ error: 'Game not found' });
    if (g.settled) return res.status(400).json({ error: 'Already settled' });

    const recomputed = sha256Hex(g.seed + '|' + g.nonce);
    if (recomputed !== g.commit) {
      return res.status(400).json({ error: 'Commit mismatch (server-side)' });
    }

    const mines = generateMinesSync(g.seed, g.gameId, g.rows, g.cols, g.minesCount);
    const openedSet = new Set(Array.isArray(opened)? opened.map(Number) : []);
    let hitMine = false;
    let openedSafeCount = 0;
    for (const idx of openedSet) {
      if (mines.has(idx)) { hitMine = true; break; }
      openedSafeCount++;
    }
    const payout = computePayout(g.stake, openedSafeCount, hitMine);
    g.settled = true;
    // TODO: perform on-chain payout for TON or TIP-3 via a payout function (not implemented in PoC)
    res.json({ seed: g.seed, nonce: g.nonce, payout, hitMine });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

app.get('/api/game/:id', (req, res) => {
  const g = games.get(String(req.params.id));
  if (!g) return res.status(404).json({ error: 'not found' });
  // For dev only: return limited view
  res.json({ gameId: g.gameId, commit: g.commit, rows:g.rows, cols:g.cols, minesCount:g.minesCount, settled:g.settled });
});

app.listen(PORT, () => {
  console.log('Backend listening on', PORT);
});
