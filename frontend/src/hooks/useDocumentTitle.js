import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    const base = 'Notion CMS · YZone';
    document.title = title ? `${title} — ${base}` : base;
  }, [title]);
}
