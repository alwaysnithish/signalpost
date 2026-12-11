import { headers } from 'next/headers';
import { buildFeed } from '@/lib/feeds';
import { originOf } from '@/lib/site';
export const dynamic = 'force-dynamic';
export const GET = async () => buildFeed({ origin: originOf(headers()), lang: 'te', selfPath: '/te/feed.xml' });
