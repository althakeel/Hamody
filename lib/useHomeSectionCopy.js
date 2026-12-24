'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_HOME_SECTION_COPY, normalizeHomeSectionCopy } from '@/lib/homeSectionCopy';

let cachedCopy = null;
let pendingCopy = null;

async function loadHomeSectionCopy() {
  if (cachedCopy) return cachedCopy;
  if (!pendingCopy) {
    pendingCopy = fetch('/api/store/appearance/sections/public', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        cachedCopy = normalizeHomeSectionCopy(data?.homeSectionCopy);
        return cachedCopy;
      })
      .catch(() => normalizeHomeSectionCopy(DEFAULT_HOME_SECTION_COPY))
      .finally(() => {
        pendingCopy = null;
      });
  }
  return pendingCopy;
}

export function useHomeSectionCopy() {
  const [copy, setCopy] = useState(() => cachedCopy || DEFAULT_HOME_SECTION_COPY);

  useEffect(() => {
    let cancelled = false;
    loadHomeSectionCopy().then((next) => {
      if (!cancelled) setCopy(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return copy;
}
