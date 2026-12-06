'use client';
import { useEffect } from 'react';

// Registers the offline-page service worker (production only) so the site can be installed as an app.
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
