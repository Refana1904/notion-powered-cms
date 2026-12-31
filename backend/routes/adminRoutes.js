const express = require('express');
const { ROLES } = require('../utils/roles');
const { requireRole } = require('../middleware/rbac');

function createAdminRoutes(adminController, requireAuth) {
  const router = express.Router();

  // All admin endpoints strictly require authenticated Admin role (HTTP 403 otherwise).
  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/overview', adminController.getOverview);
  router.get('/users', adminController.getUsers);
  router.get('/roles', adminController.getRoles);
  router.put('/roles', adminController.upsertRole);
  router.delete('/roles/:email', adminController.deleteRole);

  return router;
}

module.exports = { createAdminRoutes };
