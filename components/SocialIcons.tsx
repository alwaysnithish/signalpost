import type { SocialKey } from '@/lib/social';

const P: Record<SocialKey | 'rss', React.ReactNode> = {
  x: <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z" fill="currentColor" stroke="none" />,
  facebook: <path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.7V3.5c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.3H7.7V13h2.7v8h3.1z" fill="currentColor" stroke="none" />,
  instagram: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></>,
  youtube: <><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none" /></>,
  whatsapp: <><path d="M3.5 20.5l1.2-4.3A8.5 8.5 0 1 1 8 19.4z" /><path d="M9 8.6c.3 2.4 2.6 4.8 5.4 5.7l1.2-1.1-1.9-1-.8.7c-.9-.4-1.7-1.2-2.1-2.1l.7-.8-1-1.9z" fill="currentColor" stroke="none" /></>,
  telegram: <path d="M21.5 4.2L2.9 11.4c-.8.3-.8 1.1-.1 1.3l4.7 1.5 1.8 5.5c.2.6.9.7 1.3.3l2.6-2.4 4.8 3.5c.6.4 1.4.1 1.5-.6L22.7 5.6c.2-.9-.6-1.7-1.2-1.4zM9 14l9.4-6.8-7.3 8.2-.3 3.2L9 14z" fill="currentColor" stroke="none" />,
  rss: <><circle cx="5.5" cy="18.5" r="1.5" fill="currentColor" stroke="none" /><path d="M4 11a9 9 0 0 1 9 9M4 4.5A15.5 15.5 0 0 1 19.5 20" /></>,
};
export const SocialIcon = ({ k, size = 20 }: { k: SocialKey | 'rss'; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[k]}</svg>
);
