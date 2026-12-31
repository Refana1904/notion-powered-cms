const { createSessionToken, getCookieOptions } = require('../utils/session');
const { AppError } = require('../utils/errors');
const { getAccessibleContentRoles } = require('../utils/roles');

function createAuthController({ config, googleAuthService, roleService }) {
  async function googleLogin(req, res, next) {
    try {
      const idToken = req.body?.credential || req.body?.idToken;
      if (!idToken || typeof idToken !== 'string') {
        throw new AppError(
          'Google ID token is missing from the login request.',
          400,
          'MISSING_GOOGLE_TOKEN'
        );
      }

      const googleUser = await googleAuthService.verifyGoogleIdToken(idToken);
      const assignedRole = roleService.getRoleForEmail(googleUser.email);

      if (!assignedRole) {
        throw new AppError(
          'Your Google account is authenticated, but no application role has been assigned to this email. Please contact your administrator.',
          403,
          'ROLE_NOT_ASSIGNED'
        );
      }

      const sessionUser = {
        sub: googleUser.sub,
        email: googleUser.email,
        name: googleUser.name,
        picture: googleUser.picture,
        role: assignedRole,
      };

      const token = createSessionToken(sessionUser, config);
      res.cookie(config.cookieName, token, getCookieOptions(config));

      res.status(200).json({
        success: true,
        user: {
          ...sessionUser,
          accessibleContentRoles: getAccessibleContentRoles(assignedRole),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  function getMe(req, res) {
    res.status(200).json({
      success: true,
      user: req.user,
    });
  }

  function logout(req, res) {
    res.clearCookie(config.cookieName, getCookieOptions(config, { clearing: true }));
    res.status(200).json({
      success: true,
      message: 'Signed out successfully.',
    });
  }

  return {
    googleLogin,
    getMe,
    logout,
  };
}

module.exports = { createAuthController };
