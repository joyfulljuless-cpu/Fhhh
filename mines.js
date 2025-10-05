const crypto = require('crypto');

function sha256Hex(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

function generateMinesSync(seed, gameId, rows, cols, minesCount) {
  const total = rows * cols;
  const indices = Array.from({length: total}, (_, i) => i);
  let i = 0;
  for (let k = total - 1; k > 0 && i < total * 3; k--) {
    const hashInput = `${seed}|${gameId}|${i}`;
    const hex = sha256Hex(hashInput);
    const r = parseInt(hex.slice(0, 8), 16);
    const j = r % (k + 1);
    [indices[k], indices[j]] = [indices[j], indices[k]];
    i++;
  }
  return new Set(indices.slice(0, minesCount));
}

function computePayout(stake, openedSafeCount, hitMine) {
  if (hitMine) return 0;
  const multiplier = 1 + openedSafeCount * 0.15;
  return Number((stake * multiplier).toFixed(6));
}

function cryptoRandomHex(lenBytes=32) {
  return crypto.randomBytes(lenBytes).toString('hex');
}

module.exports = { sha256Hex, generateMinesSync, computePayout, cryptoRandomHex };
