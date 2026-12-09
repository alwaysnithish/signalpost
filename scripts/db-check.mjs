// npm run db:check : step-by-step check of how this computer reaches the database, with a plain-language answer.
import dns from 'node:dns/promises';
import net from 'node:net';
import { loadEnv, proxyFor, hidePassword, explain, connect } from './dbclient.mjs';

loadEnv();
const ok = (m) => console.log('  \u2713', m), bad = (m) => console.log('  \u2717', m), note = (m) => console.log('   ', m);
console.log('Database check\n');
console.log(`Node ${process.version}`);
const url = process.env.DATABASE_URL;
if (!url) { bad('DATABASE_URL is not set. Add it to .env.local (copy it from the Neon dashboard).'); process.exit(1); }
const socketUrl = /[?&]host=\//.test(url);
let u; try { u = new URL(url); } catch { if (!socketUrl) { bad('DATABASE_URL is not a valid address. It should look like postgresql://user:password@host/dbname?sslmode=require'); process.exit(1); } }
ok(u ? `DATABASE_URL is set (host ${u.hostname}, database ${u.pathname.slice(1)})` : 'DATABASE_URL is set (a local socket)');
const local = socketUrl || ['localhost', '127.0.0.1', '::1'].includes(u.hostname) || !!u.searchParams.get('host')?.startsWith('/');
const proxy = local ? null : proxyFor(u.hostname);
if (local) ok('The database is on this computer, so no proxy is needed.');
else if (proxy) { ok(`A proxy is configured: ${hidePassword(proxy)}`); if (process.env.NO_PROXY || process.env.no_proxy) note(`NO_PROXY=${process.env.NO_PROXY ?? process.env.no_proxy}`); }
else { note('No proxy is configured (HTTPS_PROXY / HTTP_PROXY are empty). If this network needs one, set it, for example:'); note('  HTTPS_PROXY=http://proxy.example:3128 npm run dev'); }
if (process.env.NODE_EXTRA_CA_CERTS) ok(`Extra CA certificates: ${process.env.NODE_EXTRA_CA_CERTS}`);

if (!local) {
  if (proxy) {
    const p = new URL(proxy); const port = Number(p.port || 80);
    const reach = await new Promise((res) => { const s = net.connect({ host: p.hostname, port, timeout: 5000 }, () => { s.destroy(); res(null); }); s.on('error', (e) => res(e)); s.on('timeout', () => { s.destroy(); res(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })); }); });
    if (reach) { bad(`Cannot reach the proxy at ${p.hostname}:${port} (${reach.code ?? reach.message}). Check HTTPS_PROXY.`); process.exit(1); }
    ok(`The proxy answers at ${p.hostname}:${port}`);
  } else {
    try { const a = await dns.lookup(u.hostname); ok(`This computer can look up ${u.hostname} (${a.address})`); }
    catch (e) { bad(`This computer cannot look up ${u.hostname} (${e.code}). ${explain(e, null)}`); process.exit(1); }
  }
}
const t0 = Date.now();
try {
  const c = await connect(); const r = await c.query('select current_database() as db, version() as v'); await c.end();
  ok(`Connected through the ${c.info.driver === 'neon' ? 'Neon WebSocket' + (c.info.proxy ? ' via the proxy' : '') : 'Postgres'} driver in ${Date.now() - t0} ms`);
  ok(`Database "${r.rows[0].db}" answered`);
  const t = await (async () => { const c2 = await connect(); try { return (await c2.query("select count(*)::int as n from information_schema.tables where table_schema = 'public'")).rows[0].n; } finally { await c2.end(); } })();
  if (t === 0) { bad('Connected, but the database has no tables yet. Run: npm run db:migrate && npm run db:seed'); process.exit(2); }
  ok(`${t} tables found. The database is ready.`);
} catch (e) { bad(`Could not connect: ${explain(e, proxy)}`); note(`(${e.code ?? e.message})`); process.exit(1); }
