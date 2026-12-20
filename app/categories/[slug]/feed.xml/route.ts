import { headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { buildFeed } from '@/lib/feeds';
import { originOf } from '@/lib/site';
export const dynamic = 'force-dynamic';
// /categories/<slug>/feed.xml: every post, whatever language it was written in. ?lang=en or ?lang=te narrows it.
export const GET = async (req: NextRequest, { params }: { params: { slug: string } }) => {
  const lang = req.nextUrl.searchParams.get('lang') === 'te' ? 'te' : req.nextUrl.searchParams.get('lang') === 'en' ? 'en' : 'all';
  if (!/^[a-z0-9-]{1,60}$/.test(params.slug)) return new Response('Not found', { status: 404 });
  return buildFeed({ origin: originOf(headers()), lang, category: params.slug, selfPath: `/categories/${params.slug}/feed.xml${lang === 'te' ? '?lang=te' : ''}` });
};
