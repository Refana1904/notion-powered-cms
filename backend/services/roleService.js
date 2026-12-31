const fs = require('fs');
const path = require('path');
const { ROLES, ROLE_LIST, normalizeRole } = require('../utils/roles');
const { normalizeEmail, isValidEmail } = require('../utils/validators');
const { AppError } = require('../utils/errors');

/**
 * Normalizes a role-mapping object of the shape:
 *   { admin: ["a@example.com"], manager: ["b@example.com"], employee: ["c@example.com"] }
 * Returns a Map<lowercaseEmail, 'Admin'|'Manager'|'Employee'>.
 * Highest privilege wins if an email is accidentally listed twice.
 */
function buildRoleMapFromGroups(groups) {
  const map = new Map();
  const precedence = [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.ADMIN];

  if (!groups || typeof groups !== 'object') {
    return map;
  }

  for (const roleName of precedence) {
    const lowerKey = roleName.toLowerCase();
    const list =
      groups[lowerKey] || groups[roleName] || groups[roleName.toUpperCase()] || [];
    if (!Array.isArray(list)) continue;

    for (const rawEmail of list) {
      const email = normalizeEmail(rawEmail);
      if (isValidEmail(email)) {
        map.set(email, roleName);
      }
    }
  }

  return map;
}

function serializeRoleMap(map) {
  const grouped = {
    admin: [],
    manager: [],
    employee: [],
  };
  for (const [email, role] of map.entries()) {
    const key = role.toLowerCase();
    if (grouped[key]) {
      grouped[key].push(email);
    }
  }
  grouped.admin.sort();
  grouped.manager.sort();
  grouped.employee.sort();
  return grouped;
}

function parseEnvRoleAssignments(rawJson) {
  if (!rawJson || !String(rawJson).trim()) {
    return new Map();
  }
  try {
    const parsed = JSON.parse(rawJson);
    return buildRoleMapFromGroups(parsed);
  } catch (err) {
    console.warn(
      '[RoleService] Warning: ROLE_ASSIGNMENTS_JSON is not valid JSON. Starting with empty seed mapping.'
    );
    return new Map();
  }
}

function createRoleService(config) {
  const roleFilePath = config.roleConfigPath;

  function loadCurrentMap() {
    // If an Admin has persisted live role changes to disk, that file is authoritative.
    if (roleFilePath && fs.existsSync(roleFilePath)) {
      try {
        const content = fs.readFileSync(roleFilePath, 'utf8');
        const parsed = JSON.parse(content);
        if (parsed && typeof parsed === 'object') {
          const source = parsed.assignments || parsed;
          return {
            map: buildRoleMapFromGroups(source),
            source: 'file',
            updatedAt: parsed.updatedAt || null,
          };
        }
      } catch {
        console.warn('[RoleService] Warning: Could not read local role config file; falling back to env.');
      }
    }

    return {
      map: parseEnvRoleAssignments(config.roleAssignmentsJson),
      source: 'env',
      updatedAt: null,
    };
  }

  function persistMap(map) {
    if (!roleFilePath) {
      throw new AppError(
        'Persistent role configuration path is not configured.',
        500,
        'ROLE_CONFIG_ERROR'
      );
    }
    const dir = path.dirname(roleFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const updatedAt = new Date().toISOString();
    const payload = {
      updatedAt,
      assignments: serializeRoleMap(map),
    };

    // Atomic write via temp file + rename to prevent partial JSON corruption.
    const tmpPath = `${roleFilePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    fs.renameSync(tmpPath, roleFilePath);

    return updatedAt;
  }

  function getRoleForEmail(email) {
    const normalized = normalizeEmail(email);
    if (!normalized) return null;

    const { map } = loadCurrentMap();
    if (map.has(normalized)) {
      return map.get(normalized);
    }

    return config.defaultRole || null;
  }

  function isExplicitlyAssigned(email) {
    const normalized = normalizeEmail(email);
    const { map } = loadCurrentMap();
    return map.has(normalized);
  }

  function listAssignments() {
    const { map, source, updatedAt } = loadCurrentMap();
    const users = [];
    for (const [email, role] of map.entries()) {
      users.push({ email, role });
    }
    users.sort((a, b) => {
      const roleOrder = { Admin: 0, Manager: 1, Employee: 2 };
      const diff = (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9);
      return diff !== 0 ? diff : a.email.localeCompare(b.email);
    });

    return {
      users,
      grouped: serializeRoleMap(map),
      total: users.length,
      counts: {
        Admin: users.filter((u) => u.role === ROLES.ADMIN).length,
        Manager: users.filter((u) => u.role === ROLES.MANAGER).length,
        Employee: users.filter((u) => u.role === ROLES.EMPLOYEE).length,
      },
      source,
      updatedAt,
      defaultRolePolicy: config.defaultRole ? config.defaultRole : 'deny',
    };
  }

  function assignRole(rawEmail, rawRole, actorEmail) {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
      throw new AppError('Please provide a valid email address.', 400, 'INVALID_EMAIL');
    }

    const role = normalizeRole(rawRole);
    if (!role || !ROLE_LIST.includes(role)) {
      throw new AppError(
        `Invalid role. Allowed roles are: ${ROLE_LIST.join(', ')}.`,
        400,
        'INVALID_ROLE'
      );
    }

    const { map } = loadCurrentMap();
    const previousRole = map.get(email) || null;

    // Safeguard: prevent removing the last Admin (prevents total admin lockout).
    if (previousRole === ROLES.ADMIN && role !== ROLES.ADMIN) {
      const adminCount = Array.from(map.values()).filter((r) => r === ROLES.ADMIN).length;
      if (adminCount <= 1) {
        throw new AppError(
          'Cannot demote the last remaining Admin account. Assign another Admin first.',
          409,
          'LAST_ADMIN_PROTECTION'
        );
      }
      if (actorEmail && normalizeEmail(actorEmail) === email) {
        throw new AppError(
          'Admins cannot demote their own active account directly.',
          409,
          'SELF_DEMOTION_BLOCKED'
        );
      }
    }

    map.set(email, role);
    const updatedAt = persistMap(map);

    return {
      email,
      previousRole,
      role,
      updatedAt,
    };
  }

  function removeRole(rawEmail, actorEmail) {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
      throw new AppError('Please provide a valid email address.', 400, 'INVALID_EMAIL');
    }

    const { map } = loadCurrentMap();
    if (!map.has(email)) {
      throw new AppError('No role assignment found for that email address.', 404, 'USER_NOT_FOUND');
    }

    const previousRole = map.get(email);
    if (previousRole === ROLES.ADMIN) {
      const adminCount = Array.from(map.values()).filter((r) => r === ROLES.ADMIN).length;
      if (adminCount <= 1) {
        throw new AppError(
          'Cannot remove the last remaining Admin account.',
          409,
          'LAST_ADMIN_PROTECTION'
        );
      }
      if (actorEmail && normalizeEmail(actorEmail) === email) {
        throw new AppError(
          'You cannot remove your own active Admin assignment.',
          409,
          'SELF_REMOVAL_BLOCKED'
        );
      }
    }

    map.delete(email);
    const updatedAt = persistMap(map);

    return {
      email,
      removedRole: previousRole,
      updatedAt,
    };
  }

  return {
    getRoleForEmail,
    isExplicitlyAssigned,
    listAssignments,
    assignRole,
    removeRole,
  };
}

module.exports = {
  createRoleService,
  buildRoleMapFromGroups,
  serializeRoleMap,
};
