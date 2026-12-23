import { describe, it, expect } from 'vitest';
import { safeEvidenceKey } from '../lib/storage';
import { validateSlug } from '../lib/slug';
import { TASKS } from '../lib/ai';

describe('step 3 helpers', () => {
  it('only accepts generated evidence keys', () => {
    expect(safeEvidenceKey('0123456789abcdef0123456789abcdef.pdf')).toBe(true);
    expect(safeEvidenceKey('../../etc/passwd')).toBe(false);
    expect(safeEvidenceKey('abc.gif')).toBe(false);
  });
  it('reserves the new top-level routes', () => {
    for (const s of ['account', 'studio', 'media', 'short-links', 'verify-email', 'forgot', 'reset']) expect(validateSlug(s)).not.toBeNull();
  });
  it('AI tasks are a fixed allowlist', () => {
    expect(Object.keys(TASKS).sort()).toEqual(['headline', 'summary', 'translate_te']);
  });
});

import { can } from '../lib/policy';
describe('admin permissions', () => {
  it('admin can do everything staff can, and more', () => {
    for (const a of ['article.approve', 'article.publish', 'article.remove', 'category.manage', 'moderation', 'settings', 'live.manage']) expect(can(['admin'], a)).toBe(true);
  });
});
