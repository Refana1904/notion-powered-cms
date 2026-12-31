const express = require('express');

function createHealthRoutes(config) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.status(200).json({
      success: true,
      status: 'ok',
      service: 'Notion-Powered CMS API',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
      configuration: {
        googleSsoConfigured: config.readiness.googleSsoConfigured,
        notionConfigured: config.readiness.notionConfigured,
        sessionSecretConfigured: config.readiness.sessionSecretConfigured,
        defaultRolePolicy: config.defaultRole ? config.defaultRole : 'deny',
      },
    });
  });

  return router;
}

module.exports = { createHealthRoutes };
