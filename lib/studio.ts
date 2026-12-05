import { q } from './db';
import { RULES, checkTransition } from './workflow';
import type { SessionUser } from './auth';

export type Row = { id: string; public_id: number; status: string; format: string; author_id: string; author: string; title: string | null; updated_at: string };

export const actionsFor = (u: SessionUser, a: { author_id: string; status: string }) =>
  Object.keys(RULES).filter((k) => checkTransition(k, u, a).ok);

export const canSeeAll = (u: SessionUser) => u.roles.some((r) => ['editor', 'publisher', 'admin'].includes(r));

export const studioList = (u: SessionUser) => q<Row>(
  `select a.id, a.public_id, a.status, a.format, a.author_id, a.updated_at, usr.email as author,
     (select title from article_translations t where t.article_id = a.id order by (t.lang = 'en') desc limit 1) as title
   from articles a join users usr on usr.id = a.author_id
   where a.status <> 'removed' and (a.author_id = $1 or $2)
   order by a.updated_at desc limit 60`, [u.id, canSeeAll(u)]);
