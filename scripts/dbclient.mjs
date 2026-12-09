// Database connection for the command-line scripts. Mirrors lib/db.ts (keep them in step):
//   no proxy, or a database on this machine -> ordinary Postgres connection
//   HTTPS_PROXY / HTTP_PROXY set            -> Neon's WebSocket connection, tunnelled through the proxy
import fs from 'node:fs';

export function loadEnv() {
  for (const f of ['.env.local', '.env']) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
}

export function proxyFor(host, env = process.env) {
  const pick = (...n) => n.map((k) => env[k]?.trim()).find(Boolean) ?? null;
  const proxy = pick('HTTPS_PROXY', 'https_proxy', 'ALL_PROXY', 'all_proxy', 'HTTP_PROXY', 'http_proxy');
  if (!proxy) return null;
  const rules = (pick('NO_PROXY', 'no_proxy') ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const h = host.toLowerCase();
  for (const r of rules) { if (r === '*') return null; const bare = r.replace(/^\*?\./, '').replace(/:\d+$/, ''); if (h === bare || h.endsWith('.' + bare)) return null; }
  return /^[a-z]+:\/\//i.test(proxy) ? proxy : `http://${proxy}`;
}
export const hidePassword = (p) => (p ? p.replace(/\/\/[^@/]*@/, '//***@') : null);
const isLocal = (u) => !u || ['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname.toLowerCase()) || !!u.searchParams.get('host')?.startsWith('/');

export function explain(err, proxy) {
  const msg = `${err?.message ?? ''} ${err?.cause?.message ?? ''}`;
  const code = err?.code ?? err?.cause?.code ?? msg.match(/\b(ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ECONNRESET)\b/)?.[1] ?? '';
  if (/password authentication failed/i.test(msg)) return 'The database refused the user name or password. Copy DATABASE_URL again from the Neon dashboard.';
  if (/self[- ]signed|unable to verify|certificate/i.test(msg) || code === 'SELF_SIGNED_CERT_IN_CHAIN' || code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') return 'The proxy is re-signing HTTPS traffic with its own certificate. Ask for the proxy CA file and run with NODE_EXTRA_CA_CERTS=/path/to/ca.pem.';
  if (/\b407\b|proxy authentication/i.test(msg)) return 'The proxy wants a login. Use HTTPS_PROXY=http://user:password@host:port (URL-encode special characters in the password).';
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return proxy ? 'The proxy address could not be found. Check HTTPS_PROXY.' : 'This network cannot look up the database name. Set HTTPS_PROXY to your network proxy, e.g. HTTPS_PROXY=http://proxy.example:3128.';
  if (code === 'ECONNREFUSED') return proxy ? 'The proxy refused the connection. Check the host and port in HTTPS_PROXY.' : 'Nothing is listening at the database address.';
  if (code === 'ETIMEDOUT' || /timeout|timed out/i.test(msg)) return proxy ? 'The proxy did not answer in time, or it blocks this host. Ask for *.neon.tech to be allowed on port 443.' : 'The connection timed out. This network probably blocks the database port. Set HTTPS_PROXY to your network proxy.';
  if (/403|forbidden/i.test(msg)) return 'The proxy blocked this address. Ask for *.neon.tech to be allowed on port 443.';
  return 'Could not reach the database. Run "npm run db:check" for a step-by-step check.';
}

/** Returns { query, end, info } on one dedicated connection (so begin/commit/rollback work). */
export async function connect() {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('DATABASE_URL is not set. Put it in .env.local.'); process.exit(1); }
  const socketUrl = /[?&]host=\//.test(url); // postgresql://user@/db?host=/var/run/postgresql (a local socket)
  const u = socketUrl ? null : new URL(url);
  const forced = process.env.DB_DRIVER?.toLowerCase();
  const proxy = socketUrl || isLocal(u) ? null : proxyFor(u.hostname);
  const useNeon = forced === 'neon' || (forced !== 'pg' && !!proxy);
  if (!useNeon) {
    const pg = (await import('pg')).default;
    const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10000 });
    await c.connect();
    return { query: (...a) => c.query(...a), end: () => c.end(), info: { driver: 'pg', proxy: null } };
  }
  const { Pool, neonConfig } = await import('@neondatabase/serverless');
  if (process.env.NEON_WS_PROXY) { neonConfig.wsProxy = () => process.env.NEON_WS_PROXY; neonConfig.useSecureWebSocket = process.env.NEON_SECURE_WS !== 'false'; neonConfig.pipelineConnect = false; }
  if (proxy) {
    const { default: WS } = await import('ws');
    const { HttpsProxyAgent } = await import('https-proxy-agent');
    const agent = new HttpsProxyAgent(proxy);
    neonConfig.webSocketConstructor = class extends WS { constructor(a, p) { super(a, p, { agent }); } };
  }
  const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 10000 });
  pool.on('error', () => {});
  const client = await pool.connect();
  return { query: (...a) => client.query(...a), end: async () => { client.release(); await pool.end(); }, info: { driver: 'neon', proxy: hidePassword(proxy) } };
}
