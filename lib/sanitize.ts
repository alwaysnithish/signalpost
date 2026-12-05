import sanitizeHtml from 'sanitize-html';

// Allowlist sanitizer. Runs on save and again on render.
// Embeds: YouTube only (privacy-enhanced host), inside a sandboxed frame.
// Video: only files uploaded to this site (/media/<id>). Other links become plain links.
export const sanitize = (html: string) => sanitizeHtml(html, {
  allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'strong', 'em', 'u', 's', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption',
    'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'code', 'pre', 'video', 'iframe'],
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
    img: ['src', 'alt', 'width', 'height', 'loading'],
    video: ['src', 'controls', 'playsinline', 'preload', 'poster', 'width', 'height'],
    iframe: ['src', 'title', 'loading', 'allowfullscreen', 'allow', 'referrerpolicy', 'width', 'height', 'sandbox'],
    figure: ['class'],
    th: ['colspan', 'rowspan'],
    td: ['colspan', 'rowspan'],
  },
  allowedClasses: { figure: ['wide', 'full', 'linkcard', ''] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedIframeHostnames: ['www.youtube-nocookie.com'],
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer nofollow' }),
    img: sanitizeHtml.simpleTransform('img', { loading: 'lazy' }),
    iframe: sanitizeHtml.simpleTransform('iframe', {
      sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups',
      loading: 'lazy',
      referrerpolicy: 'strict-origin-when-cross-origin',
    }),
    video: (_tag: string, attribs: Record<string, string>) => {
      const ok = typeof attribs.src === 'string' && /^\/media\/[0-9a-f-]{36}$/.test(attribs.src);
      return { tagName: 'video', attribs: ok ? { ...attribs, preload: 'metadata' } : {} };
    },
  },
});
