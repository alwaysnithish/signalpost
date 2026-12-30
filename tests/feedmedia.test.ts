import { describe, it, expect } from 'vitest';
import { mediaFromTags } from '../lib/feedMedia';

const IMG = (s: string) => `<img src="${s}" alt="a">`;
describe('mediaFromTags', () => {
  it('lists every picture and video of a post in order, whatever its format', () => {
    const m = mediaFromTags([IMG('https://x/1.webp'), '<video src="/media/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" poster="https://x/p.jpg"></video>', IMG('https://x/2.webp')], null);
    expect(m.map((x) => x.kind)).toEqual(['image', 'video', 'image']);
    expect(m[1].poster).toBe('https://x/p.jpg');
  });
  it('does not repeat the cover when it is already inside the text', () => {
    const m = mediaFromTags([IMG('/media/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')], { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' });
    expect(m).toHaveLength(1);
  });
  it('leads with a cover that is not in the text', () => {
    const m = mediaFromTags([IMG('https://x/1.webp')], { url: 'https://x/cover.webp' });
    expect(m.map((x) => x.src)).toEqual(['https://x/cover.webp', 'https://x/1.webp']);
  });
  it('turns a video cover into a playable video with its thumbnail and length', () => {
    const m = mediaFromTags([], { id: 'cccccccc-cccc-cccc-cccc-cccccccccccc', url: 'https://x/poster.jpg' }, 'dddddddd-dddd-dddd-dddd-dddddddddddd', 42);
    expect(m[0]).toMatchObject({ kind: 'video', src: '/media/dddddddd-dddd-dddd-dddd-dddddddddddd', poster: 'https://x/poster.jpg', secs: 42 });
  });
  it('caps a very long list at ten and ignores empty tags', () => {
    const many = Array.from({ length: 14 }, (_, i) => IMG(`https://x/${i}.webp`));
    expect(mediaFromTags([...many, '<img alt="no src">'], null)).toHaveLength(10);
  });
});

describe('embeds in the feed', () => {
  it('shows a YouTube embed as media with its thumbnail, and keeps pictures in order', () => {
    const m = mediaFromTags(['<img src="https://x/1.webp" alt="">', '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="t"></iframe>'], null);
    expect(m.map((x) => x.kind)).toEqual(['image', 'embed']);
    expect(m[1]).toMatchObject({ provider: 'YouTube', thumb: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg' });
  });
  it('refuses iframes from sites that are not on the list and unsafe picture addresses', () => {
    expect(mediaFromTags(['<iframe src="https://evil.example.com/x"></iframe>', '<img src="javascript:alert(1)">', '<img src="data:text/html,x">'], null)).toEqual([]);
  });
});
