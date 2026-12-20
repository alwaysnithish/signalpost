import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
// Old Telugu feed address: the single mixed feed replaces it.
export const GET = () => redirect('/feed.xml');
