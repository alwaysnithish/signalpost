import Link from 'next/link';
import { login, register, forgot, resetPassword } from '@/app/auth/actions';

type Mode = 'login' | 'register' | 'forgot' | 'reset';
const META: Record<Mode, { title: string; button: string; action: (fd: FormData) => Promise<void> }> = {
  login: { title: 'Sign in', button: 'Sign in', action: login },
  register: { title: 'Create your account', button: 'Create account', action: register },
  forgot: { title: 'Reset your password', button: 'Send reset link', action: forgot },
  reset: { title: 'Choose a new password', button: 'Save password', action: resetPassword },
};
const input = 'mt-1 w-full rounded border border-[var(--line)] px-3 py-2';

export default function AuthForm({ mode, sp }: { mode: Mode; sp: Record<string, string | undefined> }) {
  const m = META[mode];
  return (
    <div className="glass mx-auto max-w-sm rounded-lg p-6">
      <h1 className="mb-4 text-2xl font-bold">{m.title}</h1>
      {sp.error && <p role="alert" className="mb-4 rounded border border-brand p-3">{sp.error}</p>}
      {sp.ok && <p role="status" className="mb-4 rounded bg-[var(--soft)] p-3">Password updated. Sign in with the new password.</p>}
      {sp.sent && <p role="status" className="mb-4 rounded bg-[var(--soft)] p-3">If an account exists for that email, a reset link is on its way.</p>}
      <form action={m.action} className="space-y-4">
        {mode === 'reset' && <input type="hidden" name="token" value={sp.token ?? ''} />}
        {mode === 'register' && <label className="block">Display name<input name="name" className={input} autoComplete="name" /></label>}
        {mode !== 'reset' && <label className="block">Email<input name="email" type="email" required className={input} autoComplete="email" /></label>}
        {mode !== 'forgot' && <label className="block">{mode === 'reset' ? 'New password' : 'Password'}
          <input name="password" type="password" required minLength={10} className={input} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>}
        <button className="w-full rounded bg-brand px-4 py-2 font-semibold text-[var(--bg)] hover:bg-blue-800">{m.button}</button>
      </form>
      <p className="mt-4 space-x-4 text-sm">
        {mode === 'login' && <><Link className="text-brand underline" href="/register">Create account</Link><Link className="text-brand underline" href="/forgot">Forgot password</Link></>}
        {mode !== 'login' && <Link className="text-brand underline" href="/login">Back to sign in</Link>}
      </p>
      {(mode === 'login' || mode === 'register') && (
        <a href="/api/auth/google" className="mt-6 block rounded border border-[var(--line)] px-4 py-2 text-center hover:bg-[var(--soft)]">Continue with Google</a>
      )}
    </div>
  );
}
