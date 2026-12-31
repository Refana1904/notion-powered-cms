const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Load backend/.env first, falling back to repository root .env if present.
const backendEnvPath = path.resolve(__dirname, '../.env');
const rootEnvPath = path.resolve(__dirname, '../../.env');

if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

function parseAllowedOrigins(rawUrl) {
  const fallback = ['http://localhost:5173'];
  if (!rawUrl) return fallback;
  return rawUrl
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function parseSameSite(value) {
  const normalized = String(value || 'lax').trim().toLowerCase();
  if (['lax', 'strict', 'none'].includes(normalized)) {
    return normalized;
  }
  return 'lax';
}

function parseBoolean(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') return defaultValue;
  return String(value).trim().toLowerCase() === 'true';
}

function isPlaceholder(value) {
  if (!value) return true;
  const trimmed = String(value).trim().toLowerCase();
  return (
    trimmed.startsWith('your_') ||
    trimmed.startsWith('replace_with_') ||
    trimmed.includes('example')
  );
}

function loadConfig(overrides = {}) {
  const nodeEnv = overrides.nodeEnv || process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  const port = Number(overrides.port || process.env.PORT || 5000);
  const frontendUrl = overrides.frontendUrl || process.env.FRONTEND_URL || 'http://localhost:5173';
  const allowedOrigins = parseAllowedOrigins(frontendUrl);

  const googleClientId =
    overrides.googleClientId !== undefined
      ? overrides.googleClientId
      : process.env.GOOGLE_CLIENT_ID || '';

  const notionApiKey =
    overrides.notionApiKey !== undefined
      ? overrides.notionApiKey
      : process.env.NOTION_API_KEY || '';

  const notionDatabaseId =
    overrides.notionDatabaseId !== undefined
      ? overrides.notionDatabaseId
      : process.env.NOTION_DATABASE_ID || '';

  const sessionSecret =
    overrides.sessionSecret !== undefined
      ? overrides.sessionSecret
      : process.env.SESSION_SECRET || '';

  const sessionTtlHours = Math.max(
    1,
    Number(overrides.sessionTtlHours || process.env.SESSION_TTL_HOURS || 8)
  );

  const cookieName = overrides.cookieName || process.env.COOKIE_NAME || 'notion_cms_session';
  const cookieSameSite = parseSameSite(overrides.cookieSameSite || process.env.COOKIE_SAMESITE);
  const cookieSecure =
    overrides.cookieSecure !== undefined
      ? Boolean(overrides.cookieSecure)
      : isProduction || parseBoolean(process.env.COOKIE_SECURE, false);

  const defaultRoleRaw = String(
    overrides.defaultRole !== undefined
      ? overrides.defaultRole
      : process.env.DEFAULT_ROLE || 'deny'
  )
    .trim()
    .toLowerCase();

  const defaultRole = defaultRoleRaw === 'employee' ? 'Employee' : null;

  const roleAssignmentsJson =
    overrides.roleAssignmentsJson !== undefined
      ? overrides.roleAssignmentsJson
      : process.env.ROLE_ASSIGNMENTS_JSON || '';

  const roleConfigPath =
    overrides.roleConfigPath !== undefined
      ? overrides.roleConfigPath
      : process.env.ROLE_CONFIG_PATH
        ? path.resolve(__dirname, '..', process.env.ROLE_CONFIG_PATH)
        : path.resolve(__dirname, 'roles.local.json');

  return {
    nodeEnv,
    isProduction,
    port,
    frontendUrl,
    allowedOrigins,
    googleClientId: googleClientId.trim(),
    notionApiKey: notionApiKey.trim(),
    notionDatabaseId: notionDatabaseId.trim(),
    sessionSecret,
    sessionTtlHours,
    sessionTtlMs: sessionTtlHours * 60 * 60 * 1000,
    cookieName,
    cookieSameSite,
    cookieSecure,
    defaultRole,
    roleAssignmentsJson,
    roleConfigPath,
    readiness: {
      googleSsoConfigured: Boolean(googleClientId.trim()) && !isPlaceholder(googleClientId),
      notionConfigured:
        Boolean(notionApiKey.trim()) &&
        !isPlaceholder(notionApiKey) &&
        Boolean(notionDatabaseId.trim()) &&
        !isPlaceholder(notionDatabaseId),
      sessionSecretConfigured:
        Boolean(sessionSecret) && sessionSecret.length >= 32 && !isPlaceholder(sessionSecret),
    },
  };
}

module.exports = {
  loadConfig,
  isPlaceholder,
};
