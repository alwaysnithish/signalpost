# SignalPost

Start with **SETUP.md** (setup, run commands, domains, deployment).

`frontend-preview/index.html` is the standalone interactive frontend (open it in any browser; sample data, no backend). The `app/`, `db/` and `lib/` folders are the backend foundation (Next.js + Neon), not yet connected to it.


## Run locally
See SETUP.md.

## First admin
Register at /register, then: `npm run db:grant -- you@example.com admin` (or `node scripts/db.mjs grant you@example.com admin`). Roles load on the next request.
Maintenance: `npm run db:cleanup` removes expired sessions, tokens and rate-limit rows (run weekly).
Google sign-in: create OAuth credentials (free) with redirect URI `SITE_URL/api/auth/google/callback`. Reset emails: set `SMTP_URL` (any free SMTP); without it the link prints in the server console.

## Design
Glass surfaces over a blue gradient backdrop; three-column layout on desktop (nav, feed, topics), bottom glass tab bar on mobile. Two themes: white (day) and dim (night, X-style slate). The toggle in the nav saves the choice and defaults to the device setting. Colours are tokens in `app/globals.css`.

## Try the full publishing flow (needs three accounts, because nobody approves or publishes their own story)
Register three accounts, then grant roles: `npm run db:grant -- a@x.com writer`, `... b@x.com editor`, `... c@x.com publisher` (and `admin` for yourself).
Writer: /studio/new -> Save draft -> Submit for review. Editor: /studio -> open story -> Approve. Publisher: Publish now or Schedule. The story then appears on the home page.

## Scheduler (free)
Scheduled stories go live when something calls `GET /api/jobs/publish-due` with `Authorization: Bearer $CRON_SECRET` every few minutes (a free GitHub Actions cron or cron-job.org works). It is safe to call repeatedly: each story publishes once.

## Status (nothing has been run yet; run `npm run db:migrate` for migration 003 and `npm run verify`)
Implemented, untested: everything in Steps 1A-1B plus
- Server-side editorial workflow: create article (EN/TE, sanitized, slug rules), submit / return / approve / schedule / publish / withdraw / remove, with role and no-self-approval checks (API + database function, atomic and idempotent), counts assigned on first publish, publication history table.
- Scheduler endpoint, short links with 302 redirect and click log (410 for removed), analytics event collection (masked IPs only with consent, 30-day IP wipe, 90-day event retention).
Also Implemented, untested (Step 2A): the real app now uses the new design (glass, white/dark themes, left and right panels, bottom dock, post-type cards with format filter), reactions + save with optimistic updates (migration 004), view/read analytics beacon wired to /api/events.
Also Implemented, untested (Step 2B): Studio (/studio list, /studio/new composer with EN/TE tabs and slug checks, /studio/[id] review page with role-aware action buttons and history).
Also Implemented, untested (Step 2C): comments with replies, reporting, auto-hold (links, spam, shouting, admin-editable blocked terms, 3 reports), rate limits, moderation queue (/admin/moderation); every URL is derived from the request (any domain; optional SITE_URL / ALLOWED_HOSTS).
Also Implemented, untested (Step 2D): public verification page (/verify), polls (/polls, one vote per person, results after voting, admin create/close at /admin/polls).
Also Implemented, untested (Step 2E): Daily Digest (/daily-digest EN/TE; builds itself after the admin-set time via the scheduler, 9:00 PM IST default; per-category count configurable at /admin/settings; build/delete at /admin/digest).
Not started: communities, notifications, For You ranking, digest/live/cricket/verify/short-link pages, media uploads, AI assistant, real-data analytics dashboards, SEO files, email verification, support/copyright screens.
older note: porting the remaining preview pages (digest, live, communities, polls, notifications, studio and analytics screens) to real data;
older note: connecting the new frontend design to these APIs (the preview in frontend-preview/ still uses sample data), reactions, comments, polls, communities, notifications, AI assistant, media uploads, analytics dashboards on real data, email verification, user/role admin, Telugu search tuning, SEO files.

## Step 3 status (all untested until you run them)
Implemented: communities (join/leave, posts with auto-hold, admin create), notifications (in-site only, preferences, daily limit, reply notifications), For You feed (your interests first, max 4 per category), interests page, live desk (/studio/live) with a live page that polls every 8 seconds (no reload) and manual score entry, a live-data adapter interface (manual only), support and copyright cases with case numbers and tracking, admin case decisions (optional removal of the story, audited), short-link tool (/short-links), media library (JPEG/PNG/WebP, 5 MB, sniffed types, originals untouched, served with caching), AI assistant (off until GEMINI_API_KEY is set and ai_enabled is true; drafts only; logged), email verification (3-day link), sitemap.xml and robots.txt (built from the request host), analytics dashboard (/admin/analytics) on stored events, orphan media report (`npm run db:cleanup` also trims AI usage logs).
Not yet built: "Not interested" on feed cards, correction and update history on articles, watermark and image variants (sharp/WebP derivatives), Telugu body text for every article, evidence uploads for copyright cases, structured data (JSON-LD), cricket feed adapter (manual entry only), analytics consent banner wired to a preferences page, a real-time push channel (polling is used instead), resend-verification email.

## Port of the approved design (Step 4)
- Admin role passes every permission check. Self-approval and self-publishing remain blocked for everyone, admin included, because the spec requires it and the database enforces it.
- Visual design ported from the approved artifact: same colours, glass panels, lead story, Signals swipe strip, For You / Latest tabs, post-type filters, post-type card styles and scroll-in motion. Numbers and stories come from the database, not sample data.
- Not verified in a browser yet. Run `npm run dev` and compare with the artifact.

## Step 5 status (untested until you run it)
Implemented: "Not interested" on feed cards (per user, hidden from their feed); corrections and update notes on stories (correction changes status to "corrected" and is shown on the story; update notes are shown without changing status; audited); image variants (800 and 1600 px WebP, plus AVIF where supported, via sharp) with an admin-controlled watermark applied to those public copies only; originals served to staff only at /media/[id]/original; watermark settings and preview at /admin/watermark; Telugu story pages say clearly when the Telugu text has not been written; copyright evidence uploads (PDF/JPEG/PNG, 10 MB, stored in a private folder, admin-only and logged downloads); structured data (NewsArticle on stories, WebSite with search on the home page, Organization publisher, canonical and language links); resend verification email from the account page; real-time push for live updates using Server-Sent Events, with polling as fallback; footer with internal links (sections, explore, about, policies, help) and share buttons for X, Facebook, WhatsApp, Telegram and copy link, using the visitor's own address; policy pages (about, editorial policy, privacy, terms, contact) with draft wording to be reviewed by counsel; related stories on each story.
Not built: writing the Telugu text of every story (this is content work: write it in the composer, or use the AI draft and have a person check it); AVIF needs a sharp build that supports it (WebP always works); a CDN (the app serves cached images; put a CDN in front later); a publisher-facing revision history with restore (corrections are recorded, but full revisions are not); a SSE stream that stays open on serverless hosts may be cut early (the browser then reconnects automatically or falls back to polling).

## Step 6 status (untested until you run it)
Implemented: Topics page (/topics, with story counts); Saved page (/saved, full cards); Profile page (/profile: display name, stats, interests); Alerts unread badge in the left menu and bottom bar; Tonight's digest countdown in the right panel (time from the digest setting, India time); action row on every feed card: like count, comments link, save, and share (native share, or copy link).
Note: each feed card fetches its own reaction state when it loads, so long feeds make many small requests. A combined endpoint would reduce this.

## Step 7: editor (untested until you run it)
Implemented: a new block-style editor used for new stories and for editing drafts (/studio/[id]/edit). Floating format bar when you select text (bold, italic, headings, quote, link). A "+" on empty lines to insert an image, video, YouTube embed, link card, table, divider, or list. Images: upload, alt text (required), caption, and width (normal, wide, full). Videos: MP4 or WebM upload (size limit set by MAX_VIDEO_MB, default 50 MB; stored as uploaded, not transcoded), with range requests so players can seek. Embeds: YouTube only, in a sandboxed, privacy-enhanced frame; other links appear as a link card (X and Instagram are link cards, because their embeds need third-party scripts). HTML source view. Desktop and mobile preview rendered by the server sanitizer. Autosave every 2.5 seconds after a change. Earlier versions are kept about once a minute, and you can restore one. Search description (160-character guide) and address (slug) fields. English and Telugu tabs. Writers edit their own drafts; editors and admins can edit drafts and stories in review. Stories that are approved or published are changed through the review and correction flow.
Not built: crop and rotate tools for images (use an image editor before upload), transcoding of videos, Telugu spell-check, collaborative editing, and a full undo history beyond the saved versions.

## Final audit and polish (Step 8)
Checked against the approved artifact and the code, then fixed:
- Theme: five colour names used on about 150 elements (--line, --soft, --muted, --text2, --blue) were not defined, so many borders, tints and muted texts would not have shown. They now map to the approved tokens and follow day/dark mode.
- Headline font: the display serif is now wired through next/font (it would have fallen back to a plain serif).
- Two routes imported a helper from the wrong file (revision history list and restore). Fixed.
- Smoothness: cards fade up as they scroll into view on every page and after every navigation; content stays visible if JavaScript is off; page content eases in; a skeleton shows while pages load; the reading-progress bar shows on stories; tabs stay pinned while scrolling; all motion stops for people who prefer reduced motion.
- Laziness: each feed card asks for its like/save state only when it is about to be seen, instead of every card at once.
- Right column matches the artifact, with real data: live scoreboard, rising signals (most read in 24 hours, newest when there are no reads yet), quick poll, your communities, topics.
- Live, cricket, local and digest cards have their own accents (pulse, tinted, dashed, left bar).
- Static checks run here: every import resolves and every imported name exists; every CSS variable used is defined; the dependency-free library files pass strict TypeScript. The full app has still not been built or run.

## Step 9: studio, hashtags, views, admin submit, theme (untested until you run it)
- Studio now has ten tabs, as requested: Overview, Pipeline, Calendar, Analytics, Audience, Writer, Editor, Publisher, Admin, Compose. Writer, Editor and Publisher tabs show only for people with that role (admins see all). Audience and Admin are admin-only. Each story row has the workflow buttons that apply to you.
- Admins can submit anyone's draft for review. Nobody, admins included, can approve or publish their own story.
- Stories show a view count and hashtags (up to 8 per language). Hashtags are set in the editor, link to search, and are included in search results.
- Home: feed tabs and post-type filters now sit above the lead story and the Rising strip.
- Theme: stronger colours, more opaque glass, visible borders and depth, and darker muted text in day mode (it was too faint next to the artifact).
- Migration 012 adds the hashtags column. Run db:migrate.

## Step 10: layout, looks, deletes, ranking (untested until you run it)
- Dark theme uses the exact colour values you specified. Light glass borders and shadows are softer, and sections have more padding and rounder corners.
- Left menu: Explore (Home, Search, Topics, Live, Daily Digest); You (Alerts, Saved, Communities, Polls, Profile); Create (Studio, plus Analytics for admins). Account moved into Profile, where Sign out now lives.
- Centre column: the lead banner and Rising strip are removed. Edit interests lives in Profile.
- Feed cards show views, likes, comments, save and share. Story pages show "SignalPost Desk · time ago · read time · views".
- For you ranks by interest first, then by a score: views + 3×reactions + 2×comments, divided by the story's age.
- Comments: you can delete your own. Admins can delete any comment.
- Drafts (and stories still in review) can be deleted by their author or an admin from the edit page.
- Signed-out readers see all stories; reacting or saving asks them to sign in.

## Step 11: font match (untested)
- Fraunces now loads with its optical-size axis at weights 700 and 800, as the artifact does.
- Generic headings no longer force weight 800. Headline classes keep their own weights.

## Step 12: Tonight's digest placement (untested)
- The digest countdown now sits at the bottom of the left sidebar, under the Create group, as in the artifact. It was in the right column.

## Step 13: card fixes (untested)
- "Not interested" moved into the action row as "Hide". It no longer overlaps the thumbnail.

## Step 14: borders (untested)
- Removed the default drop shadow from glass panels and cards. They now have only the thin border, and cards lift with a soft shadow on hover, as in the artifact.
- The light-mode border colour is the artifact's value.

## Step 14: borders (untested)
- Removed the default drop shadow from glass panels and cards. They now have only the thin border, and cards lift with a soft shadow on hover, as in the artifact.
- The light-mode border colour is the artifact's value.
