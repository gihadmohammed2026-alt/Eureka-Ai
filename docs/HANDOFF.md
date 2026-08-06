# Reeka AI — Project Handoff & Onboarding Prompt

Paste this whole file into your AI IDE (Claude Code, Cursor, Windsurf, etc.) as the first message when you start working on this project. It covers what the project is, how it's built, how to run it, and conventions to follow.

## What this is

Reeka AI is a locally runnable AI workspace/chat gateway that routes each user request through the most appropriate workflow instead of always hitting one model:

- **Chat** — classifies intent, optimizes the prompt, routes to the cheapest capable model, streams the response.
- **Research** — clarifies scope, builds an editable plan, runs web research, produces a cited report as an editable artifact.
- **Compare** — runs the same prompt against two models side by side (cost/latency/tokens shown).
- **Image** — generates a PNG via OpenRouter's image API, rendered inline with a download link.

The UI keeps model choice, cost, savings, cache hits, and skill usage visible rather than hiding them behind a plain chatbot.

## Tech stack

- **Framework**: Next.js 13.5 (App Router), React 18, TypeScript 5.2 (strict mode)
- **Styling**: Tailwind CSS + shadcn/ui (Radix UI primitives in `components/ui/`)
- **AI provider**: OpenRouter only (`OPENROUTER_API_KEY`) — no direct OpenAI/Anthropic/Google keys; OpenRouter is the single gateway to all 8 "providers" shown in the UI (OpenAI, Claude, Gemini, DeepSeek, Qwen, Mistral, Codex, OpenRouter Auto)
- **Persistence**: Supabase (Postgres) when configured, transparent fallback to `localStorage` when not — see `lib/db-safe.ts`
- **Deployment target**: Netlify (`netlify.toml` + `@netlify/plugin-nextjs`)

## Architecture — the orchestrator pipeline

Every chat request runs through `lib/eureka/orchestrator.ts` in this order (cheapest/fastest checks first):

1. **Classify** (`classifier.ts`) — category (code/math/creative/translation/analysis/reasoning/knowledge/simple), complexity, language detection, keyword-based — no LLM call.
2. **Optimize prompt** (`prompt-optimizer.ts`) — builds a category-specific system instruction, trims/clarifies the prompt.
3. **Instant skills** (`skills.ts` → `checkSkills`) — deterministic tools (calculator, Base64, JSON formatter, timestamp/unit converters, Markdown formatter). If matched, answers immediately with **zero LLM calls**.
4. **Semantic cache** (`cache.ts`) — Jaccard-similarity shingle matching against past answers (not real embeddings — noted as a known simplification in the code comments). Cache hit skips the model entirely.
5. **Custom skills** (`skills.ts` → `matchGuidedSkill`) — user-created skills (name + description + instructions) stored via `lib/eureka/workspace.ts`. If the prompt's keywords overlap enough with a skill's description, that skill's instructions are **automatically injected into the system prompt** before the model call — no manual selection needed. This is the closest analog to Anthropic's "Skills" concept in this app: progressive disclosure (only name+description matter for matching; full instructions only enter context when triggered).
6. **Route** (`router.ts`) — picks the actual model based on classification + cost.
7. **Generate** (`responder-live.ts` → `POST /api/chat`) — streams from OpenRouter, retries via `openrouter/free` on a 402.
8. Trace of every step above is attached to the message and viewable via the "View route" panel (`components/trace-panel.tsx`).

Research mode has its own pipeline in `research-live.ts` + `app/api/research/route.ts`. Compare mode runs two `generateResponse` calls in parallel (`lib/eureka/compare.ts`).

## Directory map

```
app/
  api/chat/route.ts          Streams routed model responses (OpenRouter)
  api/image/route.ts         PNG generation (OpenRouter /v1/images)
  api/research/route.ts      Grounded research report generation
  api/health, ready, provider-status   Diagnostics (never leak the API key)
components/
  app-shell.tsx              Top-level state machine (view routing, handleSend dispatch)
  chat-input-v4.tsx          Composer — Chat/Research/Compare/Image mode toggle, file attach
  message-bubble-v2.tsx      Assistant/user message rendering
  markdown.tsx                Custom dependency-free markdown renderer (supports ![](data:...) images)
  skill-picker.tsx           Custom-skill CRUD (create/enable/delete) — the "Skills" popover
  prompt-template-picker.tsx Reusable prompt templates (create/delete), seeded with 6 defaults
  workspace-sidecar.tsx      Report/sources/tasks/knowledge/schedules/settings/sandbox tabs
  ui/                        shadcn/Radix primitives — Tooltip, Dialog, Popover, etc.
lib/eureka/                  All orchestration + domain logic (see pipeline above)
  types.ts                   Shared types — ChatMessage, OrchestratorTrace, etc.
  providers.ts                Model/provider catalog (8 providers, ~14 models)
  workspace.ts                localStorage-backed: knowledge, memory, schedules, custom skills
lib/db.ts / lib/db-safe.ts   Supabase-or-localStorage adapter (db-safe.ts is what components import)
supabase/migrations/         SQL schema + seed data (applies only if you use Supabase)
```

## Installation

```bash
git clone https://github.com/gihadmohammed33/Eureka-AI.git
cd Eureka-AI
git switch agent/eureka-ui-redesign   # current active branch — confirm with whoever shared this
npm install
cp .env.example .env.local
```

Edit `.env.local`:

```env
OPENROUTER_API_KEY=your_server_side_openrouter_key   # required for live AI; get one at openrouter.ai
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional — without these, data stays in the browser's localStorage
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

**Never** prefix `OPENROUTER_API_KEY` with `NEXT_PUBLIC_` — it must stay server-only (it's read only inside `app/api/*/route.ts` files).

```bash
npm run dev        # http://localhost:3000
npm run typecheck  # tsc --noEmit — run after every change
npm run lint       # next lint
npm run build      # production build check
```

Without `OPENROUTER_API_KEY` set, the app still runs fully in a local demo mode (per the landing page: "Works instantly in demo mode").

## Conventions to follow

- **TypeScript strict mode** — `npm run typecheck` must stay clean before committing.
- Several files (`markdown.tsx`, `workspace-sidecar.tsx`, `chat-input-v4.tsx`) use a **dense single-line JSX style** deliberately — match the existing style in a file rather than reformatting it.
- Icon-only buttons should use the shadcn `Tooltip`/`TooltipTrigger`/`TooltipContent` (from `components/ui/tooltip.tsx`, already wrapped in `TooltipProvider` at `app/layout.tsx` root) plus an `aria-label` — not the native `title` attribute. Buttons with a visible text label don't need a tooltip.
- New persistent, per-browser user data (knowledge items, memory, schedules, custom skills) goes in `lib/eureka/workspace.ts` using the existing `read`/`write` localStorage helpers — it's intentionally *not* synced through Supabase.
- Cross-device data (conversations, messages, prompt templates, app settings) goes through `lib/db-safe.ts`, which picks Supabase or localStorage automatically via `isSupabaseConfigured()`.
- Don't add a new API key/provider without checking if OpenRouter can already reach that model — the whole point of this app's architecture is a single-gateway design.

## Known limitations (don't be surprised by these)

- Attachments are read as plain text (`file.text()`) — no real PDF/DOCX extraction, and no vision support yet (an uploaded image is not understood by the model, only generated images are handled).
- Semantic cache is keyword-similarity based, not real embeddings.
- Scheduled research tasks only run while the browser tab is open (no server-side cron).
- The code sandbox tab is a sandboxed iframe preview, not real code execution.

## Where to look first for common tasks

- Adding a model/provider → `lib/eureka/providers.ts`
- Changing routing logic → `lib/eureka/router.ts` + `classifier.ts`
- Chat API contract → `app/api/chat/route.ts` (validates with `zod`, streams plain text — not raw SSE — to the client)
- Composer UI/modes → `components/chat-input-v4.tsx`
- Skills (auto-triggered) → `lib/eureka/skills.ts` (`matchGuidedSkill`) + `components/skill-picker.tsx`
