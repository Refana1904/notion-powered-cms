const { OAuth2Client } = require('google-auth-library');
const { AppError } = require('../utils/errors');
const { normalizeEmail } = require('../utils/validators');
const { isPlaceholder } = require('../config/env');

function createGoogleAuthService(config, customClient = null) {
  const client =
    customClient ||
    (config.googleClientId ? new OAuth2Client(config.googleClientId) : null);

  async function verifyGoogleIdToken(idToken) {
    if (!config.googleClientId || isPlaceholder(config.googleClientId)) {
      throw new AppError(
        'Google Sign-In is not configured on the server yet. Please set GOOGLE_CLIENT_ID in backend/.env.',
        503,
        'GOOGLE_SSO_NOT_CONFIGURED'
      );
    }

    if (!idToken || typeof idToken !== 'string' || idToken.trim().length < 20) {
      throw new AppError(
        'A valid Google ID token is required to sign in.',
        400,
        'MISSING_GOOGLE_TOKEN'
      );
    }

    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken: idToken.trim(),
        audience: config.googleClientId,
      });
    } catch {
      throw new AppError(
        'Google authentication could not be verified. Please try signing in again.',
        401,
        'INVALID_GOOGLE_TOKEN'
      );
    }

    const payload = ticket.getPayload();
    if (!payload) {
      throw new AppError(
        'Google authentication returned an empty profile payload.',
        401,
        'INVALID_GOOGLE_TOKEN'
      );
    }

    if (payload.email_verified !== true) {
      throw new AppError(
        'Your Google email address is not verified. Please verify your email with Google before signing in.',
        403,
        'EMAIL_NOT_VERIFIED'
      );
    }

    const email = normalizeEmail(payload.email);
    if (!email) {
      throw new AppError(
        'Google account did not include a valid email address.',
        401,
        'INVALID_GOOGLE_TOKEN'
      );
    }

    return {
      sub: String(payload.sub || ''),
      email,
      emailVerified: true,
      name: payload.name || payload.given_name || email.split('@')[0],
      picture: payload.picture || '',
      hostedDomain: payload.hd || null,
    };
  }

  return {
    verifyGoogleIdToken,
  };
}

module.exports = { createGoogleAuthService };
