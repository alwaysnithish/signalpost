import sanitizeHtml from 'sanitize-html';

// SVG can carry scripts, event handlers and external loads. This keeps only drawing elements and presentation
// attributes, and drops everything else (script, foreignObject, <use> to other files, on* handlers, javascript: links, CSS url()).
const TAGS = ['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'title', 'desc',
  'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern', 'symbol'];
const ATTRS = ['viewBox', 'width', 'height', 'xmlns', 'd', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'points', 'transform',
  'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-opacity', 'opacity',
  'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'id', 'clip-path', 'mask', 'font-family', 'font-size', 'font-weight',
  'text-anchor', 'dominant-baseline', 'preserveAspectRatio', 'patternUnits', 'clipPathUnits', 'maskUnits', 'role', 'aria-label'];

export function sanitizeSvg(src: string): string | null {
  const text = src.replace(/^\uFEFF/, '');
  if (!/<svg[\s>]/i.test(text) || text.length > 1_000_000) return null;
  const out = sanitizeHtml(text, {
    allowedTags: TAGS,
    allowedAttributes: { '*': ATTRS },
    allowedSchemes: [], allowProtocolRelative: false,
    parser: { xmlMode: true, lowerCaseTags: false, lowerCaseAttributeNames: false },
    transformTags: {
      '*': (tag: string, attribs: Record<string, string>) => {
        const safe: Record<string, string> = {};
        for (const [k, v] of Object.entries(attribs)) {
          if (/url\s*\(|javascript:|data:|expression\s*\(/i.test(v)) { if (!/^url\(#[\w-]+\)$/.test(v.trim())) continue; } // only in-document references
          safe[k] = v;
        }
        return { tagName: tag, attribs: safe };
      },
    },
  });
  if (!/<svg[\s>]/i.test(out)) return null;
  return out.includes('xmlns=') ? out : out.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
}
