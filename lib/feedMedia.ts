// What a post shows in the feed: every picture and video in its text, in order, whatever the post's format (article, quick take, photo,
// video, live, cricket, poll...). The database sends the raw <img>/<video> tags; this turns them into a simple list.
export type Media = { kind: 'image' | 'video'; src: string; poster?: string | null; alt?: string; secs?: number | null };

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1]?.replace(/&amp;/g, '&') ?? null;

export function mediaFromTags(tags: string[] | null | undefined, cover: { id?: string | null; url?: string | null } | null, videoId?: string | null, videoSecs?: number | null): Media[] {
  const out: Media[] = [];
  const seen = new Set<string>();
  const coverUrl = cover?.url ?? (cover?.id ? `/media/${cover.id}` : null);
  for (const tag of tags ?? []) {
    const isVideo = /^<video\b/i.test(tag);
    const src = attr(tag, 'src');
    if (!src || seen.has(src)) continue;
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
