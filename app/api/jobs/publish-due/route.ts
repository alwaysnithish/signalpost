import { notifyAll, notifyFreshPosts } from '@/lib/notify';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { invalidateFeeds } from '@/lib/feedCache';

// One call does both scheduled jobs: publish due stories and build the daily digest when its time has passed.
// Call every few minutes from any free scheduler with: Authorization: Bearer $CRON_SECRET
export async function GET(req: NextRequest) {
  const s = process.env.CRON_SECRET;
  if (!s || req.headers.get('authorization') !== `Bearer ${s}`) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const p = await q<{ n: number }>('select publish_due() as n');
  const d = await q<{ d: string | null }>('select build_digest(null, false) as d');
  if (p[0].n || d[0].d) { invalidateFeeds(); revalidatePath('/'); revalidatePath('/te'); revalidatePath('/daily-digest'); }
  if (p[0].n) await notifyFreshPosts();
  if (d[0].d) await notifyAll('digest', 'Today’s digest is ready', '/daily-digest');
  return NextResponse.json({ published: p[0].n, digestBuilt: !!d[0].d });
}
