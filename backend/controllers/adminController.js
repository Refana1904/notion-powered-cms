const { ROLE_METADATA } = require('../utils/roles');

function createAdminController({ notionService, roleService }) {
  async function getOverview(req, res, next) {
    try {
      const contentOverview = await notionService.getAdminContentOverview();
      const roleSummary = roleService.listAssignments();

      res.status(200).json({
        success: true,
        data: {
          content: contentOverview,
          users: {
            total: roleSummary.total,
            counts: roleSummary.counts,
            source: roleSummary.source,
            updatedAt: roleSummary.updatedAt,
            defaultRolePolicy: roleSummary.defaultRolePolicy,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  function getUsers(req, res) {
    const assignments = roleService.listAssignments();
    res.status(200).json({
      success: true,
      data: assignments,
    });
  }

  function getRoles(req, res) {
    const assignments = roleService.listAssignments();
    res.status(200).json({
      success: true,
      data: {
        roles: ROLE_METADATA,
        assignments: assignments.grouped,
        users: assignments.users,
        counts: assignments.counts,
        source: assignments.source,
        updatedAt: assignments.updatedAt,
        defaultRolePolicy: assignments.defaultRolePolicy,
      },
    });
  }

  function upsertRole(req, res, next) {
    try {
      const { email, role } = req.body || {};
      const result = roleService.assignRole(email, role, req.user.email);

      res.status(200).json({
        success: true,
        message: `Assigned ${result.role} role to ${result.email}.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  function deleteRole(req, res, next) {
    try {
      const email = decodeURIComponent(req.params.email || '');
      const result = roleService.removeRole(email, req.user.email);

      res.status(200).json({
        success: true,
        message: `Removed role assignment for ${result.email}.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  return {
    getOverview,
    getUsers,
    getRoles,
    upsertRole,
    deleteRole,
  };
}

module.exports = { createAdminController };
