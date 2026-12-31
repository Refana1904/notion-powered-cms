const ROLES = Object.freeze({
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  EMPLOYEE: 'Employee',
});

const ROLE_LIST = Object.freeze([ROLES.ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE]);

/**
 * Exact access matrix required by the Notion CMS specification:
 * - Admin:    can view content tagged Admin, Manager, or Employee + Admin panel
 * - Manager:  can view content tagged Manager or Employee
 * - Employee: can view content tagged Employee only
 */
const ACCESSIBLE_CONTENT_ROLES = Object.freeze({
  [ROLES.ADMIN]: Object.freeze([ROLES.ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE]),
  [ROLES.MANAGER]: Object.freeze([ROLES.MANAGER, ROLES.EMPLOYEE]),
  [ROLES.EMPLOYEE]: Object.freeze([ROLES.EMPLOYEE]),
});

const ROLE_METADATA = Object.freeze([
  {
    name: ROLES.ADMIN,
    level: 3,
    summary: 'Full access to all published content and administrative controls.',
    canAccessContentFor: [ROLES.ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE],
    canAccessAdminPanel: true,
    canManageRoles: true,
  },
  {
    name: ROLES.MANAGER,
    level: 2,
    summary: 'Can view Manager-level and Employee-level published content.',
    canAccessContentFor: [ROLES.MANAGER, ROLES.EMPLOYEE],
    canAccessAdminPanel: false,
    canManageRoles: false,
  },
  {
    name: ROLES.EMPLOYEE,
    level: 1,
    summary: 'Can view Employee-level published content only.',
    canAccessContentFor: [ROLES.EMPLOYEE],
    canAccessAdminPanel: false,
    canManageRoles: false,
  },
]);

function normalizeRole(value) {
  if (!value) return null;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'admin') return ROLES.ADMIN;
  if (normalized === 'manager') return ROLES.MANAGER;
  if (normalized === 'employee') return ROLES.EMPLOYEE;
  return null;
}

function getAccessibleContentRoles(userRole) {
  const role = normalizeRole(userRole);
  if (!role) return [];
  return ACCESSIBLE_CONTENT_ROLES[role] || [];
}

/**
 * Determines whether a user with `userRole` may view content whose
 * Notion `Allowed Roles` multi-select contains `allowedRoles`.
 *
 * Security principle: Fail closed.
 * If a published page has NO valid Allowed Roles assigned, only Admin can view it
 * to prevent accidental exposure of untagged confidential content.
 */
function canAccessContent(userRole, allowedRoles = []) {
  const normalizedUserRole = normalizeRole(userRole);
  if (!normalizedUserRole) return false;

  const normalizedAllowed = (Array.isArray(allowedRoles) ? allowedRoles : [])
    .map(normalizeRole)
    .filter(Boolean);

  if (normalizedAllowed.length === 0) {
    return normalizedUserRole === ROLES.ADMIN;
  }

  const permittedForUser = getAccessibleContentRoles(normalizedUserRole);
  return normalizedAllowed.some((requiredRole) => permittedForUser.includes(requiredRole));
}

function isAdmin(userRole) {
  return normalizeRole(userRole) === ROLES.ADMIN;
}

module.exports = {
  ROLES,
  ROLE_LIST,
  ROLE_METADATA,
  ACCESSIBLE_CONTENT_ROLES,
  normalizeRole,
  getAccessibleContentRoles,
  canAccessContent,
  isAdmin,
};
