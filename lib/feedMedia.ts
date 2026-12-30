// What a post shows in the feed: every picture and video in its text, in order, whatever the post's format (article, quick take, photo,
// video, live, cricket, poll...). The database sends the raw <img>/<video> tags; this turns them into a simple list.
import { parseEmbed } from './embeds';
export type Media = { kind: 'image' | 'video' | 'embed'; src: string; poster?: string | null; alt?: string; secs?: number | null; provider?: string; height?: number; thumb?: string | null };
const okSrc = (s: string) => s.startsWith('/media/') || /^https:\/\//.test(s) || /^http:\/\/localhost[:/]/.test(s); // http only for local development
const ytThumb = (src: string) => { const id = src.match(/youtube-nocookie\.com\/embed\/([\w-]{11})/)?.[1]; return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null; };

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1]?.replace(/&amp;/g, '&') ?? null;

export function mediaFromTags(tags: string[] | null | undefined, cover: { id?: string | null; url?: string | null } | null, videoId?: string | null, videoSecs?: number | null): Media[] {
  const out: Media[] = [];
  const seen = new Set<string>();
  const coverUrl = cover?.url ?? (cover?.id ? `/media/${cover.id}` : null);
  for (const tag of tags ?? []) {
    if (/^<iframe\b/i.test(tag)) {
      // Embeds (YouTube, Vimeo, Instagram, X, Spotify, maps...) show in place of media. Only the known providers are accepted, and the address is rebuilt from our own list.
      const e = parseEmbed(attr(tag, 'src') ?? '');
      if (e && !seen.has(e.src)) { seen.add(e.src); out.push({ kind: 'embed', src: e.src, provider: e.provider, height: e.height, alt: e.title, thumb: ytThumb(e.src) }); }
      continue;
    }
    const isVideo = /^<video\b/i.test(tag);
    const src = attr(tag, 'src');
    if (!src || !okSrc(src) || seen.has(src)) continue;
    seen.add(src);
    if (isVideo) {
      const poster = attr(tag, 'poster') ?? (videoId && src.includes(videoId) ? coverUrl : null);
      out.push({ kind: 'video', src, poster, secs: videoId && src.includes(videoId) ? videoSecs ?? null : null });
    } else out.push({ kind: 'image', src, alt: attr(tag, 'alt') ?? '' });
  }
  // The chosen cover may not be inside the text at all: then it leads.
  const refs = (tags ?? []).join(' ');
  const covered = (cover?.id && refs.includes(cover.id)) || (videoId && refs.includes(videoId)) || (cover?.url && refs.includes(cover.url));
  if (!covered && coverUrl) out.unshift(videoId ? { kind: 'video', src: `/media/${videoId}`, poster: coverUrl, secs: videoSecs ?? null } : { kind: 'image', src: coverUrl, alt: '' });
  return out.slice(0, 10);
}
