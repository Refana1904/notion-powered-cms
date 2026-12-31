const { Client } = require('@notionhq/client');
const { AppError } = require('../utils/errors');
const { isPlaceholder } = require('../config/env');
const { normalizeRole, canAccessContent } = require('../utils/roles');
const { normalizeNotionId, sanitizeSafeUrl, sanitizeSort } = require('../utils/validators');

const MAX_BLOCK_DEPTH = 2;

function extractRichTextPlain(richTextArray) {
  if (!Array.isArray(richTextArray)) return '';
  return richTextArray.map((item) => item?.plain_text || '').join('').trim();
}

function serializeRichText(richTextArray) {
  if (!Array.isArray(richTextArray)) return [];
  return richTextArray.map((segment) => {
    const href = sanitizeSafeUrl(segment?.href || segment?.text?.link?.url || null);
    return {
      text: segment?.plain_text || '',
      href,
      annotations: {
        bold: Boolean(segment?.annotations?.bold),
        italic: Boolean(segment?.annotations?.italic),
        strikethrough: Boolean(segment?.annotations?.strikethrough),
        underline: Boolean(segment?.annotations?.underline),
        code: Boolean(segment?.annotations?.code),
        color: segment?.annotations?.color || 'default',
      },
    };
  });
}

function getPropertyIgnoreCase(properties, targetNames) {
  if (!properties || typeof properties !== 'object') return null;
  for (const name of targetNames) {
    if (properties[name]) return properties[name];
  }
  const lowerMap = new Map(
    Object.keys(properties).map((key) => [key.toLowerCase().trim(), properties[key]])
  );
  for (const name of targetNames) {
    const match = lowerMap.get(name.toLowerCase().trim());
    if (match) return match;
  }
  return null;
}

function extractPageMetadata(page) {
  const props = page?.properties || {};

  // Locate Title property by name first, then fall back to whichever property has type === 'title'.
  let titleProp = getPropertyIgnoreCase(props, ['Title', 'Name']);
  if (!titleProp || titleProp.type !== 'title') {
    titleProp = Object.values(props).find((prop) => prop?.type === 'title') || null;
  }
  const title = extractRichTextPlain(titleProp?.title) || 'Untitled Document';

  const descriptionProp = getPropertyIgnoreCase(props, ['Description', 'Summary', 'Excerpt']);
  const description =
    descriptionProp?.type === 'rich_text'
      ? extractRichTextPlain(descriptionProp.rich_text)
      : '';

  const categoryProp = getPropertyIgnoreCase(props, ['Category', 'Topic', 'Section']);
  const category =
    categoryProp?.type === 'select'
      ? categoryProp.select?.name || 'General'
      : categoryProp?.type === 'multi_select'
        ? categoryProp.multi_select?.[0]?.name || 'General'
        : 'General';

  const allowedRolesProp = getPropertyIgnoreCase(props, ['Allowed Roles', 'Roles', 'Access Roles']);
  let allowedRoles = [];
  if (allowedRolesProp?.type === 'multi_select') {
    allowedRoles = allowedRolesProp.multi_select
      .map((option) => normalizeRole(option?.name))
      .filter(Boolean);
  } else if (allowedRolesProp?.type === 'select' && allowedRolesProp.select?.name) {
    const single = normalizeRole(allowedRolesProp.select.name);
    if (single) allowedRoles = [single];
  }

  const statusProp = getPropertyIgnoreCase(props, ['Status', 'State']);
  const status =
    statusProp?.type === 'select'
      ? statusProp.select?.name || 'Draft'
      : statusProp?.type === 'status'
        ? statusProp.status?.name || 'Draft'
        : 'Draft';

  const createdDateProp = getPropertyIgnoreCase(props, ['Created Date', 'Published Date', 'Date']);
  const createdDate =
    createdDateProp?.type === 'date' && createdDateProp.date?.start
      ? createdDateProp.date.start
      : page?.created_time || null;

  const authorProp = getPropertyIgnoreCase(props, ['Author', 'Owner', 'Created By']);
  let author = '';
  if (authorProp?.type === 'rich_text') {
    author = extractRichTextPlain(authorProp.rich_text);
  } else if (authorProp?.type === 'people' && Array.isArray(authorProp.people)) {
    author = authorProp.people
      .map((person) => person?.name || '')
      .filter(Boolean)
      .join(', ');
  } else if (authorProp?.type === 'select') {
    author = authorProp.select?.name || '';
  }

  const coverUrl =
    page?.cover?.type === 'external'
      ? sanitizeSafeUrl(page.cover.external?.url)
      : page?.cover?.type === 'file'
        ? sanitizeSafeUrl(page.cover.file?.url)
        : null;

  return {
    id: page.id,
    title,
    description,
    category,
    allowedRoles: [...new Set(allowedRoles)],
    status,
    createdDate,
    lastEditedTime: page.last_edited_time || null,
    author: author || 'Editorial Team',
    coverUrl,
    iconEmoji: page?.icon?.type === 'emoji' ? page.icon.emoji : null,
  };
}

function mapNotionError(error) {
  if (error instanceof AppError) return error;

  const code = error?.code || '';
  const status = Number(error?.status || 0);
  const message = String(error?.message || '').toLowerCase();

  if (code === 'unauthorized' || status === 401) {
    return new AppError(
      'Unable to authenticate with Notion. Please verify NOTION_API_KEY in the backend configuration.',
      502,
      'NOTION_UNAUTHORIZED'
    );
  }

  if (code === 'object_not_found' || status === 404) {
    return new AppError(
      'The requested Notion database or page could not be found. Make sure the database ID is valid and shared with your Notion integration.',
      404,
      'NOTION_NOT_FOUND'
    );
  }

  if (code === 'restricted_resource' || status === 403) {
    return new AppError(
      'The Notion integration does not have permission to access this resource. Share the database with your integration in Notion.',
      502,
      'NOTION_FORBIDDEN'
    );
  }

  if (code === 'rate_limited' || status === 429) {
    return new AppError(
      'Notion API rate limit reached. Please wait a moment and try again.',
      429,
      'NOTION_RATE_LIMITED'
    );
  }

  if (code === 'validation_error' || status === 400) {
    return new AppError(
      'Notion rejected the query request. Check that your database properties match the expected schema.',
      502,
      'NOTION_VALIDATION_ERROR'
    );
  }

  if (
    code === 'ENOTFOUND' ||
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT' ||
    code === 'notionhq_client_request_timeout' ||
    message.includes('fetch failed') ||
    message.includes('network')
  ) {
    return new AppError(
      'Notion API is currently unavailable. Please check network connectivity and try again shortly.',
      503,
      'NOTION_UNAVAILABLE'
    );
  }

  return new AppError(
    'Failed to retrieve content from Notion. Please try again later.',
    502,
    'NOTION_ERROR'
  );
}

function createNotionService(config, customClient = null) {
  const normalizedDatabaseId = normalizeNotionId(config.notionDatabaseId);
  const client =
    customClient ||
    (config.notionApiKey && !isPlaceholder(config.notionApiKey)
      ? new Client({ auth: config.notionApiKey, timeoutMs: 15000 })
      : null);

  function ensureConfigured() {
    if (customClient && normalizedDatabaseId) return;
    if (
      !client ||
      !normalizedDatabaseId ||
      isPlaceholder(config.notionApiKey) ||
      isPlaceholder(config.notionDatabaseId)
    ) {
      throw new AppError(
        'Notion integration is not configured yet. Please set NOTION_API_KEY and NOTION_DATABASE_ID in backend/.env.',
        503,
        'NOTION_NOT_CONFIGURED'
      );
    }
  }

  async function fetchAllDatabasePages({ includeDrafts = false } = {}) {
    ensureConfigured();

    const pages = [];
    let cursor;
    let guard = 0;

    try {
      do {
        guard += 1;
        const queryParams = {
          database_id: normalizedDatabaseId,
          page_size: 100,
        };
        if (cursor) {
          queryParams.start_cursor = cursor;
        }
        if (!includeDrafts) {
          queryParams.filter = {
            property: 'Status',
            select: {
              equals: 'Published',
            },
          };
        }

        const response = await client.databases.query(queryParams);
        if (Array.isArray(response?.results)) {
          for (const page of response.results) {
            if (page?.object === 'page' && !page.archived && !page.in_trash) {
              pages.push(page);
            }
          }
        }
        cursor = response?.has_more ? response.next_cursor : null;
      } while (cursor && guard < 20);
    } catch (error) {
      throw mapNotionError(error);
    }

    return pages.map(extractPageMetadata);
  }

  function filterAndSortItems(items, { search = '', category = '', sort = 'newest' } = {}) {
    let filtered = items.slice();

    const trimmedCategory = String(category || '').trim();
    if (trimmedCategory && trimmedCategory.toLowerCase() !== 'all') {
      filtered = filtered.filter(
        (item) => item.category.toLowerCase() === trimmedCategory.toLowerCase()
      );
    }

    const trimmedSearch = String(search || '').trim().toLowerCase();
    if (trimmedSearch) {
      filtered = filtered.filter((item) => {
        const haystack = [item.title, item.description, item.category, item.author]
          .join(' ')
          .toLowerCase();
        return haystack.includes(trimmedSearch);
      });
    }

    const sortMode = sanitizeSort(sort);
    filtered.sort((a, b) => {
      if (sortMode === 'title-asc') {
        return a.title.localeCompare(b.title);
      }
      if (sortMode === 'title-desc') {
        return b.title.localeCompare(a.title);
      }
      const dateA = a.createdDate ? new Date(a.createdDate).getTime() : 0;
      const dateB = b.createdDate ? new Date(b.createdDate).getTime() : 0;
      return sortMode === 'oldest' ? dateA - dateB : dateB - dateA;
    });

    return filtered;
  }

  function buildCategorySummary(items) {
    const counts = new Map();
    for (const item of items) {
      const cat = item.category || 'General';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  async function transformBlock(block, depth = 0) {
    const type = block?.type;
    if (!type || !block[type]) {
      return null;
    }

    const data = block[type];
    const base = {
      id: block.id,
      type,
      children: [],
    };

    if (block.has_children && depth < MAX_BLOCK_DEPTH && type !== 'child_page' && type !== 'child_database') {
      base.children = await fetchBlockTree(block.id, depth + 1);
    }

    switch (type) {
      case 'paragraph':
        return { ...base, richText: serializeRichText(data.rich_text) };
      case 'heading_1':
      case 'heading_2':
      case 'heading_3':
        return {
          ...base,
          richText: serializeRichText(data.rich_text),
          isToggleable: Boolean(data.is_toggleable),
        };
      case 'bulleted_list_item':
      case 'numbered_list_item':
      case 'quote':
      case 'toggle':
        return { ...base, richText: serializeRichText(data.rich_text) };
      case 'to_do':
        return {
          ...base,
          richText: serializeRichText(data.rich_text),
          checked: Boolean(data.checked),
        };
      case 'callout':
        return {
          ...base,
          richText: serializeRichText(data.rich_text),
          iconEmoji: data.icon?.type === 'emoji' ? data.icon.emoji : null,
          color: data.color || 'default',
        };
      case 'code':
        return {
          ...base,
          language: data.language || 'plain text',
          code: extractRichTextPlain(data.rich_text),
          caption: serializeRichText(data.caption),
        };
      case 'divider':
        return base;
      case 'image': {
        const url =
          data.type === 'external'
            ? sanitizeSafeUrl(data.external?.url)
            : sanitizeSafeUrl(data.file?.url);
        return {
          ...base,
          url,
          caption: serializeRichText(data.caption),
        };
      }
      case 'bookmark':
        return {
          ...base,
          url: sanitizeSafeUrl(data.url),
          caption: serializeRichText(data.caption),
        };
      case 'table':
        return {
          ...base,
          tableWidth: Number(data.table_width || 0),
          hasColumnHeader: Boolean(data.has_column_header),
          hasRowHeader: Boolean(data.has_row_header),
        };
      case 'table_row':
        return {
          ...base,
          cells: Array.isArray(data.cells) ? data.cells.map(serializeRichText) : [],
        };
      default:
        return {
          ...base,
          type: 'unsupported',
          originalType: type,
        };
    }
  }

  async function fetchBlockTree(blockId, depth = 0) {
    const blocks = [];
    let cursor;
    let guard = 0;

    try {
      do {
        guard += 1;
        const params = { block_id: blockId, page_size: 100 };
        if (cursor) params.start_cursor = cursor;

        const response = await client.blocks.children.list(params);
        const results = Array.isArray(response?.results) ? response.results : [];

        for (const rawBlock of results) {
          const transformed = await transformBlock(rawBlock, depth);
          if (transformed) blocks.push(transformed);
        }

        cursor = response?.has_more ? response.next_cursor : null;
      } while (cursor && guard < 15);
    } catch (error) {
      throw mapNotionError(error);
    }

    return blocks;
  }

  /**
   * Lists all Published pages authorized for `userRole`, plus unfiltered accessible
   * category counts and total published count for dashboard summaries.
   */
  async function getAuthorizedContent(userRole, query = {}) {
    const publishedPages = await fetchAllDatabasePages({ includeDrafts: false });
    const roleAuthorized = publishedPages.filter((page) =>
      canAccessContent(userRole, page.allowedRoles)
    );

    const categories = buildCategorySummary(roleAuthorized);
    const items = filterAndSortItems(roleAuthorized, query);

    return {
      items,
      totalAccessible: roleAuthorized.length,
      filteredCount: items.length,
      categories,
      recent: roleAuthorized
        .slice()
        .sort((a, b) => {
          const dateA = a.createdDate ? new Date(a.createdDate).getTime() : 0;
          const dateB = b.createdDate ? new Date(b.createdDate).getTime() : 0;
          return dateB - dateA;
        })
        .slice(0, 4),
    };
  }

  /**
   * Fetches a single Notion page ONLY after verifying:
   * 1. Valid Notion UUID format
   * 2. Page belongs to the configured database
   * 3. Page is Published
   * 4. Authenticated user's role is authorized to read it (else HTTP 403!)
   *
   * Content blocks are NOT fetched from Notion until authorization succeeds.
   */
  async function getAuthorizedContentById(rawPageId, userRole) {
    ensureConfigured();

    const pageId = normalizeNotionId(rawPageId);
    if (!pageId) {
      throw new AppError('Invalid content ID format.', 400, 'INVALID_CONTENT_ID');
    }

    let page;
    try {
      page = await client.pages.retrieve({ page_id: pageId });
    } catch (error) {
      throw mapNotionError(error);
    }

    if (!page || page.object !== 'page' || page.archived || page.in_trash) {
      throw new AppError('The requested content item does not exist.', 404, 'CONTENT_NOT_FOUND');
    }

    // Verify the page belongs strictly to the configured Notion CMS database.
    const parentDbId =
      page.parent?.type === 'database_id'
        ? normalizeNotionId(page.parent.database_id)
        : null;
    if (parentDbId !== normalizedDatabaseId) {
      throw new AppError(
        'Access denied. This page is outside the Notion CMS database.',
        403,
        'CONTENT_OUT_OF_SCOPE'
      );
    }

    const metadata = extractPageMetadata(page);

    if (metadata.status.toLowerCase() !== 'published') {
      throw new AppError(
        'This content item is not published and cannot be viewed.',
        403,
        'CONTENT_NOT_PUBLISHED'
      );
    }

    if (!canAccessContent(userRole, metadata.allowedRoles)) {
      throw new AppError(
        'You do not have permission to view this content.',
        403,
        'ACCESS_DENIED'
      );
    }

    const blocks = await fetchBlockTree(pageId, 0);

    return {
      ...metadata,
      blocks,
    };
  }

  /**
   * Admin-only overview metrics across both Published and Draft items.
   */
  async function getAdminContentOverview() {
    const allPages = await fetchAllDatabasePages({ includeDrafts: true });
    const published = allPages.filter((p) => p.status.toLowerCase() === 'published');
    const drafts = allPages.filter((p) => p.status.toLowerCase() !== 'published');

    const roleBreakdown = {
      Admin: 0,
      Manager: 0,
      Employee: 0,
      UnrestrictedMissing: 0,
    };

    for (const item of published) {
      if (item.allowedRoles.length === 0) {
        roleBreakdown.UnrestrictedMissing += 1;
      } else {
        for (const r of item.allowedRoles) {
          if (roleBreakdown[r] !== undefined) roleBreakdown[r] += 1;
        }
      }
    }

    return {
      totalItems: allPages.length,
      publishedCount: published.length,
      draftCount: drafts.length,
      categories: buildCategorySummary(allPages),
      publishedCategories: buildCategorySummary(published),
      roleBreakdown,
      items: allPages.sort((a, b) => {
        const dateA = a.createdDate ? new Date(a.createdDate).getTime() : 0;
        const dateB = b.createdDate ? new Date(b.createdDate).getTime() : 0;
        return dateB - dateA;
      }),
    };
  }

  return {
    getAuthorizedContent,
    getAuthorizedContentById,
    getAdminContentOverview,
    // Exposed for unit testing pure transformation helpers.
    _internals: {
      extractPageMetadata,
      mapNotionError,
      serializeRichText,
      filterAndSortItems,
      buildCategorySummary,
    },
  };
}

module.exports = { createNotionService };
