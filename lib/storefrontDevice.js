'use client';

import { useEffect, useState } from 'react';

export function readStorefrontDevice(width = typeof window === 'undefined' ? 1280 : window.innerWidth) {
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function useStorefrontDevice() {
  const [device, setDevice] = useState('desktop');

  useEffect(() => {
    const sync = () => setDevice(readStorefrontDevice(window.innerWidth));
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  return device;
}
