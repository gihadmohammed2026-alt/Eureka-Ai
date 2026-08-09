'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { getSupabase, isSupabaseConfigured, isAllowedEmail } from '@/lib/supabase';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.47a5.54 5.54 0 0 1-2.4 3.64v3h3.88c2.27-2.09 3.57-5.17 3.57-8.83Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3c-1.08.72-2.46 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.26a12 12 0 0 0 0 10.78l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.61l4.01 3.1C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  );
}

type Mode = 'signin' | 'register';

export default function LoginPage() {
  const [oauthError, setOauthError] = React.useState<string | null>(null);
  const [signingIn, setSigningIn] = React.useState(false);

  const [mode, setMode] = React.useState<Mode>('signin');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [formLoading, setFormLoading] = React.useState(false);
  const [registerSuccess, setRegisterSuccess] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setOauthError(params.get('error'));
  }, []);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    const supabase = getSupabase();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setFormError(null);
    setRegisterSuccess(false);
  };

  const handleEmailAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!isAllowedEmail(email)) {
      setFormError('Only @eureka-digital.co.uk email addresses are allowed.');
      return;
    }
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setFormLoading(true);
    try {
      const supabase = getSupabase();
      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) { setFormError(error.message); return; }
        if (!data.session) {
          setRegisterSuccess(true);
          return;
        }
        window.location.href = '/';
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) { setFormError(error.message); return; }
        if (!isAllowedEmail(data.user?.email)) {
          await supabase.auth.signOut();
          setFormError('That account is not a @eureka-digital.co.uk address.');
          return;
        }
        window.location.href = '/';
      }
    } finally {
      setFormLoading(false);
    }
  };

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-center">
        <p className="max-w-sm text-sm text-muted-foreground">
          Login is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable it.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-5 rounded-lg border border-border bg-card p-8 shadow-sm">
        <div className="text-center">
          <img src="/brand/reeka-logo.png" alt="Reeka AI" className="mx-auto h-12 w-12 rounded-md object-contain" />
          <h1 className="mt-3 text-xl font-semibold">Sign in to Reeka AI</h1>
          <p className="mt-1 text-sm text-muted-foreground">Restricted to Eureka Digital accounts.</p>
        </div>

        {oauthError === 'domain' && (
          <p className="rounded-md bg-destructive/10 p-3 text-center text-sm text-destructive">
            That Google account isn&apos;t a @eureka-digital.co.uk address.
          </p>
        )}
        {oauthError === 'auth' && (
          <p className="rounded-md bg-destructive/10 p-3 text-center text-sm text-destructive">Sign-in failed. Please try again.</p>
        )}

        <Button onClick={handleGoogleSignIn} disabled={signingIn} variant="outline" className="w-full gap-2">
          <GoogleIcon />
          {signingIn ? 'Redirecting…' : 'Continue with Google'}
        </Button>

        <div className="flex items-center gap-3 text-[11px] uppercase text-muted-foreground">
          <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-md border bg-background p-1 text-sm">
          <button type="button" onClick={() => switchMode('signin')} className={cn('rounded px-3 py-1.5 font-medium transition-colors', mode === 'signin' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground')}>
            Sign in
          </button>
          <button type="button" onClick={() => switchMode('register')} className={cn('rounded px-3 py-1.5 font-medium transition-colors', mode === 'register' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground')}>
            Create account
          </button>
        </div>

        {registerSuccess ? (
          <p className="rounded-md bg-success/10 p-3 text-center text-sm text-success">
            Check your inbox at {email} to confirm your account before signing in.
          </p>
        ) : (
          <form onSubmit={handleEmailAuth} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Work email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@eureka-digital.co.uk" required autoComplete="email" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Password</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" required autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
            </div>
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Confirm password</label>
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repeat password" required autoComplete="new-password" />
              </div>
            )}
            {formError && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{formError}</p>}
            <Button type="submit" disabled={formLoading} className="w-full">
              {formLoading ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
