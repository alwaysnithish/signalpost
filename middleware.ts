import { NextResponse, type NextRequest } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const config = {
matcher: ['/((?!\_next|api|.*\\..*).\*)'],
};

const isNum = (s?: string) => !!s && /^[0-9]+$/.test(s);

// Count URLs (/778 and /sports/123) permanently redirect (301)
// to the canonical slug URL.
export async function middleware(req: NextRequest) {
const parts = req.nextUrl.pathname
.split('/')
.filter(Boolean)
.map(decodeURIComponent);

const lang = parts[0] === 'te' ? 'te' : 'en';

if (parts[0] === 'te') parts.shift();

const byGlobal = parts.length === 1 && isNum(parts[0]);
const byCat = parts.length === 2 && isNum(parts[1]);

if (!byGlobal && !byCat) {
return NextResponse.next();
}

if (!process.env.DATABASE_URL) {
console.error('DATABASE_URL is not configured');
return NextResponse.next();
}

const sql = neon(process.env.DATABASE_URL);

const rows = byGlobal
? await sql`         SELECT t.lang, t.slug         FROM articles a         JOIN article_translations t ON t.article_id = a.id         WHERE a.global_count = ${Number(parts[0])}           AND t.status = 'published'           AND a.status IN ('published', 'corrected', 'withdrawn')         ORDER BY (t.lang = ${lang}) DESC         LIMIT 1       `
: await sql`         SELECT t.lang, t.slug         FROM category_counts cc         JOIN categories c ON c.id = cc.category_id         JOIN articles a ON a.id = cc.article_id         JOIN article_translations t ON t.article_id = a.id         WHERE c.slug = ${parts[0]}           AND cc.count = ${Number(parts[1])}           AND t.status = 'published'           AND a.status IN ('published', 'corrected', 'withdrawn')         ORDER BY (t.lang = ${lang}) DESC         LIMIT 1       `;

const article = rows[0] as
| { lang: string; slug: string }
| undefined;

if (!article) {
return NextResponse.next();
}

const target = `${article.lang === 'te' ? '/te' : ''}/${encodeURIComponent(article.slug)}`;

return NextResponse.redirect(new URL(target, req.url), 301);
}

