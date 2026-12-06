import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: config.brand, short_name: config.brand, description: 'Verified news in English and Telugu.',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#f5f4f0', theme_color: '#1a3c7a',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Live', url: '/live' }, { name: 'Daily Digest', url: '/daily-digest' }],
  };
}
