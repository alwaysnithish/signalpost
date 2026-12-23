import sanitizeHtml from 'sanitize-html';
import { isS3Url, rewriteUploadUrls } from './s3url';
import { EMBED_HOSTS } from './embeds';

// Allowlist sanitizer. Runs on save and again on render.
// Embeds: only the providers listed in lib/embeds.ts (YouTube privacy host, Vimeo, Instagram, X, Spotify, Google Maps and so on), inside a sandboxed frame.
// Video: only files uploaded to this site (/media/<id> or our own storage bucket). Other links become plain links.
export const sanitize = (html: string) => sanitizeHtml(rewriteUploadUrls(html), {
  allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'strong', 'em', 'u', 's', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption',
    'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'code', 'pre', 'video', 'iframe'],
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
    img: ['src', 'alt', 'width', 'height', 'loading'],
    video: ['src', 'controls', 'playsinline', 'preload', 'poster', 'width', 'height', 'controlslist', 'disablepictureinpicture', 'disableremoteplayback'],
    iframe: ['src', 'title', 'loading', 'allowfullscreen', 'allow', 'referrerpolicy', 'width', 'height', 'sandbox'],
    figure: ['class', 'data-poll-id'],
    th: ['colspan', 'rowspan'],
    td: ['colspan', 'rowspan'],
  },
  allowedClasses: { figure: ['wide', 'full', 'linkcard', 'doc', 'embed', 'poll', ''] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedIframeHostnames: EMBED_HOSTS,
  transformTags: {
    // A poll block is only kept when it points at a real-looking poll id.
    figure: (tag, attribs) => { const a = { ...attribs }; if (a['data-poll-id'] && !/^[0-9a-f-]{36}$/i.test(a['data-poll-id'])) delete a['data-poll-id']; return { tagName: tag, attribs: a }; },
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer nofollow' }),
    img: sanitizeHtml.simpleTransform('img', { loading: 'lazy' }),
    iframe: sanitizeHtml.simpleTransform('iframe', {
      sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-forms',
      allow: 'fullscreen; encrypted-media; picture-in-picture; clipboard-write',
      loading: 'lazy',
      referrerpolicy: 'strict-origin-when-cross-origin',
    }),
    video: (_tag: string, attribs: Record<string, string>) => {
      const ok = typeof attribs.src === 'string' && (/^\/media\/[0-9a-f-]{36}$/.test(attribs.src) || isS3Url(attribs.src));
      if (!ok) return { tagName: 'video', attribs: {} };
      const poster = /^\/media\/[0-9a-f-]{36}(\?w=\d{3,4})?$/.test(attribs.poster ?? '') || isS3Url(attribs.poster) ? attribs.poster : undefined;
      const a: Record<string, string> = { ...attribs, preload: 'metadata', controlslist: 'nodownload noremoteplayback', disablepictureinpicture: '', disableremoteplayback: '' };
      if (poster) a.poster = poster; else delete a.poster;
      return { tagName: 'video', attribs: a };
    },
  },
});
