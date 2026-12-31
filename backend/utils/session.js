const crypto = require('crypto');
const { AppError } = require('./errors');

function base64UrlEncode(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buffer
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  let normalized = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4;
  if (padding > 0) {
    normalized += '='.repeat(4 - padding);
  }
  return Buffer.from(normalized, 'base64').toString('utf8');
}

function signPayload(data, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function ensureSecret(secret) {
  if (!secret || typeof secret !== 'string' || secret.trim().length < 16) {
    throw new AppError(
      'Server session configuration is missing or insecure. Please configure SESSION_SECRET.',
      500,
      'SESSION_CONFIG_ERROR'
    );
  }
}

/**
 * Creates an HMAC-SHA256 signed session token containing minimal user identity data.
 */
function createSessionToken(user, config) {
  ensureSecret(config.sessionSecret);

  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresSeconds = nowSeconds + Math.floor(config.sessionTtlMs / 1000);

  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.sub,
      email: user.email,
      name: user.name,
      picture: user.picture || '',
      role: user.role,
      iat: nowSeconds,
      exp: expiresSeconds,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signature = signPayload(signingInput, config.sessionSecret);
  return `${signingInput}.${signature}`;
}

/**
 * Verifies signature using timing-safe comparison and validates expiration.
 * Returns decoded payload or throws AppError(401).
 */
function verifySessionToken(token, config) {
  ensureSecret(config.sessionSecret);

  if (!token || typeof token !== 'string') {
    throw new AppError('Authentication required. Please sign in.', 401, 'SESSION_MISSING');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AppError('Invalid session token. Please sign in again.', 401, 'SESSION_INVALID');
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  const expectedSig = signPayload(`${headerPart}.${payloadPart}`, config.sessionSecret);

  const actualBuf = Buffer.from(signaturePart, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    throw new AppError('Invalid session signature. Please sign in again.', 401, 'SESSION_INVALID');
  }

  let payload;
  try {
    const header = JSON.parse(base64UrlDecode(headerPart));
    if (header.alg !== 'HS256') {
      throw new Error('Unsupported algorithm');
    }
    payload = JSON.parse(base64UrlDecode(payloadPart));
  } catch {
    throw new AppError('Malformed session token. Please sign in again.', 401, 'SESSION_INVALID');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!payload.exp || typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
    throw new AppError('Your session has expired. Please sign in again.', 401, 'SESSION_EXPIRED');
  }

  if (!payload.email || typeof payload.email !== 'string') {
    throw new AppError('Incomplete session data. Please sign in again.', 401, 'SESSION_INVALID');
  }

  return payload;
}

function getCookieOptions(config, { clearing = false } = {}) {
  const options = {
    httpOnly: true,
    secure: Boolean(config.cookieSecure),
    sameSite: config.cookieSameSite || 'lax',
    path: '/',
  };
  if (clearing) {
    options.maxAge = 0;
  } else {
    options.maxAge = config.sessionTtlMs;
  }
  return options;
}

module.exports = {
  createSessionToken,
  verifySessionToken,
  getCookieOptions,
};
