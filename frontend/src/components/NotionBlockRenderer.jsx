import { useState } from 'react';
import { Check, ChevronRight, Copy, ExternalLink } from 'lucide-react';

/**
 * Safely renders Notion rich text segments as React elements (never dangerouslySetInnerHTML).
 */
function RichText({ segments }) {
  if (!Array.isArray(segments) || segments.length === 0) return null;

  return segments.map((seg, index) => {
    const ann = seg.annotations || {};
    let node = seg.text;

    if (ann.code) {
      node = <code className="notion-inline-code">{node}</code>;
    }
    if (ann.bold) {
      node = <strong>{node}</strong>;
    }
    if (ann.italic) {
      node = <em>{node}</em>;
    }
    if (ann.underline) {
      node = <u>{node}</u>;
    }
    if (ann.strikethrough) {
      node = <s>{node}</s>;
    }
    if (seg.href) {
      node = (
        <a
          href={seg.href}
          target="_blank"
          rel="noopener noreferrer"
          className="notion-link"
        >
          {node}
        </a>
      );
    }

    return <span key={index}>{node}</span>;
  });
}

function CodeBlock({ block }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(block.code || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure className="notion-code-block">
      <div className="notion-code-header">
        <span className="notion-code-lang">{block.language || 'plain text'}</span>
        <button
          type="button"
          className="notion-copy-btn"
          onClick={handleCopy}
          aria-label="Copy code snippet"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="notion-code-pre">
        <code>{block.code}</code>
      </pre>
      {block.caption?.length > 0 && (
        <figcaption className="notion-caption">
          <RichText segments={block.caption} />
        </figcaption>
      )}
    </figure>
  );
}

function ToggleBlock({ block }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`notion-toggle ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="notion-toggle-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <ChevronRight size={16} className="notion-toggle-chevron" aria-hidden="true" />
        <span>
          <RichText segments={block.richText} />
        </span>
      </button>
      {open && block.children?.length > 0 && (
        <div className="notion-toggle-body">
          <NotionBlockRenderer blocks={block.children} />
        </div>
      )}
    </div>
  );
}

function TableBlock({ block }) {
  const rows = (block.children || []).filter((child) => child.type === 'table_row');
  if (rows.length === 0) return null;

  return (
    <div className="notion-table-wrapper">
      <table className="notion-table">
        <tbody>
          {rows.map((row, rowIndex) => {
            const isHeader = block.hasColumnHeader && rowIndex === 0;
            return (
              <tr key={row.id || rowIndex}>
                {(row.cells || []).map((cell, cellIndex) => {
                  const CellTag =
                    isHeader || (block.hasRowHeader && cellIndex === 0) ? 'th' : 'td';
                  return (
                    <CellTag key={cellIndex}>
                      <RichText segments={cell} />
                    </CellTag>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Groups adjacent bulleted_list_item / numbered_list_item blocks into semantic <ul> / <ol>.
 */
function groupBlocks(blocks) {
  const grouped = [];
  for (const block of blocks) {
    if (block.type === 'bulleted_list_item' || block.type === 'numbered_list_item') {
      const listType = block.type === 'bulleted_list_item' ? 'ul' : 'ol';
      const prev = grouped[grouped.length - 1];
      if (prev && prev.type === 'list_group' && prev.listType === listType) {
        prev.items.push(block);
      } else {
        grouped.push({
          id: `group-${block.id}`,
          type: 'list_group',
          listType,
          items: [block],
        });
      }
    } else {
      grouped.push(block);
    }
  }
  return grouped;
}

export function NotionBlockRenderer({ blocks }) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return (
      <p className="notion-empty-body">
        This Notion page does not contain body blocks yet. Add content directly inside Notion to see it here.
      </p>
    );
  }

  const grouped = groupBlocks(blocks);

  return (
    <div className="notion-prose">
      {grouped.map((block) => {
        if (block.type === 'list_group') {
          const ListTag = block.listType;
          return (
            <ListTag key={block.id} className="notion-list">
              {block.items.map((item) => (
                <li key={item.id}>
                  <RichText segments={item.richText} />
                  {item.children?.length > 0 && <NotionBlockRenderer blocks={item.children} />}
                </li>
              ))}
            </ListTag>
          );
        }

        switch (block.type) {
          case 'paragraph':
            if (!block.richText || block.richText.length === 0) {
              return <div key={block.id} className="notion-spacer" aria-hidden="true" />;
            }
            return (
              <p key={block.id} className="notion-p">
                <RichText segments={block.richText} />
              </p>
            );

          case 'heading_1':
            return (
              <h2 key={block.id} className="notion-h1">
                <RichText segments={block.richText} />
              </h2>
            );

          case 'heading_2':
            return (
              <h3 key={block.id} className="notion-h2">
                <RichText segments={block.richText} />
              </h3>
            );

          case 'heading_3':
            return (
              <h4 key={block.id} className="notion-h3">
                <RichText segments={block.richText} />
              </h4>
            );

          case 'quote':
            return (
              <blockquote key={block.id} className="notion-quote">
                <RichText segments={block.richText} />
                {block.children?.length > 0 && <NotionBlockRenderer blocks={block.children} />}
              </blockquote>
            );

          case 'callout':
            return (
              <div key={block.id} className="notion-callout">
                {block.iconEmoji && (
                  <span className="notion-callout-icon" aria-hidden="true">
                    {block.iconEmoji}
                  </span>
                )}
                <div className="notion-callout-content">
                  <p>
                    <RichText segments={block.richText} />
                  </p>
                  {block.children?.length > 0 && <NotionBlockRenderer blocks={block.children} />}
                </div>
              </div>
            );

          case 'to_do':
            return (
              <div key={block.id} className={`notion-todo ${block.checked ? 'is-checked' : ''}`}>
                <span className="notion-checkbox" aria-hidden="true">
                  {block.checked && <Check size={12} strokeWidth={3} />}
                </span>
                <span>
                  <RichText segments={block.richText} />
                </span>
              </div>
            );

          case 'code':
            return <CodeBlock key={block.id} block={block} />;

          case 'toggle':
            return <ToggleBlock key={block.id} block={block} />;

          case 'divider':
            return <hr key={block.id} className="notion-divider" />;

          case 'image':
            if (!block.url) return null;
            return (
              <figure key={block.id} className="notion-figure">
                <img src={block.url} alt={block.caption?.map((c) => c.text).join('') || 'Embedded Notion image'} className="notion-image" loading="lazy" />
                {block.caption?.length > 0 && (
                  <figcaption className="notion-caption">
                    <RichText segments={block.caption} />
                  </figcaption>
                )}
              </figure>
            );

          case 'bookmark':
            if (!block.url) return null;
            return (
              <a
                key={block.id}
                href={block.url}
                target="_blank"
                rel="noopener noreferrer"
                className="notion-bookmark"
              >
                <div className="notion-bookmark-text">
                  <span className="notion-bookmark-url">{block.url}</span>
                  {block.caption?.length > 0 && (
                    <span className="notion-bookmark-caption">
                      <RichText segments={block.caption} />
                    </span>
                  )}
                </div>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
            );

          case 'table':
            return <TableBlock key={block.id} block={block} />;

          default:
            return null;
        }
      })}
    </div>
  );
}
