import { AlertCircle, FolderOpen, RefreshCw, ShieldAlert } from 'lucide-react';
import { BrandMark } from './BrandMark';

export function FullPageLoader({ message = 'Verifying your session…' }) {
  return (
    <div className="fullpage-loader" role="status" aria-live="polite">
      <BrandMark size={38} />
      <div className="spinner spinner-lg" />
      <p className="fullpage-loader-text">{message}</p>
    </div>
  );
}

export function ContentGridSkeleton({ count = 6 }) {
  return (
    <div className="content-grid" aria-busy="true" aria-label="Loading content items">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="content-card skeleton-card">
          <div className="skeleton-row">
            <div className="skeleton" style={{ width: '90px', height: '22px' }} />
            <div className="skeleton" style={{ width: '64px', height: '20px' }} />
          </div>
          <div className="skeleton" style={{ width: '78%', height: '22px', marginTop: '14px' }} />
          <div className="skeleton" style={{ width: '100%', height: '14px', marginTop: '12px' }} />
          <div className="skeleton" style={{ width: '65%', height: '14px', marginTop: '8px' }} />
          <div className="skeleton-row" style={{ marginTop: '24px' }}>
            <div className="skeleton" style={{ width: '140px', height: '14px' }} />
            <div className="skeleton" style={{ width: '84px', height: '14px' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load content',
  message,
  onRetry,
  forbidden = false,
  action,
}) {
  const Icon = forbidden ? ShieldAlert : AlertCircle;

  return (
    <div className={`state-panel ${forbidden ? 'state-panel-forbidden' : 'state-panel-error'}`} role="alert">
      <div className="state-icon-wrap">
        <Icon size={24} strokeWidth={1.9} />
      </div>
      <h2 className="state-title">{title}</h2>
      <p className="state-message">{message}</p>
      <div className="state-actions">
        {onRetry && (
          <button type="button" className="btn btn-secondary" onClick={onRetry}>
            <RefreshCw size={15} />
            <span>Try Again</span>
          </button>
        )}
        {action}
      </div>
    </div>
  );
}

export function EmptyState({
  title = 'No content found',
  message = 'There are no published documents matching your current filters.',
  action,
}) {
  return (
    <div className="state-panel state-panel-empty">
      <div className="state-icon-wrap state-icon-muted">
        <FolderOpen size={24} strokeWidth={1.8} />
      </div>
      <h2 className="state-title">{title}</h2>
      <p className="state-message">{message}</p>
      {action && <div className="state-actions">{action}</div>}
    </div>
  );
}
