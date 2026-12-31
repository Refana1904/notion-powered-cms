const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? '/api' : 'http://localhost:5000/api')
).replace(/\/+$/, '');

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export class ApiError extends Error {
  constructor(message, status = 0, code = 'UNKNOWN_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const { skipAuthEvent = false, headers = {}, ...rest } = options;

  let response;
  try {
    response = await fetch(url, {
      ...rest,
      credentials: 'include', // Always send/receive HttpOnly session cookie securely
      headers: {
        ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    });
  } catch {
    throw new ApiError(
      'Unable to reach the Notion CMS server. Please confirm the backend is running and try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const code = data?.error?.code || 'REQUEST_FAILED';
    const message =
      data?.error?.message ||
      (response.status === 403
        ? 'You do not have permission to access this resource.'
        : response.status === 401
          ? 'Your session has expired. Please sign in again.'
          : 'Something went wrong while communicating with the server.');

    if (response.status === 401 && !skipAuthEvent && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler(code, message);
    }

    throw new ApiError(message, response.status, code);
  }

  return data;
}

export const api = {
  getHealth: () => request('/health', { skipAuthEvent: true }),

  // Authentication
  loginWithGoogle: (credential) =>
    request('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
      skipAuthEvent: true,
    }),
  getCurrentUser: () => request('/auth/me', { skipAuthEvent: true }),
  logout: () =>
    request('/auth/logout', {
      method: 'POST',
      skipAuthEvent: true,
    }),

  // Content (RBAC enforced on backend)
  getContentList: ({ search = '', category = '', sort = 'newest' } = {}) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category && category !== 'All') params.set('category', category);
    if (sort) params.set('sort', sort);
    const qs = params.toString();
    return request(`/content${qs ? `?${qs}` : ''}`);
  },
  getContentById: (id) => request(`/content/${encodeURIComponent(id)}`),

  // Admin endpoints (strictly Admin-only on backend)
  getAdminOverview: () => request('/admin/overview'),
  getAdminUsers: () => request('/admin/users'),
  getAdminRoles: () => request('/admin/roles'),
  upsertAdminRole: (email, role) =>
    request('/admin/roles', {
      method: 'PUT',
      body: JSON.stringify({ email, role }),
    }),
  deleteAdminRole: (email) =>
    request(`/admin/roles/${encodeURIComponent(email)}`, {
      method: 'DELETE',
    }),
};
