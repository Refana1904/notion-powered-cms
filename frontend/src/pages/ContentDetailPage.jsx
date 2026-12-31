import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, User as UserIcon } from 'lucide-react';
import { api } from '../services/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/formatters';
import { RoleBadge } from '../components/RoleBadge';
import { NotionBlockRenderer } from '../components/NotionBlockRenderer';
import { ErrorState } from '../components/StateViews';

export function ContentDetailPage() {
  const { id } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useDocumentTitle(article?.title || 'Document Details');

  const loadArticle = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.getContentById(id);
      setArticle(response.data);
    } catch (err) {
      setError({
        status: err.status,
        message: err.message || 'Unable to load this document.',
      });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadArticle();
  }, [loadArticle]);

  return (
    <div className="page-container animate-in">
      <div className="detail-nav-bar">
        <Link to="/content" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Library</span>
        </Link>
        <Link to="/dashboard" className="back-link-subtle">
          Dashboard
        </Link>
      </div>

      {loading ? (
        <article className="article-shell" aria-busy="true">
          <div className="skeleton" style={{ width: '110px', height: '24px' }} />
          <div className="skeleton" style={{ width: '75%', height: '38px', marginTop: '18px' }} />
          <div className="skeleton" style={{ width: '92%', height: '18px', marginTop: '14px' }} />
          <div className="skeleton" style={{ width: '55%', height: '18px', marginTop: '10px' }} />
          <hr className="article-divider" />
          <div className="skeleton" style={{ width: '100%', height: '16px', marginTop: '20px' }} />
          <div className="skeleton" style={{ width: '95%', height: '16px', marginTop: '12px' }} />
          <div className="skeleton" style={{ width: '88%', height: '16px', marginTop: '12px' }} />
          <div className="skeleton" style={{ width: '60%', height: '16px', marginTop: '12px' }} />
        </article>
      ) : error ? (
        <ErrorState
          forbidden={error.status === 403}
          title={
            error.status === 403
              ? 'Access denied'
              : error.status === 404
                ? 'Document not found'
                : 'Could not load document'
          }
          message={error.message}
          onRetry={error.status !== 403 && error.status !== 404 ? loadArticle : undefined}
          action={
            <Link to="/dashboard" className="btn btn-primary">
              Back to Dashboard
            </Link>
          }
        />
      ) : (
        <article className="article-shell">
          {article.coverUrl && (
            <div className="article-cover-wrap">
              <img src={article.coverUrl} alt="" className="article-cover-img" />
            </div>
          )}

          <header className="article-header">
            <div className="article-badges-row">
              <span className="category-chip">{article.category || 'General'}</span>
              {article.allowedRoles?.map((role) => (
                <RoleBadge key={role} role={role} size="sm" />
              ))}
            </div>

            <h1 className="article-title">
              {article.iconEmoji && (
                <span className="article-emoji" aria-hidden="true">
                  {article.iconEmoji}
                </span>
              )}
              {article.title}
            </h1>

            {article.description && (
              <p className="article-description">{article.description}</p>
            )}

            <div className="article-meta-row">
              <span className="meta-item">
                <UserIcon size={14} aria-hidden="true" />
                <span>{article.author || 'Editorial Team'}</span>
              </span>
              <span className="meta-item">
                <Calendar size={14} aria-hidden="true" />
                <span>Published {formatDate(article.createdDate)}</span>
              </span>
              {article.lastEditedTime && (
                <span className="meta-item">
                  <Clock size={14} aria-hidden="true" />
                  <span>Updated {formatDate(article.lastEditedTime)}</span>
                </span>
              )}
            </div>
          </header>

          <hr className="article-divider" />

          <section className="article-body" aria-label="Document content">
            <NotionBlockRenderer blocks={article.blocks} />
          </section>
        </article>
      )}
    </div>
  );
}
