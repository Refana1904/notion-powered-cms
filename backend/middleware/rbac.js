const { AppError } = require('../utils/errors');
const { normalizeRole } = require('../utils/roles');

/**
 * Enforces that req.user.role matches one of the allowed roles.
 * Always returns HTTP 403 Forbidden when an authenticated user lacks privilege.
 */
function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map(normalizeRole).filter(Boolean);

  return function rbacGuard(req, res, next) {
    if (!req.user || !req.user.role) {
      return next(
        new AppError('Authentication required. Please sign in.', 401, 'SESSION_MISSING')
      );
    }

    const userRole = normalizeRole(req.user.role);
    if (!userRole || !normalizedAllowed.includes(userRole)) {
      return next(
        new AppError(
          'Access denied. You do not have permission to perform this action.',
          403,
          'FORBIDDEN_ROLE'
        )
      );
    }

    next();
  };
}

module.exports = { requireRole };
