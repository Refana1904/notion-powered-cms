const express = require('express');

function createContentRoutes(contentController, requireAuth) {
  const router = express.Router();

  // Every content endpoint requires a verified session cookie and role resolution.
  router.use(requireAuth);

  router.get('/', contentController.listContent);
  router.get('/:id', contentController.getContentById);

  return router;
}

module.exports = { createContentRoutes };
