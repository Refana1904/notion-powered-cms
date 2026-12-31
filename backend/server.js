const { loadConfig } = require('./config/env');
const { createApp } = require('./app');

const config = loadConfig();
const app = createApp({ config });

function printStartupSummary() {
  console.log('');
  console.log('==========================================================');
  console.log('  Notion-Powered CMS Backend API (YZone · GCT)');
  console.log('==========================================================');
  console.log(`  Environment   : ${config.nodeEnv}`);
  console.log(`  Listening on  : http://localhost:${config.port}`);
  console.log(`  Allowed CORS  : ${config.allowedOrigins.join(', ')}`);
  console.log(`  Google SSO    : ${config.readiness.googleSsoConfigured ? 'Configured' : 'NOT configured (set GOOGLE_CLIENT_ID)'}`);
  console.log(`  Notion API    : ${config.readiness.notionConfigured ? 'Configured' : 'NOT configured (set NOTION_API_KEY & NOTION_DATABASE_ID)'}`);
  console.log(`  Session Secret: ${config.readiness.sessionSecretConfigured ? 'Configured' : 'Missing or weak (set 32+ char SESSION_SECRET)'}`);
  console.log(`  Default Role  : ${config.defaultRole ? config.defaultRole : 'deny (HTTP 403 for unassigned emails)'}`);
  console.log('==========================================================');
  console.log('');
}

const server = app.listen(config.port, () => {
  printStartupSummary();
});

process.on('SIGINT', () => {
  server.close(() => process.exit(0));
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
