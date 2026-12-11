import { describe, it, expect } from 'vitest';
import { checkTransition } from '../lib/workflow';

const art = (status: string, author = 'w1') => ({ author_id: author, status });
describe('workflow rules', () => {
  it('lets the author submit their own draft, but nobody else', () => {
    expect(checkTransition('submit', { id: 'w1', roles: ['writer'] }, art('draft')).ok).toBe(true);
    expect(checkTransition('submit', { id: 'w2', roles: ['writer'] }, art('draft')).ok).toBe(false);
  });
  it('allows an admin to approve and publish their own story', () => {
  const admin = { id: 'w1', roles: ['writer', 'admin'] as ('writer' | 'admin')[] };
  expect(checkTransition('approve', admin, art('review'))).toMatchObject({ ok: true });
  expect(checkTransition('publish', admin, art('approved'))).toMatchObject({ ok: true });
  const editor = { id: 'w1', roles: ['writer', 'editor', 'publisher'] as ('writer' | 'editor' | 'publisher')[] };
  expect(checkTransition('approve', editor, art('review'))).toMatchObject({ ok: false, status: 403 });
});
  it('lets an editor approve someone else’s story and a publisher publish it', () => {
    expect(checkTransition('approve', { id: 'e1', roles: ['editor'] }, art('review')).ok).toBe(true);
    expect(checkTransition('publish', { id: 'p1', roles: ['publisher'] }, art('approved')).ok).toBe(true);
  });
  it('rejects transitions from the wrong state and wrong role', () => {
    expect(checkTransition('publish', { id: 'p1', roles: ['publisher'] }, art('draft'))).toMatchObject({ status: 409 });
    expect(checkTransition('approve', { id: 'p1', roles: ['publisher'] }, art('review'))).toMatchObject({ status: 403 });
    expect(checkTransition('remove', { id: 'p1', roles: ['publisher'] }, art('published'))).toMatchObject({ status: 403 });
    expect(checkTransition('remove', { id: 'a1', roles: ['admin'] }, art('published')).ok).toBe(true);
  });
  it('rejects unknown actions', () => {
    expect(checkTransition('explode', { id: 'a1', roles: ['admin'] }, art('draft'))).toMatchObject({ status: 400 });
  });
  it('allows an admin to submit another draft and approve their own story', () => {
    expect(checkTransition('submit', { id: 'adm', roles: ['admin'] }, art('draft', 'w1')).ok).toBe(true);
    expect(checkTransition('approve', { id: 'adm', roles: ['admin'] }, art('review', 'adm'))).toMatchObject({ ok: true });
  });
});
