const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NOTION_HEX_ID_REGEX = /^[a-f0-9]{32}$/i;
const NOTION_UUID_REGEX = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

function isValidEmail(email) {
  const normalized = normalizeEmail(email);
  return normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

/**
 * Validates and normalizes Notion Page / Database IDs into canonical dashed UUID format.
 * Rejects anything containing unexpected characters to prevent injection/SSRF issues.
 */
function normalizeNotionId(rawId) {
  if (typeof rawId !== 'string') return null;
  const trimmed = rawId.trim();
  if (NOTION_UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const stripped = trimmed.replace(/-/g, '');
  if (NOTION_HEX_ID_REGEX.test(stripped)) {
    return [
      stripped.slice(0, 8),
      stripped.slice(8, 12),
      stripped.slice(12, 16),
      stripped.slice(16, 20),
      stripped.slice(20, 32),
    ]
      .join('-')
      .toLowerCase();
  }
  return null;
}

function sanitizeSafeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeSort(rawSort) {
  const value = String(rawSort || 'newest').trim().toLowerCase();
  if (['newest', 'oldest', 'title-asc', 'title-desc'].includes(value)) {
    return value;
  }
  return 'newest';
}

module.exports = {
  normalizeEmail,
  isValidEmail,
  normalizeNotionId,
  sanitizeSafeUrl,
  sanitizeSort,
};
