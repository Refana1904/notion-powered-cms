import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, User as UserIcon } from 'lucide-react';
import { formatDate } from '../utils/formatters';
import { RoleBadge } from './RoleBadge';

export function ContentCard({ item }) {
  const primaryRoles = Array.isArray(item.allowedRoles) ? item.allowedRoles : [];

  return (
    <article className="content-card">
      <div className="content-card-top">
        <span className="category-chip">{item.category || 'General'}</span>
        {primaryRoles.length > 0 && (
          <div className="card-roles-row" aria-label={`Visible to ${primaryRoles.join(', ')}`}>
            {primaryRoles.map((role) => (
              <RoleBadge key={role} role={role} size="sm" showIcon={false} />
            ))}
          </div>
        )}
      </div>

      <h3 className="content-card-title">
        <Link to={`/content/${item.id}`} className="content-card-title-link">
          {item.iconEmoji && (
            <span className="content-emoji" aria-hidden="true">
              {item.iconEmoji}
            </span>
          )}
          {item.title}
        </Link>
      </h3>

      <p className="content-card-description">
        {item.description || 'Open this document to read the full content from Notion.'}
      </p>

      <div className="content-card-meta">
        <div className="meta-pair-group">
          <span className="meta-item">
            <UserIcon size={13} aria-hidden="true" />
            <span>{item.author || 'Editorial Team'}</span>
          </span>
          <span className="meta-item">
            <Calendar size={13} aria-hidden="true" />
            <span>{formatDate(item.createdDate)}</span>
          </span>
        </div>

        <Link
          to={`/content/${item.id}`}
          className="card-action-link"
          id={`view-content-${item.id}`}
        >
          <span>View Details</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
