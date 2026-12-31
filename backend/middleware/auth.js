const { verifySessionToken, getCookieOptions } = require('../utils/session');
const { AppError } = require('../utils/errors');
const { normalizeRole, getAccessibleContentRoles } = require('../utils/roles');

/**
 * Authenticates the request using the signed HttpOnly session cookie.
 * Always re-resolves the user's role from the server-side roleService so
 * role updates or revocations take effect immediately.
 */
function createAuthMiddleware(config, roleService) {
  return function requireAuth(req, res, next) {
    try {
      const token = req.cookies?.[config.cookieName];
      if (!token) {
        throw new AppError('Authentication required. Please sign in.', 401, 'SESSION_MISSING');
      }

      const payload = verifySessionToken(token, config);
      const currentRole = normalizeRole(roleService.getRoleForEmail(payload.email));

      if (!currentRole) {
        // User has been removed from role configuration; clear session immediately.
        res.clearCookie(config.cookieName, getCookieOptions(config, { clearing: true }));
        throw new AppError(
          'Your account no longer has an assigned role. Please contact your administrator.',
          403,
          'ROLE_REVOKED'
        );
      }

      req.user = {
        sub: payload.sub,
        email: payload.email,
        name: payload.name,
        picture: payload.picture || '',
        role: currentRole,
        accessibleContentRoles: getAccessibleContentRoles(currentRole),
      };

      next();
    } catch (error) {
      if (
        error instanceof AppError &&
        (error.code === 'SESSION_EXPIRED' || error.code === 'SESSION_INVALID')
      ) {
        res.clearCookie(config.cookieName, getCookieOptions(config, { clearing: true }));
      }
      next(error);
    }
  };
}

module.exports = { createAuthMiddleware };
