import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';
import { RoleBadge } from './RoleBadge';
import { UserAvatar } from './UserAvatar';

export function AppShell() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const closeSidebar = () => setSidebarOpen(false);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/content', label: 'Content Library', icon: FileText },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin Console', icon: ShieldCheck }] : []),
  ];

  return (
    <div className="app-shell">
      {/* Mobile Header */}
      <header className="mobile-topbar">
        <button
          type="button"
          className="icon-btn"
          aria-label="Open navigation menu"
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen(true)}
        >
          <Menu size={20} />
        </button>
        <div className="mobile-brand">
          <BrandMark size={26} />
          <span className="brand-name-text">Notion CMS</span>
        </div>
        <UserAvatar name={user?.name} email={user?.email} picture={user?.picture} size="sm" />
      </header>

      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Navigation Sidebar */}
      <aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-header">
          <NavLink to="/dashboard" className="brand-lockup" onClick={closeSidebar}>
            <BrandMark size={32} />
            <div className="brand-copy">
              <span className="brand-name-text">Notion CMS</span>
              <span className="brand-subtext">YZone · GCT</span>
            </div>
          </NavLink>
          <button
            type="button"
            className="icon-btn sidebar-close-btn"
            aria-label="Close navigation menu"
            onClick={closeSidebar}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <p className="nav-section-label">Workspace</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? 'is-active' : ''}`
                }
              >
                <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-access-note">
            <span className="access-note-label">Access Scope</span>
            <span className="access-note-value">
              {user?.accessibleContentRoles?.join(' · ') || user?.role}
            </span>
          </div>

          <div className="sidebar-profile">
            <UserAvatar name={user?.name} email={user?.email} picture={user?.picture} size="md" />
            <div className="sidebar-profile-info">
              <span className="sidebar-profile-name" title={user?.name}>
                {user?.name}
              </span>
              <span className="sidebar-profile-email" title={user?.email}>
                {user?.email}
              </span>
            </div>
          </div>

          <div className="sidebar-footer-actions">
            <RoleBadge role={user?.role} size="sm" />
            <button
              type="button"
              id="logout-button"
              className="logout-btn"
              onClick={handleLogout}
              disabled={signingOut}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="app-main">
        <div className="app-main-inner">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
