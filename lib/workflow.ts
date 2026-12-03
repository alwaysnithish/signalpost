import { can, type Role } from './policy';

type Rule = { from: string[]; to: string; perm: string; guard?: 'author' | 'notAuthor' };
export const RULES: Record<string, Rule> = {
  submit: { from: ['draft'], to: 'review', perm: 'article.submit', guard: 'author' },
  return: { from: ['review'], to: 'draft', perm: 'article.return' },
  approve: { from: ['review'], to: 'approved', perm: 'article.approve', guard: 'notAuthor' },
  schedule: { from: ['approved'], to: 'scheduled', perm: 'article.schedule', guard: 'notAuthor' },
  publish: { from: ['approved', 'scheduled', 'failed'], to: 'published', perm: 'article.publish', guard: 'notAuthor' },
  withdraw: { from: ['published', 'corrected'], to: 'withdrawn', perm: 'article.withdraw' },
  remove: { from: ['draft', 'review', 'approved', 'scheduled', 'published', 'corrected', 'withdrawn'], to: 'removed', perm: 'article.remove' },
  reinstate: { from: ['withdrawn'], to: 'published', perm: 'article.publish', guard: 'notAuthor' },
  reopen: { from: ['withdrawn'], to: 'draft', perm: 'article.return' },
};

export type Check = { ok: true; rule: Rule } | { ok: false; status: number; error: string };

/** Pure permission + state check, used by the API and covered by unit tests. */
export function checkTransition(action: string, actor: { id: string; roles: Role[] }, art: { author_id: string; status: string }): Check {
  const rule = RULES[action];
  if (!rule) return { ok: false, status: 400, error: 'Unknown action.' };
  if (!can(actor.roles, rule.perm)) return { ok: false, status: 403, error: 'Your role cannot do this.' };
  if (rule.guard === 'author' && art.author_id !== actor.id && !actor.roles.includes('admin')) return { ok: false, status: 403, error: 'Only the author or an admin can submit this story.' };
  if (rule.guard === 'notAuthor' && art.author_id === actor.id && !actor.roles.includes('admin'))
  return { ok: false, status: 403, error: 'You cannot approve or publish your own story.' };
  if (!rule.from.includes(art.status)) return { ok: false, status: 409, error: `This story is ${art.status}; it cannot do that now.` };
  return { ok: true, rule };
}
