import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/formatters';
import { RoleBadge } from '../components/RoleBadge';
import { ErrorState } from '../components/StateViews';

export function AdminPage() {
  useDocumentTitle('Admin Console');
  const { user } = useAuth();

  const [overview, setOverview] = useState(null);
  const [roleData, setRoleData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Role management form state
  const [emailInput, setEmailInput] = useState('');
  const [selectedRole, setSelectedRole] = useState('Employee');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewRes, rolesRes] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminRoles(),
      ]);
      setOverview(overviewRes.data);
      setRoleData(rolesRes.data);
    } catch (err) {
      setError(err.message || 'Unable to load administrative data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAssignRole = async (event) => {
    event.preventDefault();
    setFeedback(null);
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail) {
      setFeedback({ type: 'error', message: 'Please enter a valid Google email address.' });
      return;
    }

    setSaving(true);
    try {
      const res = await api.upsertAdminRole(trimmedEmail, selectedRole);
      setEmailInput('');
      setFeedback({ type: 'success', message: res.message });
      await loadAdminData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not update role assignment.' });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRoleChange = async (email, newRole) => {
    setFeedback(null);
    try {
      const res = await api.upsertAdminRole(email, newRole);
      setFeedback({ type: 'success', message: res.message });
      await loadAdminData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not change role.' });
    }
  };

  const handleRemoveUser = async (email) => {
    setFeedback(null);
    try {
      const res = await api.deleteAdminRole(email);
      setFeedback({ type: 'success', message: res.message });
      await loadAdminData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not remove role assignment.' });
    }
  };

  const content = overview?.content;
  const usersSummary = overview?.users;

  return (
    <div className="page-container animate-in">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Administration</p>
          <h1 className="page-title">Admin Console</h1>
          <p className="page-subtitle">
            Monitor Notion database content and manage live server-side role assignments.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadAdminData}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'spin-icon' : ''} />
          <span>Refresh</span>
        </button>
      </header>

      {error ? (
        <ErrorState
          title="Could not load Admin Console"
          message={error}
          onRetry={loadAdminData}
        />
      ) : (
        <>
          {/* KPI Row */}
          <section className="metrics-grid metrics-grid-4" aria-label="Admin metrics">
            <div className="metric-card">
              <div className="metric-icon-box">
                <Database size={18} />
              </div>
              <div>
                <p className="metric-label">Total Notion Pages</p>
                <p className="metric-value">{loading ? '—' : content?.totalItems ?? 0}</p>
                <p className="metric-hint">Published + Draft</p>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon-box metric-icon-green">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <p className="metric-label">Published</p>
                <p className="metric-value">{loading ? '—' : content?.publishedCount ?? 0}</p>
                <p className="metric-hint">Live to authorized roles</p>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon-box metric-icon-amber">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="metric-label">Drafts</p>
                <p className="metric-value">{loading ? '—' : content?.draftCount ?? 0}</p>
                <p className="metric-hint">Hidden from standard API</p>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon-box">
                <Users size={18} />
              </div>
              <div>
                <p className="metric-label">Assigned Users</p>
                <p className="metric-value">{loading ? '—' : usersSummary?.total ?? 0}</p>
                <p className="metric-hint">
                  Policy: {usersSummary?.defaultRolePolicy === 'employee' ? 'Default Employee' : 'Deny unassigned'}
                </p>
              </div>
            </div>
          </section>

          {/* Two-column Role Management & Permission Matrix */}
          <section className="admin-grid">
            <div className="panel-card">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title">User Role Management</h2>
                  <p className="panel-subtitle">
                    Changes persist server-side and take effect immediately on the next API request.
                  </p>
                </div>
                <span className="source-pill">
                  Source: {roleData?.source === 'file' ? 'Live config file' : 'Env seed'}
                </span>
              </div>

              {feedback && (
                <div
                  className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-danger'}`}
                  role={feedback.type === 'success' ? 'status' : 'alert'}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 size={16} className="alert-icon" />
                  ) : (
                    <AlertCircle size={16} className="alert-icon" />
                  )}
                  <p className="alert-text">{feedback.message}</p>
                </div>
              )}

              <form className="role-form" onSubmit={handleAssignRole}>
                <div className="role-form-email">
                  <label htmlFor="admin-role-email" className="field-label">
                    Google email address
                  </label>
                  <input
                    id="admin-role-email"
                    type="email"
                    className="text-input"
                    placeholder="teammate@company.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    required
                  />
                </div>
                <div className="role-form-role">
                  <label htmlFor="admin-role-select" className="field-label">
                    Role
                  </label>
                  <select
                    id="admin-role-select"
                    className="select-input full-width-select"
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                  >
                    <option value="Employee">Employee</option>
                    <option value="Manager">Manager</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
                <button
                  type="submit"
                  id="assign-role-button"
                  className="btn btn-primary role-form-submit"
                  disabled={saving}
                >
                  <Plus size={15} />
                  <span>{saving ? 'Saving…' : 'Assign'}</span>
                </button>
              </form>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Role</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={3} className="table-empty-cell">
                          Loading role assignments…
                        </td>
                      </tr>
                    ) : roleData?.users?.length > 0 ? (
                      roleData.users.map((entry) => {
                        const isSelf = entry.email === user?.email;
                        return (
                          <tr key={entry.email}>
                            <td>
                              <span className="table-email">{entry.email}</span>
                              {isSelf && <span className="self-tag">You</span>}
                            </td>
                            <td>
                              <select
                                aria-label={`Change role for ${entry.email}`}
                                className="inline-role-select"
                                value={entry.role}
                                onChange={(e) =>
                                  handleQuickRoleChange(entry.email, e.target.value)
                                }
                              >
                                <option value="Admin">Admin</option>
                                <option value="Manager">Manager</option>
                                <option value="Employee">Employee</option>
                              </select>
                            </td>
                            <td className="text-right">
                              <button
                                type="button"
                                className="icon-btn icon-btn-danger"
                                aria-label={`Remove ${entry.email}`}
                                onClick={() => handleRemoveUser(entry.email)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={3} className="table-empty-cell">
                          No explicit email role assignments configured yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel-card">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title">Role Access Matrix</h2>
                  <p className="panel-subtitle">
                    Backend RBAC rules enforced on every content and admin endpoint.
                  </p>
                </div>
              </div>

              <div className="matrix-list">
                {(roleData?.roles || []).map((roleInfo) => (
                  <div key={roleInfo.name} className="matrix-row">
                    <div className="matrix-row-top">
                      <RoleBadge role={roleInfo.name} />
                      <span className="matrix-count">
                        {roleData?.counts?.[roleInfo.name] ?? 0} assigned
                      </span>
                    </div>
                    <p className="matrix-desc">{roleInfo.summary}</p>
                    <p className="matrix-scopes">
                      Content tags: <strong>{roleInfo.canAccessContentFor.join(', ')}</strong>
                    </p>
                  </div>
                ))}
              </div>

              {content?.categories?.length > 0 && (
                <div className="admin-categories-box">
                  <h3 className="mini-heading">Category Distribution</h3>
                  <div className="mini-bar-list">
                    {content.categories.map((cat) => {
                      const pct = Math.max(
                        8,
                        Math.round((cat.count / Math.max(1, content.totalItems)) * 100)
                      );
                      return (
                        <div key={cat.name} className="mini-bar-item">
                          <div className="mini-bar-label">
                            <span>{cat.name}</span>
                            <span>{cat.count}</span>
                          </div>
                          <div className="mini-bar-track">
                            <div className="mini-bar-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Content Inventory Table */}
          <section className="panel-card admin-inventory-section">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Notion Content Inventory</h2>
                <p className="panel-subtitle">
                  Live snapshot of all pages inside the Notion CMS Content database.
                </p>
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Allowed Roles</th>
                    <th>Created</th>
                    <th className="text-right">Open</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="table-empty-cell">
                        Fetching live inventory from Notion…
                      </td>
                    </tr>
                  ) : content?.items?.length > 0 ? (
                    content.items.map((item) => {
                      const isPublished = item.status.toLowerCase() === 'published';
                      return (
                        <tr key={item.id}>
                          <td>
                            <span className="table-doc-title">{item.title}</span>
                          </td>
                          <td>
                            <span className="category-chip category-chip-sm">
                              {item.category}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`status-pill ${isPublished ? 'status-pill-pub' : 'status-pill-draft'}`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td>
                            <div className="card-roles-row">
                              {item.allowedRoles?.length > 0 ? (
                                item.allowedRoles.map((r) => (
                                  <RoleBadge key={r} role={r} size="sm" showIcon={false} />
                                ))
                              ) : (
                                <span className="untagged-warning">Admin only (untagged)</span>
                              )}
                            </div>
                          </td>
                          <td className="muted-cell">{formatDate(item.createdDate)}</td>
                          <td className="text-right">
                            {isPublished ? (
                              <Link
                                to={`/content/${item.id}`}
                                className="icon-btn"
                                aria-label={`View ${item.title}`}
                              >
                                <ExternalLink size={15} />
                              </Link>
                            ) : (
                              <span className="muted-cell">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="table-empty-cell">
                        No pages found in the configured Notion database.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
