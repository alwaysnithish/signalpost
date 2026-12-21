// Turns a pasted link or a provider's "embed code" into ONE safe, known iframe address. Used by the editor (to build the embed)
// and the sanitizer (to allow only these hosts). Nothing the editor pastes is ever trusted as raw HTML: we pull out the
// web addresses, match them against the providers below, and write the iframe ourselves.

export type Embed = { src: string; provider: string; title: string; height?: number };

/** Hosts an embed iframe may load from. Keep in sync with the matchers below. */
export const EMBED_HOSTS = [
  'www.youtube-nocookie.com', 'player.vimeo.com', 'www.dailymotion.com', 'open.spotify.com', 'w.soundcloud.com',
  'www.instagram.com', 'platform.twitter.com', 'www.facebook.com', 'www.tiktok.com', 'www.google.com', 'maps.google.com',
  'docs.google.com', 'drive.google.com', 'www.loom.com', 'codepen.io', 'embed.music.apple.com', 't.me', 'www.linkedin.com',
];
export const EMBED_PROVIDERS = 'YouTube, Vimeo, Dailymotion, Instagram, X (Twitter), Facebook, TikTok, Telegram, LinkedIn, Spotify, SoundCloud, Apple Music, Google Maps, Google Docs, Sheets, Slides, Forms and Drive, Loom and CodePen';

const enc = encodeURIComponent;

function fromUrl(raw: string): Embed | null {
  let u: URL;
  try { u = new URL(raw.startsWith('//') ? `https:${raw}` : raw); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, '');
  const p = u.pathname.replace(/\/+$/, '');
  let m: RegExpMatchArray | null;

  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'youtu.be') {
    const list = u.searchParams.get('list');
    const id = host === 'youtu.be' ? p.slice(1, 12) : u.searchParams.get('v') ?? p.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/)?.[1];
    if (id && /^[\w-]{11}$/.test(id)) return { provider: 'YouTube', title: 'YouTube video', src: `https://www.youtube-nocookie.com/embed/${id}${list ? `?list=${enc(list)}` : ''}` };
    if (list && p === '/playlist') return { provider: 'YouTube', title: 'YouTube playlist', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${enc(list)}` };
    return null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    m = p.match(/^(?:\/video)?\/(\d{5,12})(?:\/([a-f0-9]{6,12}))?$/) ?? p.match(/\/(?:channels\/[\w-]+|groups\/[\w-]+\/videos)\/(\d{5,12})$/);
    const h = m?.[2] ?? u.searchParams.get('h');
    return m ? { provider: 'Vimeo', title: 'Vimeo video', src: `https://player.vimeo.com/video/${m[1]}${h ? `?h=${h}` : ''}` } : null;
  }
  if (host === 'dailymotion.com' || host === 'dai.ly') {
    m = host === 'dai.ly' ? p.match(/^\/([a-z0-9]+)$/i) : p.match(/^\/(?:embed\/)?video\/([a-z0-9]+)/i);
    return m ? { provider: 'Dailymotion', title: 'Dailymotion video', src: `https://www.dailymotion.com/embed/video/${m[1]}` } : null;
  }
  if (host === 'open.spotify.com') {
    m = p.replace(/^\/(?:embed\/)?(?:intl-[a-z-]+\/)?/, '/').match(/^\/(track|album|playlist|episode|show|artist)\/(\w{10,30})/);
    return m ? { provider: 'Spotify', title: 'Spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, height: m[1] === 'track' || m[1] === 'episode' ? 152 : 352 } : null;
  }
  if (host === 'soundcloud.com' || host === 'w.soundcloud.com') {
    const target = host === 'w.soundcloud.com' ? u.searchParams.get('url') : `https://soundcloud.com${p}`;
    return target && /^https:\/\/(?:api\.)?soundcloud\.com\//.test(target) ? { provider: 'SoundCloud', title: 'SoundCloud', src: `https://w.soundcloud.com/player/?url=${enc(target)}&visual=true`, height: 300 } : null;
  }
  if (host === 'instagram.com') {
    m = p.match(/^(?:\/[\w.]+)?\/(p|reel|reels|tv)\/([\w-]{5,20})/);
    return m ? { provider: 'Instagram', title: 'Instagram post', src: `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed/`, height: 640 } : null;
  }
  if (host === 'twitter.com' || host === 'x.com' || host === 'platform.twitter.com') {
    const id = host === 'platform.twitter.com' ? u.searchParams.get('id') : p.match(/\/status(?:es)?\/(\d{5,25})/)?.[1];
    return id && /^\d{5,25}$/.test(id) ? { provider: 'X (Twitter)', title: 'Post on X', src: `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true`, height: 560 } : null;
  }
  if (host === 'facebook.com' || host === 'fb.watch') {
    const isVideo = host === 'fb.watch' || /\/(videos?|reel|watch)\b/.test(p);
    const href = u.pathname.startsWith('/plugins/') ? u.searchParams.get('href') : `https://www.facebook.com${u.pathname}${u.search}`;
    return href && /^https:\/\/(?:www\.|m\.)?facebook\.com\//.test(href) || host === 'fb.watch'
      ? { provider: 'Facebook', title: 'Facebook post', src: `https://www.facebook.com/plugins/${isVideo ? 'video' : 'post'}.php?href=${enc(host === 'fb.watch' ? `https://fb.watch${p}` : href!)}&show_text=true`, height: isVideo ? 420 : 600 }
      : null;
  }
  if (host === 'tiktok.com') {
    m = p.match(/\/(?:video|embed(?:\/v2)?)\/(\d{8,25})/);
    return m ? { provider: 'TikTok', title: 'TikTok video', src: `https://www.tiktok.com/embed/v2/${m[1]}`, height: 740 } : null;
  }
  if (host === 't.me') {
    m = p.match(/^\/([A-Za-z0-9_]{4,32})\/(\d+)/);
    return m ? { provider: 'Telegram', title: 'Telegram post', src: `https://t.me/${m[1]}/${m[2]}?embed=1`, height: 480 } : null;
  }
  if (host === 'linkedin.com') {
    return p.startsWith('/embed/feed/update/') ? { provider: 'LinkedIn', title: 'LinkedIn post', src: `https://www.linkedin.com${p}`, height: 600 } : null;
  }
  if (host === 'google.com' || host === 'maps.google.com') {
    if (p === '/maps/embed') return { provider: 'Google Maps', title: 'Map', src: `https://www.google.com/maps/embed${u.search}`, height: 420 };
    const q = u.searchParams.get('q') ?? p.match(/^\/maps\/(?:place|search)\/([^/]+)/)?.[1];
    return (host === 'maps.google.com' || p.startsWith('/maps')) && q ? { provider: 'Google Maps', title: 'Map', src: `https://www.google.com/maps?q=${enc(decodeURIComponent(q.replace(/\+/g, ' ')))}&output=embed`, height: 420 } : null;
  }
  if (host === 'docs.google.com') {
    m = p.match(/^\/(document|spreadsheets|presentation|forms)\/d\/(?:e\/)?([\w-]{20,})/);
    if (!m) return null;
    const tail = m[1] === 'presentation' ? 'embed' : m[1] === 'forms' ? 'viewform?embedded=true' : 'preview';
    return { provider: 'Google ' + ({ document: 'Docs', spreadsheets: 'Sheets', presentation: 'Slides', forms: 'Forms' } as Record<string, string>)[m[1]], title: 'Google ' + m[1], src: `https://docs.google.com/${m[1]}/d/${p.includes('/d/e/') ? 'e/' : ''}${m[2]}/${tail}`, height: m[1] === 'forms' ? 700 : 520 };
  }
  if (host === 'drive.google.com') {
    m = p.match(/^\/file\/d\/([\w-]{20,})/);
    return m ? { provider: 'Google Drive', title: 'Google Drive file', src: `https://drive.google.com/file/d/${m[1]}/preview`, height: 480 } : null;
  }
  if (host === 'loom.com') {
    m = p.match(/^\/(?:share|embed)\/([a-f0-9]{32})/);
    return m ? { provider: 'Loom', title: 'Loom video', src: `https://www.loom.com/embed/${m[1]}` } : null;
  }
  if (host === 'codepen.io') {
    m = p.match(/^\/([\w-]+)\/(?:pen|full|embed|details)\/(\w+)/);
    return m ? { provider: 'CodePen', title: 'CodePen', src: `https://codepen.io/${m[1]}/embed/${m[2]}?default-tab=result`, height: 420 } : null;
  }
  if (host === 'music.apple.com' || host === 'embed.music.apple.com') {
    return /^\/[a-z]{2}\/(album|playlist|song|station)\//.test(p) ? { provider: 'Apple Music', title: 'Apple Music', src: `https://embed.music.apple.com${p}${u.search}`, height: 450 } : null;
  }
  return null;
}

/** Accepts a link OR a pasted embed snippet (an <iframe>, or the <blockquote> code some sites give out). */
export function parseEmbed(input: string): Embed | null {
  const text = input.trim();
  if (!text) return null;
  if (!/[<>]/.test(text)) return fromUrl(text.split(/\s+/)[0]);
  // Embed code: collect every web address it contains, in order, and use the first one a provider recognises.
  const found = [...text.matchAll(/(?:src|href|cite|data-instgrm-permalink|data-video-id)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
  for (const f of found) { const e = fromUrl(f); if (e) return e; }
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/** The final HTML saved in the post. */
export const embedHtml = (e: Embed, caption = '', align = '') =>
  `<figure class="${`${align} embed`.trim()}"><iframe src="${esc(e.src)}" title="${esc(caption || e.title)}" loading="lazy" allowfullscreen${e.height ? ` height="${e.height}"` : ''}></iframe>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
