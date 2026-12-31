const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const { loadConfig } = require('./config/env');
const { securityHeaders } = require('./middleware/securityHeaders');
const { createAuthMiddleware } = require('./middleware/auth');
const { notFoundHandler, createErrorHandler } = require('./middleware/errorHandler');

const { createRoleService } = require('./services/roleService');
const { createGoogleAuthService } = require('./services/googleAuthService');
const { createNotionService } = require('./services/notionService');

const { createAuthController } = require('./controllers/authController');
const { createContentController } = require('./controllers/contentController');
const { createAdminController } = require('./controllers/adminController');

const { createHealthRoutes } = require('./routes/healthRoutes');
const { createAuthRoutes } = require('./routes/authRoutes');
const { createContentRoutes } = require('./routes/contentRoutes');
const { createAdminRoutes } = require('./routes/adminRoutes');

function createApp(overrides = {}) {
  const config = overrides.config || loadConfig();

  const roleService = overrides.roleService || createRoleService(config);
  const googleAuthService = overrides.googleAuthService || createGoogleAuthService(config);
  const notionService = overrides.notionService || createNotionService(config);

  const requireAuth = createAuthMiddleware(config, roleService);

  const authController = createAuthController({ config, googleAuthService, roleService });
  const contentController = createContentController({ notionService });
  const adminController = createAdminController({ notionService, roleService });

  const app = express();

  // Disable X-Powered-By header to avoid fingerprinting Express.
  app.disable('x-powered-by');
  if (config.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(securityHeaders(config));

  // Strict CORS restricted to the configured frontend origin(s) with credential support.
  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / Postman requests with no Origin header.
        if (!origin) return callback(null, true);
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (config.allowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS policy: Origin ${origin} not allowed`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Root endpoint providing basic service information.
  app.get('/', (req, res) => {
    res.status(200).json({
      service: 'Notion-Powered CMS with Google SSO & RBAC',
      status: 'running',
      healthCheck: '/api/health',
    });
  });

  // Mount REST API routes.
  app.use('/api/health', createHealthRoutes(config));
  app.use('/api/auth', createAuthRoutes(authController, requireAuth));
  app.use('/api/content', createContentRoutes(contentController, requireAuth));
  app.use('/api/admin', createAdminRoutes(adminController, requireAuth));

  // Catch unknown routes and handle all errors safely.
  app.use(notFoundHandler);
  app.use(createErrorHandler(config));

  return app;
}

module.exports = { createApp };
