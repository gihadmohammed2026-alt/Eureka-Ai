'use client';

import * as React from 'react';
import { Sparkles, Zap, Shield, Database, Wrench, Route, Brain, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PROVIDERS } from '@/lib/eureka/providers';
import { listSkills } from '@/lib/eureka/skills';

interface LandingProps {
  onStart: () => void;
  onAnalytics: () => void;
}

const FEATURES = [
  {
    icon: Brain,
    title: 'Smart Model Router',
    desc: 'Analyzes complexity, language, and reasoning needs â€” then routes to the cheapest capable model.',
  },
  {
    icon: Sparkles,
    title: 'Prompt Optimizer',
    desc: 'Clarifies intent, adds context, and generates system instructions before the model ever sees your prompt.',
  },
  {
    icon: Wrench,
    title: 'Skills Engine',
    desc: 'Calculator, JSON formatter, Base64, timestamps and more â€” answered instantly, no LLM needed.',
  },
  {
    icon: Database,
    title: 'Semantic Cache',
    desc: 'Vector-similarity matching returns previously answered questions instantly and for free.',
  },
  {
    icon: Layers,
    title: 'Memory & Compression',
    desc: 'Summarizes long conversations automatically so token usage stays low without losing context.',
  },
  {
    icon: Zap,
    title: 'Cost Optimization',
    desc: 'Tracks every token, every cent, and every saving across models, providers, and time.',
  },
  {
    icon: Shield,
    title: 'Model Fallback',
    desc: 'If a provider fails, Reeka retries with the next best model automatically.',
  },
  {
    icon: Route,
    title: 'Provider Abstraction',
    desc: 'OpenAI, Claude, Gemini, DeepSeek, Qwen, Mistral, Codex, OpenRouter â€” one unified interface.',
  },
];

export function Landing({ onStart, onAnalytics }: LandingProps) {
  const providers = Object.values(PROVIDERS);
  const skills = listSkills();

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-grid opacity-30 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/50 to-background pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-primary/10 blur-[120px] pointer-events-none" />

      {/* Nav */}
      <header className="relative z-10 flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 items-center gap-2.5 rounded-md bg-sidebar px-3 shadow-sm">
            <img src="/brand/reeka-mascot.png" alt="Reeka AI" className="h-8 w-8 rounded-md object-contain" />
            <span className="text-sm font-semibold text-white">Reeka AI</span>
          </div>
          <Badge variant="secondary" className="text-[10px]">AI Gateway</Badge>
        </div>
        <Button onClick={onStart} className="gap-2">
          Launch app
          <Zap className="h-4 w-4" />
        </Button>
      </header>

      {/* Hero */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 pt-20 pb-16 text-center">
        <Badge variant="outline" className="mb-6 gap-1.5 py-1">
          <span className="flex h-1.5 w-1.5 rounded-full bg-success animate-pulse-glow" />
          Intelligent AI orchestration
        </Badge>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.1]">
          The AI gateway that
          <br />
          <span className="text-gradient">thinks before it answers.</span>
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Reeka AI isn&apos;t another chatbot. It&apos;s a smart orchestrator that
          automatically selects the best model, optimizes prompts, manages memory,
          and minimizes costs â€” so you just ask.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" onClick={onStart} className="gap-2">
            Start chatting
            <Sparkles className="h-4 w-4" />
          </Button>
          <Button size="lg" variant="outline" onClick={onAnalytics}>
            View analytics
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Works instantly in demo mode. Add an OpenRouter key for live AI and web research.
        </p>
      </section>

      {/* Provider strip */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 pb-12">
        <p className="text-center text-xs text-muted-foreground uppercase tracking-widest mb-4">
          Unified across {providers.length} providers
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {providers.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-2 rounded-lg border border-border bg-card/50 px-3 py-2"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: p.color }}
              />
              <span className="text-sm font-medium">{p.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="relative z-10 max-w-6xl mx-auto px-6 py-12">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="border-border/60 hover:border-primary/30 transition-colors">
                <CardContent className="pt-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-3">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-sm mb-1">{f.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Skills */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 py-12">
        <h2 className="text-center text-2xl font-bold mb-2">Built-in Skills</h2>
        <p className="text-center text-sm text-muted-foreground mb-8">
          Answered instantly â€” the LLM is skipped entirely.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {skills.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-4 py-2"
            >
              <Wrench className="h-3.5 w-3.5 text-primary" />
              <span className="text-sm font-medium">{s.name}</span>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 max-w-3xl mx-auto px-6 py-16 text-center">
        <div className="rounded-2xl border border-border bg-card/50 p-8 backdrop-blur">
          <h2 className="text-2xl font-bold mb-2">Ready to experience it?</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Ask anything. Watch Reeka decide the optimal path in real time.
          </p>
          <Button size="lg" onClick={onStart} className="gap-2">
            Launch Reeka AI
            <Sparkles className="h-4 w-4" />
          </Button>
        </div>
      </section>

      <footer className="relative z-10 border-t border-border py-6 text-center text-xs text-muted-foreground">
        Reeka AI â€” Intelligent AI Gateway &amp; Orchestrator
      </footer>
    </div>
  );
}
