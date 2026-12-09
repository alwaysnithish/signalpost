import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";
import { chooseDriver, explainDbError, proxyFor } from "./dbConfig";

// One place that decides how the app reaches the database:
//   - DATABASE_URL points at this machine (or DB_DRIVER=pg): the ordinary Postgres driver. Handy for a local database.
//   - Otherwise Neon's driver. If HTTPS_PROXY / HTTP_PROXY is set (a school or office network), its WebSocket goes
//     through that proxy, because Node does not use proxy settings by itself. Without a proxy nothing changes.
type PoolLike = { query: (text: string, params?: any[]) => Promise<{ rows: any[] }>; on?: (e: string, f: (err: Error) => void) => unknown };
let pool: Promise<PoolLike> | null = null;
let info: { driver: "pg" | "neon"; proxy: string | null } = { driver: "neon", proxy: null };

const hidePassword = (p: string | null) => (p ? p.replace(/\/\/[^@/]*@/, "//***@") : null);

async function create(): Promise<PoolLike> {
  const cs = process.env.DATABASE_URL;
  if (!cs) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  const driver = chooseDriver(cs);
  info = { driver, proxy: null };
  let p: PoolLike;
  if (driver === "pg") {
    const pg = (await import("pg")).default;
    p = new pg.Pool({ connectionString: cs, connectionTimeoutMillis: 10000 }) as unknown as PoolLike;
  } else {
    if (process.env.NEON_WS_PROXY) { // only for a self-hosted Neon proxy
      neonConfig.wsProxy = () => process.env.NEON_WS_PROXY!;
      neonConfig.useSecureWebSocket = process.env.NEON_SECURE_WS !== "false";
      neonConfig.pipelineConnect = false;
    }
    const proxy = proxyFor(new URL(cs).hostname);
    if (proxy) {
      const { default: WS } = await import("ws");
      const { HttpsProxyAgent } = await import("https-proxy-agent");
      const agent = new HttpsProxyAgent(proxy);
      neonConfig.webSocketConstructor = class extends (WS as any) {
        constructor(address: string, protocols?: string | string[]) { super(address, protocols, { agent }); }
      } as any;
      info.proxy = hidePassword(proxy);
    }
    p = new NeonPool({ connectionString: cs, connectionTimeoutMillis: 10000 }) as unknown as PoolLike;
  }
  p.on?.("error", () => {}); // an idle connection dropping must not crash the server; the next query reconnects
  return p;
}

let lastLog = 0;
function report(err: unknown) {
  if (Date.now() - lastLog < 30000) return; // one line every 30 seconds, not one per query
  lastLog = Date.now();
  const e = err as { code?: string; message?: string };
  console.error(`[db] ${explainDbError(err, info.proxy)}${info.proxy ? ` (via proxy ${info.proxy})` : ""} [${e?.code ?? e?.message ?? "error"}]`);
}

export const q = async <T = any>(text: string, params: any[] = []): Promise<T[]> => {
  try {
    const p = await (pool ??= create().catch((e) => { pool = null; throw e; }));
    return (await p.query(text, params)).rows as T[];
  } catch (err) { report(err); throw err; }
};

/** Which driver and proxy are in use (the proxy password is hidden). For the health check. */
export const dbInfo = async () => { await (pool ??= create().catch((e) => { pool = null; throw e; })).catch(() => {}); return info; };
