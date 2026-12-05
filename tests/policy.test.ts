import { describe, it, expect } from 'vitest';
import { can, canApproveOrPublish } from '../lib/policy';

describe('policy', () => {
  it('blocks self-approval and self-publish even for multi-role users', () => {
    const actor = { id: 'u1', roles: ['writer', 'editor', 'publisher'] as ('writer' | 'editor' | 'publisher')[] };
    expect(canApproveOrPublish(actor, 'article.approve', ['u1'])).toBe(false);
    expect(canApproveOrPublish(actor, 'article.publish', ['u1'])).toBe(false);
    expect(canApproveOrPublish(actor, 'article.approve', ['u2'])).toBe(true);
  });
  it('writers cannot approve or publish', () => {
    expect(can(['writer'], 'article.approve')).toBe(false);
    expect(can(['writer'], 'article.publish')).toBe(false);
  });
});
