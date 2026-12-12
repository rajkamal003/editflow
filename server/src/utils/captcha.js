// Generates single-use SVG text captchas and stores only SHA-256 hashes in memory.
const crypto = require('crypto');

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // Excludes I and O to avoid confusion
const CAPTCHA_TTL_MS = 5 * 60 * 1000;
const store = new Map();
const testAnswers = new Map();

const hashAnswer = (text) =>
  crypto.createHash('sha256').update(String(text).trim().toUpperCase()).digest('hex');

const pruneExpired = () => {
  const now = Date.now();
  for (const [id, entry] of store.entries()) {
    if (entry.expiresAt <= now) {
      store.delete(id);
      testAnswers.delete(id);
    }
  }
};

const buildSvg = (text) => {
  const width = 200;
  const height = 60;
  const noiseLines = Array.from({ length: 5 }, (_, i) => {
    const x1 = crypto.randomInt(0, 40);
    const y1 = crypto.randomInt(8, height - 8);
    const x2 = crypto.randomInt(width - 40, width);
    const y2 = crypto.randomInt(8, height - 8);
    const stroke = i % 2 === 0 ? '#93c5fd' : '#cbd5e1';
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.5" />`;
  }).join('');

  const letters = text
    .split('')
    .map((ch, idx) => {
      const x = 22 + idx * 28 + crypto.randomInt(-3, 4);
      const y = 39 + crypto.randomInt(-7, 8);
      const rotate = crypto.randomInt(-18, 19);
      const size = crypto.randomInt(22, 29);
      const fill = idx % 2 === 0 ? '#0f172a' : '#1d4ed8';
      return `<text x="${x}" y="${y}" font-size="${size}" font-family="monospace, sans-serif" font-weight="700" fill="${fill}" transform="rotate(${rotate} ${x} ${y})">${ch}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Captcha characters"><rect width="100%" height="100%" rx="8" fill="#f4f7fb" stroke="#cbd5e1" />${noiseLines}${letters}</svg>`;
};

const createCaptcha = () => {
  pruneExpired();
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CHARS[crypto.randomInt(0, CHARS.length)];
  }

  const captchaId = crypto.randomUUID();
  store.set(captchaId, {
    answerHash: hashAnswer(code),
    expiresAt: Date.now() + CAPTCHA_TTL_MS,
  });

  if (process.env.NODE_ENV === 'test') {
    testAnswers.set(captchaId, code);
  }

  return { captchaId, svg: buildSvg(code) };
};

const verifyCaptcha = (captchaId, rawAnswer) => {
  const entry = store.get(captchaId);
  // Single-use: delete immediately so it cannot be replayed or brute-forced.
  store.delete(captchaId);
  testAnswers.delete(captchaId);

  if (!entry) {
    return { ok: false, message: 'Invalid or expired captcha. Please try a new one.' };
  }
  if (entry.expiresAt <= Date.now()) {
    return { ok: false, message: 'Captcha expired. Please request a new one.' };
  }

  const normalized = String(rawAnswer || '').trim().toUpperCase();
  if (!normalized || hashAnswer(normalized) !== entry.answerHash) {
    return { ok: false, message: 'Incorrect captcha text. Please try again.' };
  }

  return { ok: true };
};

// Test-only helper (never exposed as an HTTP route).
const getCaptchaAnswerForTest = (captchaId) => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('getCaptchaAnswerForTest is only available in test mode');
  }
  return testAnswers.get(captchaId);
};

module.exports = {
  createCaptcha,
  verifyCaptcha,
  getCaptchaAnswerForTest,
  _store: store,
};
