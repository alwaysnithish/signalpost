import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { TASKS, geminiDraft } from '@/lib/ai';

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!u.roles.some((r) => ['writer', 'editor', 'admin'].includes(r))) return NextResponse.json({ error: 'Your role cannot use the assistant.' }, { status: 403 });
  const b = await req.json().catch(() => null);
  const text = String(b?.text ?? '').trim();
  if (!b || !(b.task in TASKS) || !text || text.length > 4000) return NextResponse.json({ error: 'Send a task and up to 4000 characters of text.' }, { status: 400 });
  const s = await q<{ key: string; value: unknown }>("select key, value from settings where key in ('ai_enabled','ai_model')");
  const enabled = s.find((x) => x.key === 'ai_enabled')?.value === true;
  const model = String(s.find((x) => x.key === 'ai_model')?.value ?? 'gemini-2.5-flash-lite');
  if (!enabled || !process.env.GEMINI_API_KEY) return NextResponse.json({ error: 'The AI assistant is off. An administrator must add the key and turn it on.' }, { status: 503 });
  if (!(await allow(`ai:${u.id}`, 20, 3600))) return NextResponse.json({ error: 'Assistant limit reached for now. Try later.' }, { status: 429 });
  await q('insert into ai_usage(user_id, task) values ($1::uuid, $2)', [u.id, b.task]);
  try {
    const draft = await geminiDraft(TASKS[b.task] + text, model);
    return NextResponse.json({ draft });
  } catch {
    return NextResponse.json({ error: 'The assistant could not answer right now. Try again later.' }, { status: 502 });
  }
}
