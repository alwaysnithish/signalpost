import { describe, it, expect } from 'vitest';
import { parseEmbed } from '../lib/embeds';

describe('parseEmbed', () => {
  it('reads YouTube links in every common shape', () => {
    for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ', 'https://m.youtube.com/shorts/dQw4w9WgXcQ'])
      expect(parseEmbed(u)?.src).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });
  it('reads Vimeo, Spotify, Instagram, X and Google Maps', () => {
    expect(parseEmbed('https://vimeo.com/76979871')?.src).toBe('https://player.vimeo.com/video/76979871');
    expect(parseEmbed('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc')?.src).toBe('https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');
    expect(parseEmbed('https://www.instagram.com/reel/C8abcDEfgHi/')?.src).toBe('https://www.instagram.com/reel/C8abcDEfgHi/embed/');
    expect(parseEmbed('https://x.com/someone/status/1798765432109876543')?.src).toContain('platform.twitter.com/embed/Tweet.html?id=1798765432109876543');
    expect(parseEmbed('https://www.google.com/maps/place/Charminar')?.src).toContain('output=embed');
  });
  it('pulls the address out of pasted embed code and ignores everything else in it', () => {
    const code = '<iframe width="560" src="https://player.vimeo.com/video/76979871?h=abcdef123456" onload="alert(1)"></iframe><script>evil()</script>';
    const e = parseEmbed(code)!;
    expect(e.provider).toBe('Vimeo');
    expect(e.src).not.toContain('alert');
  });
  it('reads a tweet from its blockquote embed code', () => {
    expect(parseEmbed('<blockquote class="twitter-tweet"><a href="https://twitter.com/x/status/1234567890123">post</a></blockquote>')?.provider).toBe('X (Twitter)');
  });
  it('refuses addresses from sites that are not on the list', () => {
    expect(parseEmbed('https://evil.example.com/video/1')).toBeNull();
    expect(parseEmbed('<iframe src="https://evil.example.com/x"></iframe>')).toBeNull();
    expect(parseEmbed('javascript:alert(1)')).toBeNull();
    expect(parseEmbed('')).toBeNull();
  });
});

import { cleanIntegrations } from '../lib/integrationFields';
describe('integrations', () => {
  it('accepts well-formed ids and a pasted meta tag', () => {
    const r = cleanIntegrations({ google_verification: '<meta name="google-site-verification" content="abcDEF123456abcDEF123456abcDEF1234" />', ga4: 'g-abc123xyz9' }, true);
    expect('value' in r && r.value.google_verification).toBe('abcDEF123456abcDEF123456abcDEF1234');
    expect('value' in r && r.value.ga4).toBe('G-ABC123XYZ9');
  });
  it('refuses anything that could be code', () => {
    expect('error' in cleanIntegrations({ ga4: 'G-1"><script>alert(1)</script>' }, true)).toBe(true);
    expect('error' in cleanIntegrations({ meta_pixel: '12345678; drop' }, true)).toBe(true);
  });
});
