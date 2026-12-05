import { describe, it, expect } from 'vitest';
import { normalizeSlug, validateSlug } from '../lib/slug';

describe('slugs', () => {
  it('rejects numeric-only slugs, including Telugu digits', () => {
    expect(validateSlug('778')).not.toBeNull();
    expect(validateSlug('౧౨౩')).not.toBeNull();
  });
  it('rejects reserved and category slugs', () => {
    expect(validateSlug('live')).not.toBeNull();
    expect(validateSlug('sports', ['sports'])).not.toBeNull();
  });
  it('accepts English and Telugu slugs and keeps combining marks', () => {
    expect(validateSlug('budget-2026-explained')).toBeNull();
    const te = normalizeSlug('తెలంగాణ బడ్జెట్');
    expect(te).toBe('తెలంగాణ-బడ్జెట్');
    expect(validateSlug(te)).toBeNull();
  });
});
