import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Filter, Search, X } from 'lucide-react';
import { api } from '../services/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ContentCard } from '../components/ContentCard';
import { ContentGridSkeleton, EmptyState, ErrorState } from '../components/StateViews';

export function ContentListPage() {
  useDocumentTitle('Content Library');
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = searchParams.get('category') || 'All';
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Debounce live search input cleanly.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Keep URL query params in sync for bookmarkable filters.
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch.trim()) next.set('search', debouncedSearch.trim());
    if (category && category !== 'All') next.set('category', category);
    if (sort && sort !== 'newest') next.set('sort', sort);
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, category, sort, setSearchParams]);

  const fetchContent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.getContentList({
        search: debouncedSearch,
        category,
        sort,
      });
      setPayload(response.data);
    } catch (err) {
      setError(err.message || 'Failed to retrieve content from Notion.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category, sort]);

  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  const categories = payload?.categories || [];
  const items = payload?.items || [];
  const hasFilters = Boolean(searchInput.trim() || category !== 'All' || sort !== 'newest');

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setCategory('All');
    setSort('newest');
  };

  return (
    <div className="page-container animate-in">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Notion Knowledge Base</p>
          <h1 className="page-title">Content Library</h1>
          <p className="page-subtitle">
            Showing published documents authorized for your account role.
          </p>
        </div>
        {!loading && !error && (
          <div className="result-count-pill">
            {items.length} {items.length === 1 ? 'document' : 'documents'}
          </div>
        )}
      </header>

      {/* Search / Category / Sort Toolbar */}
      <section className="toolbar" aria-label="Filter and sort content">
        <div className="search-field">
          <Search size={16} className="search-icon" aria-hidden="true" />
          <label htmlFor="content-search-input" className="sr-only">
            Search content
          </label>
          <input
            id="content-search-input"
            type="search"
            className="text-input search-input"
            placeholder="Search by title, description, category, or author…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput && (
            <button
              type="button"
              className="clear-input-btn"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="toolbar-selects">
          <div className="select-wrap">
            <Filter size={14} className="select-icon" aria-hidden="true" />
            <label htmlFor="category-filter-select" className="sr-only">
              Filter by category
            </label>
            <select
              id="category-filter-select"
              className="select-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="All">All categories</option>
              {categories.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name} ({cat.count})
                </option>
              ))}
            </select>
          </div>

          <div className="select-wrap">
            <ArrowUpDown size={14} className="select-icon" aria-hidden="true" />
            <label htmlFor="sort-select" className="sr-only">
              Sort content
            </label>
            <select
              id="sort-select"
              className="select-input"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title-asc">Title (A–Z)</option>
              <option value="title-desc">Title (Z–A)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Quick Category Chips */}
      {categories.length > 0 && (
        <div className="chip-bar" role="group" aria-label="Category shortcuts">
          <button
            type="button"
            className={`filter-chip ${category === 'All' ? 'is-active' : ''}`}
            onClick={() => setCategory('All')}
          >
            All ({payload?.totalAccessible ?? 0})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              className={`filter-chip ${category === cat.name ? 'is-active' : ''}`}
              onClick={() => setCategory(cat.name)}
            >
              {cat.name} ({cat.count})
            </button>
          ))}
        </div>
      )}

      {/* Results Area */}
      {loading ? (
        <ContentGridSkeleton count={6} />
      ) : error ? (
        <ErrorState
          title="Unable to fetch content library"
          message={error}
          onRetry={fetchContent}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No matching documents' : 'No published content yet'}
          message={
            hasFilters
              ? 'Try adjusting your search keywords or clearing your active category filter.'
              : 'Your Notion database does not contain any published items accessible to your role yet.'
          }
          action={
            hasFilters && (
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            )
          }
        />
      ) : (
        <div className="content-grid">
          {items.map((item) => (
            <ContentCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
