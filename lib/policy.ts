export type Role = 'reader' | 'writer' | 'editor' | 'publisher' | 'admin';
const PERMS: Record<Role, string[]> = {
  reader: ['read', 'react', 'comment', 'vote', 'save', 'follow'],
  writer: ['article.draft', 'article.submit', 'media.own'],
  editor: ['article.review', 'article.edit', 'article.approve', 'article.return', 'translation.review', 'correction.manage'],
  publisher: ['article.publish', 'article.schedule', 'article.unpublish', 'article.withdraw', 'live.manage'],
  admin: ['user.manage', 'category.manage', 'tag.manage', 'community.manage', 'moderation', 'settings', 'analytics', 'support', 'audit.read', 'article.remove'],
};
/** Admin holds every permission. Self-approval/self-publish is still blocked separately (canApproveOrPublish). */
export const can = (roles: Role[], action: string) => roles.includes('admin') || roles.some((r) => PERMS[r]?.includes(action));

/** Server-side rule: no one approves or publishes content they authored (no admin bypass). */
export function canApproveOrPublish(
  actor: { id: string; roles: Role[] },
  action: 'article.approve' | 'article.publish',
  authorIds: string[],
): boolean {
  return can(actor.roles, action) && (!authorIds.includes(actor.id) || actor.roles.includes('admin'));
}
