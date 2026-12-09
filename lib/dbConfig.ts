// Pure helpers that decide how the app reaches the database. No network code here, so they are easy to test.

/** The proxy to use for a host (from HTTPS_PROXY / HTTP_PROXY / ALL_PROXY, either case), or null for a direct connection. NO_PROXY is honoured. */
export function proxyFor(host: string, env: Record<string, string | undefined> = process.env): string | null {
  const pick = (...names: string[]) => names.map((n) => env[n]?.trim()).find(Boolean) ?? null;
  const proxy = pick('HTTPS_PROXY', 'https_proxy', 'ALL_PROXY', 'all_proxy', 'HTTP_PROXY', 'http_proxy');
  if (!proxy) return null;
  const rules = (pick('NO_PROXY', 'no_proxy') ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const h = host.toLowerCase();
  for (const r of rules) {
    if (r === '*') return null;
    const bare = r.replace(/^\*?\./, '').replace(/:\d+$/, '');
    if (h === bare || h.endsWith('.' + bare)) return null;
  }
  return /^[a-z]+:\/\//i.test(proxy) ? proxy : `http://${proxy}`;
}

export const isLocalHost = (host: string) => ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host.toLowerCase()) || host.startsWith('/');

export type Driver = 'pg' | 'neon';
/** DB_DRIVER=pg|neon forces a choice. Otherwise: a database on this machine uses the ordinary Postgres driver, anything else uses Neon's. */
export function chooseDriver(databaseUrl: string, env: Record<string, string | undefined> = process.env): Driver {
  const forced = env.DB_DRIVER?.toLowerCase();
  if (forced === 'pg' || forced === 'neon') return forced;
  try {
    const u = new URL(databaseUrl);
    const unixSocket = u.searchParams.get('host')?.startsWith('/');
    return isLocalHost(u.hostname) || unixSocket ? 'pg' : 'neon';
  } catch {
    // postgresql://user@/db?host=/var/run/postgresql (a local socket) is not a URL Node can parse
    return /[?&]host=\//.test(databaseUrl) ? 'pg' : 'neon';
  }
}

/** A short, plain explanation for the errors people actually hit. */
export function explainDbError(err: unknown, proxy?: string | null): string {
  const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const msg = `${e?.message ?? ''} ${e?.cause?.message ?? ''}`;
  // Some drivers put the code only in the message ("connect ECONNREFUSED 127.0.0.1:3128").
  const code = e?.code ?? e?.cause?.code ?? msg.match(/\b(ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ECONNRESET)\b/)?.[1] ?? '';
  if (/password authentication failed/i.test(msg)) return 'The database refused the user name or password. Copy DATABASE_URL again from the Neon dashboard.';
  if (/self[- ]signed|unable to verify|certificate/i.test(msg) || code === 'SELF_SIGNED_CERT_IN_CHAIN' || code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE')
    return 'The proxy is re-signing HTTPS traffic with its own certificate. Ask for the proxy CA file and start with NODE_EXTRA_CA_CERTS=/path/to/ca.pem.';
  if (/\b407\b|proxy authentication/i.test(msg)) return 'The proxy wants a login. Use HTTPS_PROXY=http://user:password@host:port (URL-encode special characters in the password).';
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return proxy ? 'The proxy address could not be found. Check HTTPS_PROXY.' : 'This network cannot look up the database name. Set HTTPS_PROXY to your network proxy, e.g. HTTPS_PROXY=http://proxy.example:3128.';
  if (code === 'ECONNREFUSED') return proxy ? 'The proxy refused the connection. Check the proxy host and port in HTTPS_PROXY.' : 'Nothing is listening at the database address. For a local database, start Postgres.';
  if (code === 'ETIMEDOUT' || /timeout|timed out/i.test(msg)) return proxy ? 'The proxy did not answer in time, or it blocks this host. Ask for the Neon host (*.neon.tech) to be allowed on port 443.' : 'The connection timed out. This network probably blocks the database. Set HTTPS_PROXY to your network proxy.';
  if (/403|forbidden/i.test(msg)) return 'The proxy blocked this address. Ask for *.neon.tech to be allowed on port 443.';
  return 'Could not reach the database. Run "npm run db:check" for a step-by-step check.';
}
