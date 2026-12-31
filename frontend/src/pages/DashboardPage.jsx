import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  FolderKanban,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getGreeting } from '../utils/formatters';
import { ContentCard } from '../components/ContentCard';
import { RoleBadge } from '../components/RoleBadge';
import { UserAvatar } from '../components/UserAvatar';
import { ContentGridSkeleton, EmptyState, ErrorState } from '../components/StateViews';

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const { user, isAdmin } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.getContentList({ sort: 'newest' });
      setData(response.data);
    } catch (err) {
      setError(err.message || 'Unable to load your workspace dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <div className="page-container animate-in">
      {/* Welcome Banner */}
      <header className="dashboard-header">
        <div className="dashboard-welcome">
          <UserAvatar name={user?.name} email={user?.email} picture={user?.picture} size="lg" />
          <div>
            <p className="page-eyebrow">{getGreeting()}</p>
            <h1 className="page-title">{user?.name || firstName}</h1>
            <div className="welcome-meta-row">
              <span className="welcome-email">{user?.email}</span>
              <RoleBadge role={user?.role} size="sm" />
            </div>
          </div>
        </div>

        <div className="dashboard-header-actions">
          {isAdmin && (
            <Link to="/admin" className="btn btn-secondary">
              <ShieldCheck size={16} />
              <span>Admin Console</span>
            </Link>
          )}
          <Link to="/content" className="btn btn-primary">
            <span>Browse Library</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      {/* Metrics Row */}
      <section className="metrics-grid" aria-label="Workspace summary">
        <div className="metric-card">
          <div className="metric-icon-box">
            <BookOpen size={18} aria-hidden="true" />
          </div>
          <div>
            <p className="metric-label">Accessible Content</p>
            <p className="metric-value">
              {loading ? '—' : error ? '!' : data?.totalAccessible ?? 0}
            </p>
            <p className="metric-hint">Published Notion pages</p>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box">
            <FolderKanban size={18} aria-hidden="true" />
          </div>
          <div>
            <p className="metric-label">Categories</p>
            <p className="metric-value">
              {loading ? '—' : error ? '!' : data?.categories?.length ?? 0}
            </p>
            <p className="metric-hint">Active knowledge topics</p>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box metric-icon-amber">
            <Layers size={18} aria-hidden="true" />
          </div>
          <div>
            <p className="metric-label">Authorized Tiers</p>
            <p className="metric-value metric-value-compact">
              {user?.accessibleContentRoles?.join(', ') || user?.role}
            </p>
            <p className="metric-hint">Enforced by backend API</p>
          </div>
        </div>
      </section>

      {error ? (
        <ErrorState
          title="Could not fetch Notion content"
          message={error}
          onRetry={loadDashboard}
        />
      ) : (
        <>
          {/* Category Overview */}
          <section className="dashboard-section" aria-labelledby="categories-heading">
            <div className="section-heading-row">
              <h2 id="categories-heading" className="section-title">
                Content Categories
              </h2>
              <Link to="/content" className="section-link">
                View all items
              </Link>
            </div>

            {loading ? (
              <div className="category-strip">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="skeleton" style={{ height: '58px' }} />
                ))}
              </div>
            ) : data?.categories?.length > 0 ? (
              <div className="category-strip">
                {data.categories.map((cat) => (
                  <Link
                    key={cat.name}
                    to={`/content?category=${encodeURIComponent(cat.name)}`}
                    className="category-tile"
                  >
                    <span className="category-tile-name">{cat.name}</span>
                    <span className="category-tile-count">{cat.count}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="muted-inline">
                No categories available yet. Publish pages in your Notion CMS Content database to
                populate this overview.
              </p>
            )}
          </section>

          {/* Recent Content */}
          <section className="dashboard-section" aria-labelledby="recent-heading">
            <div className="section-heading-row">
              <h2 id="recent-heading" className="section-title">
                Recently Published
              </h2>
              <Link to="/content" className="section-link">
                Open full library
              </Link>
            </div>

            {loading ? (
              <ContentGridSkeleton count={4} />
            ) : data?.recent?.length > 0 ? (
              <div className="content-grid">
                {data.recent.map((item) => (
                  <ContentCard key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No published content available for your role"
                message="Your Notion database currently has no published entries authorized for your role. Contact an administrator or add published pages in Notion."
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
