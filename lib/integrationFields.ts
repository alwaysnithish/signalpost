// Pure definitions, safe to import from browser code (no database here).

export type Integrations = {
  google_verification?: string;
  bing_verification?: string;
  ga4?: string;
  gtm?: string;
  meta_pixel?: string;
  clarity?: string;
  consent?: boolean;
};

function extractMetaContent(raw: string): string {
  const lower = raw.toLowerCase();
  const index = lower.indexOf('content');

  if (index === -1) return raw.trim();

  const equals = raw.indexOf('=', index + 7);
  if (equals === -1) return raw.trim();

  const value = raw.slice(equals + 1).trim();
  const quote = value[0];

  if (quote !== '"' && quote !== "'") return raw.trim();

  const end = value.indexOf(quote, 1);
  if (end === -1) return raw.trim();

  return value.slice(1, end).trim();
}

export const FIELDS: {
  key: Exclude<keyof Integrations, 'consent'>;
  label: string;
  hint: string;
  help: string;
  clean: (raw: string) => string | null;
}[] = [
  {
    key: 'google_verification',
    label: 'Google Search Console',
    hint: 'Paste the HTML tag or just the code',
    help: 'Search Console > Add property > URL prefix > HTML tag. Paste the whole meta tag or only the content value.',
    clean: (r) => {
      const t = extractMetaContent(r);
      return /^[A-Za-z0-9_-]{20,100}$/.test(t) ? t : null;
    },
  },
  {
    key: 'bing_verification',
    label: 'Bing Webmaster Tools',
    hint: '32-character code',
    help: 'Bing Webmaster > Add site > HTML Meta Tag. Paste the msvalidate.01 content value.',
    clean: (r) => {
      const t = extractMetaContent(r).toUpperCase();
      return /^[A-F0-9]{32}$/.test(t) ? t : null;
    },
  },
  {
    key: 'ga4',
    label: 'Google Analytics 4',
    hint: 'G-XXXXXXXXXX',
    help: 'Analytics > Admin > Data streams > your web stream > Measurement ID.',
    clean: (r) => {
      const t = r.trim().toUpperCase();
      return /^G-[A-Z0-9]{6,14}$/.test(t) ? t : null;
    },
  },
  {
    key: 'gtm',
    label: 'Google Tag Manager',
    hint: 'GTM-XXXXXXX',
    help: 'Only if you use Tag Manager. Do not add Analytics here as well, or visits are counted twice.',
    clean: (r) => {
      const t = r.trim().toUpperCase();
      return /^GTM-[A-Z0-9]{4,10}$/.test(t) ? t : null;
    },
  },
  {
    key: 'meta_pixel',
    label: 'Meta (Facebook) Pixel',
    hint: 'Pixel ID, digits only',
    help: 'Meta Events Manager > Data sources > your pixel > ID.',
    clean: (r) => {
      const t = r.trim();
      return /^\d{8,20}$/.test(t) ? t : null;
    },
  },
  {
    key: 'clarity',
    label: 'Microsoft Clarity',
    hint: 'Project ID',
    help: 'Clarity > Settings > Overview > Project ID.',
    clean: (r) => {
      const t = r.trim().toLowerCase();
      return /^[a-z0-9]{8,14}$/.test(t) ? t : null;
    },
  },
];

export function cleanIntegrations(
  input: Record<string, string>,
  consent: boolean,
): { value: Integrations } | { error: string } {
  const value: Integrations = { consent };

  for (const f of FIELDS) {
    const raw = (input[f.key] ?? '').trim();
    if (!raw) continue;

    const cleaned = f.clean(raw);
    if (!cleaned) {
      return {
        error: `${f.label}: that does not look right. ${f.hint}.`,
      };
    }

    value[f.key] = cleaned;
  }

  return { value };
}
