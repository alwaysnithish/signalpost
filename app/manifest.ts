import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: config.brand, short_name: config.brand, description: 'Posts, videos and live moments from Telangana and beyond.',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#0038fa',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Live', url: '/live' }, { name: 'Daily Digest', url: '/daily-digest' }],
  };
}
