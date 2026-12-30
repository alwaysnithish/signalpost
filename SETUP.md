# RawSignal: setup and run guide

Works on any domain. No domain name is written in the code. By default the site uses whatever address it is opened on.

## 1. What you need
- Node.js 20 or newer (`node -v` to check) and npm.
- A free Neon account (https://neon.tech). Optional: Google OAuth credentials, an SMTP mailbox, a Gemini key.
- Disk and time: `npm install` downloads roughly 100-150 MB and uses roughly 400-600 MB on disk.

## 2. Create the database (once)
1. In Neon, create a **new** project or a **new database** (for example `rawsignal`). Do not reuse a database that another app uses: the migrations create tables named `users`, `sessions`, and so on.
2. Copy the connection string. It looks like `postgresql://user:password@host/dbname?sslmode=require`.

## 3. Install and configure
```bash
unzip rawsignal.zip
cd rawsignal
npm install
cp .env.example .env.local        # Windows (cmd): copy .env.example .env.local
```
Open `.env.local` and set at least `DATABASE_URL`, `CRON_SECRET` and `IP_HASH_SALT`.
Generate a random secret with:
```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```
Everything else is optional. Leave the domain settings empty to run on any domain.

## 4. Create the tables and starter data
```bash
npm run db:migrate     # creates all tables (safe to run again; it applies only new migrations)
npm run db:seed        # categories and default settings (safe to run again)
```

## 5. Run it
```bash
npm run dev            # development: open http://localhost:3000
```
Production:
```bash
npm run build
npm start              # listens on port 3000; use  PORT=8080 npm start  for another port
```

## 6. Make your first admin
1. Open `/register` and create your account.
2. Grant roles from the terminal (repeat per account and role):
```bash
npm run db:grant -- you@example.com admin
npm run db:grant -- writer@example.com writer
npm run db:grant -- editor@example.com editor
npm run db:grant -- publisher@example.com publisher
```
Roles load on the next page view. A user can hold several roles, but nobody can approve or publish a story they wrote, so a complete test needs three accounts (writer, editor, publisher).

## 7. Try the publishing flow
1. **Writer:** `/studio/new` -> write a title and body -> **Save draft** -> **Submit for review**.
2. **Editor:** `/studio` -> open the story -> **Approve**.
3. **Publisher:** open the story -> **Publish now** (or pick a time and **Schedule**).
4. The story appears on the home page. Its count URLs (`/123` and `/category/12`) redirect (301) to its address.
5. Admin pages: `/admin/categories`, `/admin/moderation`, `/admin/polls`. Public pages: `/polls`, `/verify`.

## 8. Using your own domain (any domain, any time)
- **Nothing to change in the code.** Point the domain at your host and open it.
- **Recommended in production:** set `SITE_URL=https://your-domain.example` in the environment. This fixes links in emails and canonical addresses.
- **If you leave `SITE_URL` empty:** the site builds links from the address in the request. To stop forged `Host` headers, set `ALLOWED_HOSTS=your-domain.example,www.your-domain.example`.
- **Google sign-in:** in Google Cloud Console add `https://your-domain.example/api/auth/google/callback` (and `http://localhost:3000/api/auth/google/callback` for local use) to the OAuth client's authorised redirect URIs. Add one for every domain you use.
- **Changing domain later:** update `SITE_URL` (if set), `ALLOWED_HOSTS` (if set), the Google redirect URIs, and the address your scheduler calls (step 10). Your database does not change.
- **Reverse proxies and load balancers:** pass the `Host`, `X-Forwarded-Host` and `X-Forwarded-Proto` headers.

## 9. Email (password reset)
Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`. With Gmail use host `smtp.gmail.com`, port `587`, and an app password (not your normal password). Without SMTP, reset links print in the server terminal.

## 10. Scheduled publishing (free)
The same call also builds the daily digest after its configured time (default 9:00 PM India time; change it at `/admin/settings`). Scheduled stories go live when something calls this address every few minutes:
```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-domain.example/api/jobs/publish-due
```
Any free scheduler works (GitHub Actions cron, cron-job.org, or your server's crontab). Calling it repeatedly is safe: each story is published once.

## 11. Maintenance (free tools)
```bash
npm run db:size        # database size and the biggest tables (Neon's free storage is limited)
npm run db:cleanup     # removes expired sessions and old tokens, wipes IPs after 30 days, deletes events after 90 days
pg_dump "$DATABASE_URL" -Fc -f backup-$(date +%F).dump    # backup (keep copies outside Neon)
```
Run `db:cleanup` weekly. Neon's free-tier limits change: check their pricing page. This app does not get around them. No media is stored in the database.

## 12. Tests
```bash
npm run verify         # type-check + unit tests
```
Nothing in this project has been run by its author yet. If a command fails, copy the full error text so it can be fixed.

## 13. Troubleshooting
| Problem | Fix |
|---|---|
| `DATABASE_URL is not set` | Create `.env.local` in the project folder (step 3). |
| Migration error mentioning `channel_binding` | Delete `&channel_binding=require` from the URL. |
| `relation "users" already exists` | You pointed at a database used by another app. Make a new database (step 2). |
| Google says redirect URI mismatch | Add the exact `<origin>/api/auth/google/callback` in Google Cloud Console (step 8). |
| Reset email never arrives | Check SMTP settings; the link also prints in the terminal. |
| Home page is empty | Nothing is published yet. Follow step 7. |
| Cannot approve or publish | You wrote the story. Use another account (by design). |
| Site shows `localhost` links | Set `SITE_URL`, or pass the host headers through your proxy. |

## 14. What is and is not built
See `README.md`, section "Status". Also built: /verify, /polls and /daily-digest (admin: /admin/polls, /admin/digest, /admin/settings). Still to build: communities, notifications, For You ranking, the digest, live and cricket pages, the verification page, media uploads, the AI assistant, analytics dashboards on real data, SEO files, email verification, and the support and copyright case screens. `frontend-preview/index.html` shows the planned design for those screens with sample data.

## 15. Step 3 additions (run after migrations)
- Pages: `/communities`, `/live`, `/notifications`, `/me/interests`, `/support`, `/support/track`, `/short-links`, `/verify-email`, `/sitemap.xml`, `/robots.txt`.
- Staff: `/studio/live` (live desk), `/studio/media` (media library), `/studio/new` (with the AI panel).
- Admin: `/admin/support` (case decisions), `/admin/analytics` (dashboard), plus the existing admin pages.
- AI assistant: leave `GEMINI_API_KEY` empty to keep it off. To turn it on, set the key in `.env.local` and set the `ai_enabled` setting to true (SQL: `update settings set value='true' where key='ai_enabled';`). Check Google's current free-tier terms: free-tier prompts may be used to improve Google's products, so do not send unpublished or confidential material while it is on the free tier.
- Media folder: uploads go to `storage/media` (or `MEDIA_DIR`). Back this folder up with the database. Find unused files with `npm run db:cleanup` followed by `node scripts/db.mjs orphans` (add `--delete` to remove them).

## 16. Backups that must include these folders
- `storage/media`: public images (derived copies and originals). Without it, every image is lost.
- `storage/evidence`: private copyright and legal evidence. Back it up with the same care as the database and restrict who can read the backup.
- Database: `pg_dump` as in section 11.
Set `MEDIA_DIR` and `EVIDENCE_DIR` to paths you back up. The image pipeline needs the `sharp` package, which `npm install` installs automatically.

## Direct uploads to Backblaze B2 (images and videos), served through Cloudflare

Photos and videos go from the writer's browser straight to a Backblaze B2 bucket. They never pass through this server, so big files cannot slow it down or run it out of memory. Images are shrunk to WebP (max 1200 px wide) in the browser first. Readers get the files through Cloudflare's CDN. The final public address is saved in the database.

**1. Backblaze**
- Create a bucket and set it to **Public**. Note its name.
- On the bucket page, copy the **S3 endpoint** (like `s3.us-west-004.backblazeb2.com`). The region is the middle part, `us-west-004`.
- Create an **application key** limited to this one bucket, with read and write. Do not use your master key. Keep the key ID and the key.
- In bucket settings, set the lifecycle rule to "Keep only the last version of the file" so deleted files do not pile up.

**2. Environment** (`.env.local` and Render's environment)

```
S3_ENDPOINT=https://s3.us-west-004.backblazeb2.com
S3_REGION=us-west-004
S3_ACCESS_KEY_ID=...            # the application key ID
S3_SECRET_ACCESS_KEY=...        # the application key
S3_BUCKET_NAME=my-bucket
S3_PUBLIC_URL=https://cdn.example.com/file/my-bucket   # where readers fetch files, no trailing slash
# optional: S3_MAX_VIDEO_MB=500
# optional: S3_LEGACY_PUBLIC_URLS=https://old-media.example.com   # earlier addresses (comma separated) whose posts must keep working
```

`S3_PUBLIC_URL` may be a bare domain or include a path. Pick one setup:
- **Simplest:** add a proxied (orange cloud) CNAME in Cloudflare, `cdn` pointing to your bucket's download host (like `f004.backblazeb2.com`), and use `https://cdn.example.com/file/my-bucket`. No rules needed.
- **Shorter addresses:** use the same CNAME, add a Cloudflare Transform Rule that rewrites the path to `/file/my-bucket` plus the original path, and use `S3_PUBLIC_URL=https://cdn.example.com`.

Either way, set Cloudflare SSL/TLS to **Full (strict)**, and add a Cache Rule for `/uploads/*`: eligible for cache, Edge TTL one year, Browser TTL one year. Files are immutable, so this is safe and makes sure caching works even if Backblaze does not repeat the cache header. Traffic from Backblaze to Cloudflare is free under their Bandwidth Alliance.

**3. CORS** (without this the browser blocks uploads). With the Backblaze CLI, using your real site address:

```
b2 bucket update my-bucket allPublic --cors-rules '[{
  "corsRuleName": "rawsignal-uploads",
  "allowedOrigins": ["https://your-site.com"],
  "allowedOperations": ["s3_put", "s3_head", "s3_get"],
  "allowedHeaders": ["content-type", "cache-control"],
  "exposeHeaders": ["ETag"],
  "maxAgeSeconds": 3600
}]'
```

**4.** Run `node scripts/db.mjs migrate` to add the new tables.

If the `S3_*` values are missing, uploads quietly use the old server upload, so nothing breaks. SVG files and documents (PDF, Word, Excel, PowerPoint) still use the server upload because they need cleaning or checking first.

Notes:
- After your first upload, check the file's headers: `curl -I https://cdn.example.com/file/my-bucket/uploads/...`. You should see `cache-control: public, max-age=31536000, immutable`, and `cf-cache-status: HIT` on the second request.
- Uploaded files are immutable and cached for a year, so never replace a file at the same address; upload a new one.
- Videos are public files at their address. The player hides the download button, but a determined person can still find the address. For real protection use a streaming service.
- The photo-credit watermark is applied in the browser before upload.
- Homepage "Latest" and "Trending" are cached for 45 seconds and cleared the moment a post is created, edited, published, withdrawn or deleted.

## Running locally behind a proxy (school or office network)

Node does not use your network's proxy settings by itself, so the database (Neon) could not be reached and pages looked empty. RawSignal now handles this. Tell it your proxy and it tunnels the database connection through it.

1. Put your proxy in `.env.local` (copy the address from your browser's network settings or ask your network admin):

```
HTTPS_PROXY=http://proxy.example.edu:3128
# with a login (URL-encode special characters in the password, for example @ becomes %40):
# HTTPS_PROXY=http://student:p%40ssword@proxy.example.edu:3128
NO_PROXY=localhost,127.0.0.1
```

2. If the proxy re-signs HTTPS traffic with its own certificate (you will see "self-signed certificate" errors), ask for its CA file and start with it. This one must be set in the terminal, not in `.env.local`:

```
export NODE_EXTRA_CA_CERTS=/path/to/proxy-ca.pem
```

3. Run `npm install` once (new packages), then `npm run db:check`. It checks your settings, the proxy, and the database step by step, and tells you in plain words what to fix. While the app runs, open http://localhost:3000/api/health for the same answer. If a query fails, the terminal prints one clear line starting with `[db]`.

4. `npm run db:migrate`, `db:seed` and the other database commands use the same proxy settings.

Alternative, no proxy needed: run Postgres on your own computer and point `DATABASE_URL` at it. The app uses the ordinary Postgres driver automatically when the address is `localhost`:

```
docker run -d --name rawsignal-db -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:16
# .env.local
DATABASE_URL=postgresql://postgres:dev@localhost:5432/postgres
```

Then `npm run db:migrate && npm run db:seed`.

Notes: `npm install` itself needs the proxy too (`npm config set proxy http://proxy.example.edu:3128` and `npm config set https-proxy http://proxy.example.edu:3128`). A "Failed to download the stylesheet" font warning from `npm run dev` on a blocked network is harmless; fonts just fall back until the network allows them. Proxies that need Windows (NTLM) logins are not supported directly; use a local helper such as cntlm.

## Feeds, sitemaps and share cards (for reach)

- **RSS feeds:** `/feed.xml` (English), `/te/feed.xml` (Telugu), and one per section at `/categories/<section>/feed.xml` (add `?lang=te` for Telugu). Browsers and feed readers find them automatically.
- **Sitemaps:** `/sitemap.xml` (everything) and `/news-sitemap.xml` (stories from the last 48 hours, in Google News format). Submit both in Google Search Console, and apply for Google Publisher Center to get into Google News and Discover.
- **Share cards:** a story with a photo uses it for WhatsApp, Telegram, Facebook and X previews. A story without one gets a branded card with its headline, in English or Telugu, made at `/og/<story number>`.
- **Fonts** are bundled with the site (Inter, Newsreader, Noto Sans/Serif Telugu), so pages never ask Google for fonts and nothing blocks them.
- **Security headers** (no sniffing, no framing, strict referrer, locked-down browser features, HSTS in production) are set for every page in `next.config.js`. A Content-Security-Policy is deliberately left out until it can be written against your real domains.

## Social icons, logo and video lengths

- **Social icons in the footer:** sign in as admin and open `/admin/social` (also linked from your account page and the Studio page). Paste your profile addresses for X, Facebook, Instagram, YouTube, WhatsApp and Telegram. Only an `https` address on that platform's own website is accepted. A box left empty hides that icon. Changes appear within a few minutes, with no redeploy. You can also set `SOCIAL_X_URL`, `SOCIAL_FACEBOOK_URL`, `SOCIAL_INSTAGRAM_URL`, `SOCIAL_YOUTUBE_URL`, `SOCIAL_WHATSAPP_URL` and `SOCIAL_TELEGRAM_URL` in the environment.
- **Logo:** the RawSignal mark is `components/LogoMark.tsx` (traced from your artwork). The favicon, home-screen icons and default share image were generated from it.
- **Video length badges** ("1:23" on video cards) come from the length saved when a video is uploaded. Videos uploaded before this update show no badge. Run `node scripts/db.mjs migrate` to add the new column (migration 018).

## Keeping uploads after a redeploy (Render and similar hosts)

These hosts give every deploy a fresh, empty disk. RawSignal therefore saves each uploaded picture, video and document in the Postgres
database as well (table `storage_blobs`, created by migration 020) and rebuilds the disk copy on demand. Nothing to configure.

- Files up to `DB_BLOB_MAX_MB` (default 64) are kept in the database. Larger videos should go to the S3 bucket (see `lib/s3.ts`),
  which is also faster for viewers. Without a bucket, videos over the limit stay on disk only and are lost on redeploy (a warning is logged).
- `MEDIA_STORE=disk` switches back to disk-only storage; use it only when `MEDIA_DIR` points at a persistent volume.
- Files uploaded before this change, on a host that wiped its disk, cannot be recovered. Upload them again.
- Health check: set the host's health-check path to `/api/health`. It reports the database state and where uploads are stored.

## Integrations (Search Console, Google Analytics and others)

Admin > Integrations connects outside services from the live site, with no code change and no redeploy. Paste the Search Console HTML tag (or just its
code), the GA4 Measurement ID (`G-…`), and optionally Bing, Tag Manager, Meta Pixel or Clarity. Every value is checked against the exact shape the service
uses. Analytics tools wait for the reader to accept the cookie notice unless the admin turns that off; verification tags always show.

## Reactions without an account

Anyone can react to a post (Like, Insightful, Support, Sad, Angry). A visitor is a random id in an `rs_vid` cookie (table `guest_reactions`, migration 024).
Views are counted without an account too. Saving and commenting still need one.

## Media library

Studio > Media lists every upload with a copyable link, ready-made embed code (HTML, an iframe, or a plain link) and Delete. Delete removes the file from
the bucket (every stored version, so Backblaze keeps no hidden copy), its resized copies and the database rows. A file a post still shows is refused
unless the admin confirms. `/embed/<media id>` is a bare page made to be framed on other websites.

## After updating

Run `npm run db:migrate` (migrations 020 to 024). `scripts/db.mjs` had a malformed pattern that stopped the command from running; that is fixed.

## Posts in the feed

- Every format shows ALL of its pictures and videos. One item is shown whole (a video plays in place); two to four sit side by side in a grid; five or more show
  four with "+N". Tapping opens a viewer with arrows, keyboard and swipe.
- By format: quick take = the text itself; photo and video = the caption and media; poll = the question and the poll, open; article, digest, live, cricket,
  local = headline, summary, media and "Read full article", which opens the whole post in the feed.
- The feed loads 20 posts and fetches more as you scroll (`/api/feed`). Reaction state for the whole screen is one request (`/api/react/batch`).
- Reactions: Like, Love, Insightful, Support, Sad, Angry (migration 025), for anyone without an account. Tap to like, hold or hover to choose; tap the
  count to see the breakdown.
- Share previews: a post with a picture shows that picture; a video shows its thumbnail (and a video link); a post with only text, or a poll, shows the
  branded RawSignal card with its headline; live events show their latest picture or a Live card; every other page shows the default RawSignal image.
- Video: phones and tablets get the custom player (tap, double-tap to skip 10 s, drag bar, mute, speed, full screen); computers get the browser's own player.

## Notifications (alerts)

Each reader keeps only their last 10 alerts. Opening an alert erases it and takes you to the post; the X erases one; "Clear all" erases the lot. Alerts you
have seen are erased automatically on a visit more than 10 minutes later. The bell badge counts alerts not yet seen. Alerts are buttons, not links, on purpose:
links on screen are prefetched by the browser, which would erase them. The table `notified` remembers what was already announced, so erasing alerts can never
cause the same post to be announced twice (migration 026).

## Feed filters

The chips filter by what a post CONTAINS, not only by its format label: Photos = photo posts and every post with a picture in it; Videos = video posts and every
post with a video or a YouTube/Vimeo/Dailymotion/Loom/TikTok embed. Quick takes, Posts, Digest, Live, Cricket and Local filter by format. The two columns that
make this fast (`has_image`, `has_video` on `article_translations`) are worked out by the database from the post text (migration 026).

Embeds (YouTube, Vimeo, Instagram, X, Spotify, maps and the rest of the supported list) show in the feed in place of media. YouTube shows its thumbnail and loads
the player when tapped. A quick take shows its text and its media only, with no description.
