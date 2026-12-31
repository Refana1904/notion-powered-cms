const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadConfig } = require('../config/env');
const { createApp } = require('../app');
const { createRoleService } = require('../services/roleService');
const { createGoogleAuthService } = require('../services/googleAuthService');
const { createNotionService } = require('../services/notionService');
const { createSessionToken, verifySessionToken } = require('../utils/session');
const { canAccessContent, ROLES } = require('../utils/roles');

const TEST_DB_ID = '11111111-2222-3333-4444-555555555555';
const OTHER_DB_ID = '99999999-8888-7777-6666-555555555555';

const PAGE_IDS = {
  ADMIN_ONLY: 'aaaa1111-1111-1111-1111-111111111111',
  MANAGER_ONLY: 'bbbb2222-2222-2222-2222-222222222222',
  EMPLOYEE_ALL: 'cccc3333-3333-3333-3333-333333333333',
  UNTAGGED_PUB: 'dddd4444-4444-4444-4444-444444444444',
  DRAFT_PAGE: 'eeee5555-5555-5555-5555-555555555555',
  FOREIGN_DB: 'ffff6666-6666-6666-6666-666666666666',
};

function makeNotionPage({ id, title, description, category, roles, status, date, author, dbId = TEST_DB_ID }) {
  return {
    object: 'page',
    id,
    archived: false,
    in_trash: false,
    parent: { type: 'database_id', database_id: dbId },
    created_time: `${date}T09:00:00.000Z`,
    last_edited_time: `${date}T12:00:00.000Z`,
    properties: {
      Title: { type: 'title', title: [{ plain_text: title }] },
      Description: { type: 'rich_text', rich_text: [{ plain_text: description }] },
      Category: { type: 'select', select: category ? { name: category } : null },
      'Allowed Roles': {
        type: 'multi_select',
        multi_select: roles.map((name) => ({ name })),
      },
      Status: { type: 'select', select: { name: status } },
      'Created Date': { type: 'date', date: { start: date } },
      Author: { type: 'rich_text', rich_text: [{ plain_text: author }] },
    },
  };
}

function buildCookieHeader(setCookieValue) {
  return setCookieValue ? setCookieValue.split(';')[0] : '';
}

describe('Notion-Powered CMS Backend Verification', () => {
  let server;
  let baseUrl;
  let tmpDir;
  let config;
  let blockFetchCalls = [];

  const pages = [
    makeNotionPage({
      id: PAGE_IDS.ADMIN_ONLY,
      title: 'Board Security Strategy',
      description: 'Confidential executive roadmap.',
      category: 'Leadership',
      roles: ['Admin'],
      status: 'Published',
      date: '2026-12-20',
      author: 'CISO',
    }),
    makeNotionPage({
      id: PAGE_IDS.MANAGER_ONLY,
      title: 'Manager Performance Rubric',
      description: 'Quarterly review framework.',
      category: 'HR',
      roles: ['Manager'],
      status: 'Published',
      date: '2026-12-18',
      author: 'People Ops',
    }),
    makeNotionPage({
      id: PAGE_IDS.EMPLOYEE_ALL,
      title: 'Employee Onboarding Guide',
      description: 'Welcome handbook for new hires.',
      category: 'Onboarding',
      roles: ['Employee'],
      status: 'Published',
      date: '2026-12-15',
      author: 'YZone Editorial',
    }),
    makeNotionPage({
      id: PAGE_IDS.UNTAGGED_PUB,
      title: 'Legacy Untagged Policy',
      description: 'No Allowed Roles tag set.',
      category: 'Policies',
      roles: [],
      status: 'Published',
      date: '2026-12-10',
      author: 'Compliance',
    }),
    makeNotionPage({
      id: PAGE_IDS.DRAFT_PAGE,
      title: 'Unpublished Draft Spec',
      description: 'Work in progress.',
      category: 'Engineering',
      roles: ['Employee'],
      status: 'Draft',
      date: '2026-12-25',
      author: 'Engineering',
    }),
    makeNotionPage({
      id: PAGE_IDS.FOREIGN_DB,
      title: 'External Unrelated Page',
      description: 'Outside CMS database.',
      category: 'Misc',
      roles: ['Employee'],
      status: 'Published',
      date: '2026-12-22',
      author: 'Unknown',
      dbId: OTHER_DB_ID,
    }),
  ];

  // Controlled in-test Google OAuth verifier stub (never used in production app).
  const googleTokens = {
    'valid-admin-google-id-token-1234567890': {
      sub: 'g-admin',
      email: 'admin@yzone.test',
      email_verified: true,
      name: 'Alice Admin',
      picture: 'https://example.com/admin.png',
    },
    'valid-manager-google-id-token-1234567890': {
      sub: 'g-manager',
      email: 'manager@yzone.test',
      email_verified: true,
      name: 'Maya Manager',
      picture: 'https://example.com/manager.png',
    },
    'valid-employee-google-id-token-1234567890': {
      sub: 'g-employee',
      email: 'employee@yzone.test',
      email_verified: true,
      name: 'Evan Employee',
      picture: 'https://example.com/employee.png',
    },
    'valid-unassigned-google-id-token-1234567890': {
      sub: 'g-stranger',
      email: 'stranger@yzone.test',
      email_verified: true,
      name: 'Sam Stranger',
      picture: '',
    },
    'unverified-email-google-id-token-1234567890': {
      sub: 'g-unverified',
      email: 'employee@yzone.test',
      email_verified: false,
      name: 'Unverified User',
      picture: '',
    },
  };

  const mockGoogleClient = {
    async verifyIdToken({ idToken }) {
      const payload = googleTokens[idToken];
      if (!payload) {
        throw new Error('Invalid token');
      }
      return { getPayload: () => payload };
    },
  };

  // Controlled in-test Notion SDK stub (never used in production app).
  const mockNotionClient = {
    databases: {
      async query(params) {
        const dbPages = pages.filter((p) => p.parent.database_id === params.database_id);
        const filtered = params.filter?.select?.equals
          ? dbPages.filter(
              (p) => p.properties.Status.select.name === params.filter.select.equals
            )
          : dbPages;
        return {
          results: filtered,
          has_more: false,
          next_cursor: null,
        };
      },
    },
    pages: {
      async retrieve({ page_id }) {
        const found = pages.find((p) => p.id === page_id);
        if (!found) {
          const err = new Error('Not found');
          err.code = 'object_not_found';
          err.status = 404;
          throw err;
        }
        return found;
      },
    },
    blocks: {
      children: {
        async list({ block_id }) {
          blockFetchCalls.push(block_id);
          return {
            results: [
              {
                id: 'blk-1',
                type: 'heading_2',
                has_children: false,
                heading_2: { rich_text: [{ plain_text: 'Overview', annotations: {} }] },
              },
              {
                id: 'blk-2',
                type: 'paragraph',
                has_children: false,
                paragraph: {
                  rich_text: [
                    {
                      plain_text: 'Safe content from Notion.',
                      href: 'javascript:alert(1)',
                      annotations: { bold: true },
                    },
                  ],
                },
              },
            ],
            has_more: false,
            next_cursor: null,
          };
        },
      },
    },
  };

  async function loginAs(tokenKey) {
    const res = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: tokenKey }),
    });
    const cookie = buildCookieHeader(res.headers.get('set-cookie'));
    const body = await res.json();
    return { res, cookie, body };
  }

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-cms-test-'));
    config = loadConfig({
      nodeEnv: 'test',
      frontendUrl: 'http://localhost:5173',
      googleClientId: '123456789-test.apps.googleusercontent.com',
      notionApiKey: 'secret_test_token_value',
      notionDatabaseId: TEST_DB_ID,
      sessionSecret: 'a-very-strong-test-session-secret-with-more-than-32-chars',
      cookieSecure: false,
      defaultRole: 'deny',
      roleAssignmentsJson: JSON.stringify({
        admin: ['admin@yzone.test'],
        manager: ['manager@yzone.test'],
        employee: ['employee@yzone.test'],
      }),
      roleConfigPath: path.join(tmpDir, 'roles.local.json'),
    });

    const roleService = createRoleService(config);
    const googleAuthService = createGoogleAuthService(config, mockGoogleClient);
    const notionService = createNotionService(config, mockNotionClient);
    const app = createApp({ config, roleService, googleAuthService, notionService });

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('exposes health check without leaking secrets and sets security headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-powered-by'), null);

    const text = await res.text();
    assert.ok(!text.includes('secret_test_token_value'));
    assert.ok(!text.includes(config.sessionSecret));

    const json = JSON.parse(text);
    assert.equal(json.status, 'ok');
    assert.equal(json.configuration.googleSsoConfigured, true);
    assert.equal(json.configuration.notionConfigured, true);
  });

  it('rejects disallowed CORS origins with HTTP 403', async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(res.status, 403);
  });

  it('validates session token signatures and rejects tampered tokens', () => {
    const valid = createSessionToken(
      { sub: '1', email: 'admin@yzone.test', name: 'Alice', role: ROLES.ADMIN },
      config
    );
    const decoded = verifySessionToken(valid, config);
    assert.equal(decoded.email, 'admin@yzone.test');

    const parts = valid.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tampered_signature`;
    assert.throws(() => verifySessionToken(tampered, config), /Invalid session signature/);
  });

  it('handles Google SSO login failures cleanly', async () => {
    const missingRes = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(missingRes.status, 400);

    const invalid = await loginAs('not-a-valid-token-at-all-123456');
    assert.equal(invalid.res.status, 401);

    const unverified = await loginAs('unverified-email-google-id-token-1234567890');
    assert.equal(unverified.res.status, 403);
    assert.equal(unverified.body.error.code, 'EMAIL_NOT_VERIFIED');

    const unassigned = await loginAs('valid-unassigned-google-id-token-1234567890');
    assert.equal(unassigned.res.status, 403);
    assert.equal(unassigned.body.error.code, 'ROLE_NOT_ASSIGNED');
  });

  it('sets HttpOnly cookie on valid login, validates /me, and clears on logout', async () => {
    const unauthMe = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthMe.status, 401);

    const { res, cookie, body } = await loginAs('valid-employee-google-id-token-1234567890');
    assert.equal(res.status, 200);
    const rawSetCookie = res.headers.get('set-cookie');
    assert.ok(rawSetCookie.includes('HttpOnly'));
    assert.ok(rawSetCookie.includes('SameSite=Lax'));
    assert.equal(body.user.role, ROLES.EMPLOYEE);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.user.email, 'employee@yzone.test');

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(logoutRes.status, 200);
    assert.ok(logoutRes.headers.get('set-cookie').includes('Max-Age=0'));
  });

  it('enforces fail-closed RBAC helper rules strictly', () => {
    assert.equal(canAccessContent(ROLES.ADMIN, ['Admin']), true);
    assert.equal(canAccessContent(ROLES.ADMIN, []), true);
    assert.equal(canAccessContent(ROLES.MANAGER, ['Manager']), true);
    assert.equal(canAccessContent(ROLES.MANAGER, ['Employee']), true);
    assert.equal(canAccessContent(ROLES.MANAGER, ['Admin']), false);
    assert.equal(canAccessContent(ROLES.MANAGER, []), false);
    assert.equal(canAccessContent(ROLES.EMPLOYEE, ['Employee']), true);
    assert.equal(canAccessContent(ROLES.EMPLOYEE, ['Manager']), false);
    assert.equal(canAccessContent(ROLES.EMPLOYEE, ['Admin']), false);
    assert.equal(canAccessContent(ROLES.EMPLOYEE, []), false);
  });

  it('enforces RBAC on GET /api/content and GET /api/content/:id before fetching blocks', async () => {
    const admin = await loginAs('valid-admin-google-id-token-1234567890');
    const manager = await loginAs('valid-manager-google-id-token-1234567890');
    const employee = await loginAs('valid-employee-google-id-token-1234567890');

    // Admin sees all 4 published pages (never Drafts)
    const adminList = await (
      await fetch(`${baseUrl}/api/content`, { headers: { Cookie: admin.cookie } })
    ).json();
    assert.equal(adminList.data.totalAccessible, 4);

    // Manager sees Manager + Employee (2 items)
    const managerList = await (
      await fetch(`${baseUrl}/api/content`, { headers: { Cookie: manager.cookie } })
    ).json();
    assert.equal(managerList.data.totalAccessible, 2);

    // Employee sees Employee only (1 item)
    const empList = await (
      await fetch(`${baseUrl}/api/content`, { headers: { Cookie: employee.cookie } })
    ).json();
    assert.equal(empList.data.totalAccessible, 1);
    assert.equal(empList.data.items[0].id, PAGE_IDS.EMPLOYEE_ALL);

    // Search + filter + sort
    const searchRes = await (
      await fetch(`${baseUrl}/api/content?search=Onboarding&category=Onboarding&sort=title-asc`, {
        headers: { Cookie: admin.cookie },
      })
    ).json();
    assert.equal(searchRes.data.filteredCount, 1);

    // Employee blocked from Admin, Manager, Untagged, Draft & Foreign DB -> HTTP 403
    blockFetchCalls = [];
    for (const deniedId of [
      PAGE_IDS.ADMIN_ONLY,
      PAGE_IDS.MANAGER_ONLY,
      PAGE_IDS.UNTAGGED_PUB,
      PAGE_IDS.DRAFT_PAGE,
      PAGE_IDS.FOREIGN_DB,
    ]) {
      const deniedRes = await fetch(`${baseUrl}/api/content/${deniedId}`, {
        headers: { Cookie: employee.cookie },
      });
      assert.equal(deniedRes.status, 403, `Expected 403 for employee accessing ${deniedId}`);
    }
    // Critical security check: Notion blocks API must NEVER be called on unauthorized requests!
    assert.equal(blockFetchCalls.length, 0);

    // Manager blocked from Admin-only content
    const mgrDenied = await fetch(`${baseUrl}/api/content/${PAGE_IDS.ADMIN_ONLY}`, {
      headers: { Cookie: manager.cookie },
    });
    assert.equal(mgrDenied.status, 403);
    assert.equal(blockFetchCalls.length, 0);

    // Authorized Admin reads detail page & unsafe javascript: link is sanitized to null
    const adminDetailRes = await fetch(`${baseUrl}/api/content/${PAGE_IDS.ADMIN_ONLY}`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(adminDetailRes.status, 200);
    const adminDetail = await adminDetailRes.json();
    assert.equal(adminDetail.data.blocks.length, 2);
    assert.equal(adminDetail.data.blocks[1].richText[0].href, null);
    assert.equal(blockFetchCalls.length, 1);

    // Malformed ID returns 400
    const badId = await fetch(`${baseUrl}/api/content/not-a-valid-uuid!`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(badId.status, 400);
  });

  it('guards Admin API endpoints and applies live persisted role changes immediately', async () => {
    const admin = await loginAs('valid-admin-google-id-token-1234567890');
    const manager = await loginAs('valid-manager-google-id-token-1234567890');
    const employee = await loginAs('valid-employee-google-id-token-1234567890');

    // Non-admins blocked with 403
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: manager.cookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/roles`, { headers: { Cookie: employee.cookie } })).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/roles`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: employee.cookie },
          body: JSON.stringify({ email: 'employee@yzone.test', role: 'Admin' }),
        })
      ).status,
      403
    );

    // Admin overview includes both published & draft stats
    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.data.content.publishedCount, 4);
    assert.equal(overview.data.content.draftCount, 1);

    // Self-demotion / last-Admin protection returns 409
    const demoteSelf = await fetch(`${baseUrl}/api/admin/roles`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
      body: JSON.stringify({ email: 'admin@yzone.test', role: 'Employee' }),
    });
    assert.equal(demoteSelf.status, 409);

    // Admin promotes employee -> Manager; effect is immediate without re-login!
    const promoteRes = await fetch(`${baseUrl}/api/admin/roles`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
      body: JSON.stringify({ email: 'employee@yzone.test', role: 'Manager' }),
    });
    assert.equal(promoteRes.status, 200);

    const promotedMe = await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: employee.cookie } })
    ).json();
    assert.equal(promotedMe.user.role, ROLES.MANAGER);

    // Admin removes employee -> next request fails immediately with 403 ROLE_REVOKED
    const deleteRes = await fetch(
      `${baseUrl}/api/admin/roles/${encodeURIComponent('employee@yzone.test')}`,
      { method: 'DELETE', headers: { Cookie: admin.cookie } }
    );
    assert.equal(deleteRes.status, 200);

    const revokedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: employee.cookie },
    });
    assert.equal(revokedMe.status, 403);
  });

  it('maps Notion SDK errors into safe user-friendly AppErrors', () => {
    const svc = createNotionService(config, mockNotionClient);
    const { mapNotionError } = svc._internals;

    assert.equal(mapNotionError({ code: 'unauthorized', status: 401 }).code, 'NOTION_UNAUTHORIZED');
    assert.equal(mapNotionError({ code: 'object_not_found', status: 404 }).code, 'NOTION_NOT_FOUND');
    assert.equal(mapNotionError({ code: 'restricted_resource', status: 403 }).code, 'NOTION_FORBIDDEN');
    assert.equal(mapNotionError({ code: 'rate_limited', status: 429 }).statusCode, 429);
    assert.equal(mapNotionError({ code: 'ECONNREFUSED' }).statusCode, 503);
  });
});
