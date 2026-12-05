import { q } from './db';
export const audit = (actor: string | null, action: string, target?: string, meta?: object) =>
  q('insert into audit_logs(actor_id,action,target,meta) values($1,$2,$3,$4)', [actor, action, target ?? null, meta ? JSON.stringify(meta) : null]);
