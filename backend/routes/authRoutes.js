const express = require('express');

function createAuthRoutes(authController, requireAuth) {
  const router = express.Router();

  router.post('/google', authController.googleLogin);
  router.get('/me', requireAuth, authController.getMe);
  router.post('/logout', authController.logout);

  return router;
}

module.exports = { createAuthRoutes };
