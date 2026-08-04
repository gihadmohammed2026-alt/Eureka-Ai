'use client';

import * as React from 'react';
import { HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function ClarificationCard({ question, onContinue, onSkip }: { question: string; onContinue: (answer: string) => void; onSkip: () => void }) {
  const [answer, setAnswer] = React.useState('');
  return <div className="mx-auto max-w-2xl rounded-lg border border-primary/30 bg-primary/5 p-4"><div className="flex items-start gap-3"><HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div className="flex-1"><p className="text-sm font-semibold">One detail before research</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{question}</p><div className="mt-3 flex flex-col gap-2 sm:flex-row"><Input value={answer} onChange={(event) => setAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && answer.trim()) onContinue(answer.trim()); }} placeholder="Add scope, audience, location, or timeframe" autoFocus /><Button onClick={() => onContinue(answer.trim())} disabled={!answer.trim()}>Continue</Button><Button variant="ghost" onClick={onSkip}>Use best judgment</Button></div></div></div></div>;
}