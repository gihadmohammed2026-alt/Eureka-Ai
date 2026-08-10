'use client';

import * as React from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isAllowedEmail } from '@/lib/auth/domain';

export default function LoginPage() {
  const [email, setEmail] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  React.useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('error');
    if (reason === 'magic_link_invalid') setError('This sign-in link is invalid or has expired. Request a new one.');
  }, []);

  const requestMagicLink = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSent(false);
    if (!isAllowedEmail(email)) {
      setError('Only @eureka-digital.co.uk email addresses are allowed.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/auth/magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error ?? 'Could not send the sign-in link.');
      setSent(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-5 rounded-lg border border-border bg-card p-8 shadow-sm">
        <div className="text-center">
          <Image src="/brand/reeka-logo.png" alt="Reeka AI" width={48} height={48} className="mx-auto rounded-md object-contain" priority />
          <h1 className="mt-3 text-xl font-semibold">Sign in to Reeka AI</h1>
          <p className="mt-1 text-sm text-muted-foreground">Use your Eureka Digital work email.</p>
        </div>

        {sent ? (
          <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
            <p className="font-medium text-emerald-700 dark:text-emerald-400">Check your inbox</p>
            <p className="mt-1 text-muted-foreground">We sent a secure sign-in link to {email}. It expires in 15 minutes.</p>
          </div>
        ) : null}

        <form onSubmit={requestMagicLink} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Work email</label>
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@eureka-digital.co.uk" required autoComplete="email" />
          </div>
          {error ? <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Sending link...' : sent ? 'Send another link' : 'Email me a sign-in link'}
          </Button>
        </form>
        <p className="text-center text-xs text-muted-foreground">No password required.</p>
      </div>
    </div>
  );
}
