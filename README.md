<div align="center">
  <img src="public/brand/reeka-logo.png" alt="Reeka AI logo" width="84" />

# Reeka AI

### Multi-model chat, grounded research, and an inspectable task workspace

[![Next.js](https://img.shields.io/badge/Next.js-13.5-111111?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![OpenRouter](https://img.shields.io/badge/OpenRouter-Live_AI-FF5A2A)](https://openrouter.ai/)
[![Supabase](https://img.shields.io/badge/Supabase-Optional-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)

[Features](#features) | [Screenshots](#screenshots) | [Quick start](#quick-start) | [Architecture](#architecture) | [Security](#security)
</div>

## Overview

Reeka AI is a locally runnable AI workspace that routes each request through the most appropriate workflow. Use normal chat for fast answers, Research for an editable evidence plan and cited report, or Compare to evaluate two models side by side.

The interface makes model choice, task progress, sources, token usage, estimated cost, and fallback behavior visible. OpenRouter enables live AI responses. Supabase is optional; without it, conversations and settings remain in the current browser.

## Screenshots

### Home and workspace modes

![Reeka AI home](docs/screenshots/landing-page.png)

The primary composer exposes Chat, Research, and Compare as mutually exclusive modes, with templates, skills, file context, and automatic routing in one focused surface.

### Chat and task workspace

![Reeka AI chat workspace](docs/screenshots/chat-workspace.png)

Research plans, live task status, cited sources, artifacts, report editing, and execution controls stay attached to the conversation.

### Analytics and cost visibility

![Reeka AI analytics dashboard](docs/screenshots/analytics-dashboard.png)

Usage analytics show requests, tokens, latency, provider distribution, model usage, estimated cost, savings, and budget status.

## Features

| Area | Capabilities |
| --- | --- |
| **Workspace modes** | Chat, Research, and Compare modes with a clear segmented selector |
| **AI orchestration** | Intent classification, prompt optimization, automatic routing, streaming responses, fallback selection, and trace details |
| **Free fallback** | Retries through `openrouter/free` when a paid route returns a credit-required response |
| **Model comparison** | Persistent two-model selection, duplicate prevention, parallel responses, cost, latency, and token comparison |
| **Deep research** | Clarification, editable plan approval, web research, citations, pause/resume, and structured synthesis |
| **Research controls** | Depth, language, country, timeframe, source limit, cost limit, and approval preference |
| **Task workspace** | Tasks, subtasks, sources, artifacts, knowledge files, schedules, report tools, and sandbox preview |
| **Report editor** | Edit, improve, condense, strengthen, copy, download Markdown/HTML, and print to PDF |
| **Source management** | Open, pin, exclude, and review cited sources separately from the report |
| **Knowledge library** | Store approved text, code, CSV, JSON, and Markdown context locally |
| **File RAG** | Validate attached files, split text into chunks, and send only sections relevant to the question |
| **Skills and templates** | Built-in workflows for research, strategy, code review, analysis, writing, and productivity |
| **User memory** | Explicit opt-in preferences and context with individual deletion and clear-all controls |
| **Conversations** | Create, search, pin, organize, share, export, and delete conversations |
| **Analytics** | Provider/model breakdowns, daily and monthly charts, budgets, cost savings, and CSV export |
| **Diagnostics** | Health, readiness, and safe OpenRouter status checks without exposing the API key |
| **Persistence** | Supabase when configured, with browser-local fallback when it is not |
| **Responsive UI** | Desktop and mobile navigation with stable composer and workspace layouts |

## Workspace workflow

1. Reeka classifies the request and selects a workflow.
2. Research requests can ask one clarification question before execution.
3. Reeka creates an editable plan and waits for approval.
4. The plan becomes visible tasks and subtasks with live status.
5. A running research task can be paused and resumed from browser storage.
6. Sources are normalized and attached to the completed report.
7. The report becomes an editable artifact that can be exported or improved.

## Runtime modes

| OpenRouter | Supabase | Behavior |
| --- | --- | --- |
| Configured | Configured | Live AI, research, diagnostics, and cloud persistence |
| Configured | Not configured | Live AI and research with browser-local persistence |
| Not configured | Configured | Local demonstration responses with cloud persistence |
| Not configured | Not configured | Fully local demonstration workspace |

## Architecture

```text
User request
    |
    +--> Local skill match --------> Instant local response
    |
    +--> Semantic cache hit -------> Cached response
    |
    v
Classify -> Optimize -> Route model -> Select fallback
    |
    v
/api/chat -> OpenRouter -> streamed text
    |
    v
Persist conversation + usage trace

Research request
    |
    v
Clarify -> Build plan -> User approval -> /api/research
    |
    v
Web search -> Sources -> Synthesis -> Editable artifact
```

### Main boundaries

- `app/api/chat/route.ts`: validates chat requests, protects credentials, selects OpenRouter routes, and converts SSE to text streaming.
- `app/api/research/route.ts`: applies research settings, invokes web search, and normalizes citations and usage.
- `app/api/health`, `app/api/ready`, `app/api/provider-status`: operational and provider diagnostics.
- `lib/eureka/`: routing, optimization, research, skills, memory, cache, file retrieval, and workspace state.
- `lib/db-safe.ts`: selects Supabase or browser persistence behind one component API.
- `components/workspace-sidecar.tsx`: artifacts, sources, tasks, knowledge, schedules, settings, and sandbox UI.

## Quick start

### Requirements

- Node.js 24 LTS recommended
- npm
- OpenRouter API key for live responses
- Supabase project only when cloud persistence is required

### Install

```bash
git clone https://github.com/gihadmohammed33/Eureka-AI.git
cd Eureka-AI
git switch agent/eureka-ui-redesign
npm install
```

### Configure

Create `.env.local` from `.env.example`:

```env
OPENROUTER_API_KEY=your_server_side_openrouter_key
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional cloud persistence
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Never prefix a private provider key with `NEXT_PUBLIC_`.

### Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configuration

| Variable | Required | Visibility | Purpose |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | For live AI | Server only | Chat, comparison, research, and provider diagnostics |
| `NEXT_PUBLIC_APP_URL` | Recommended | Public | Application identity supplied to OpenRouter |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Public | Browser-safe Supabase anonymous key |

## API routes

| Route | Purpose |
| --- | --- |
| `POST /api/chat` | Stream a routed model response |
| `POST /api/research` | Generate a grounded research report |
| `GET /api/health` | Confirm the web service is running |
| `GET /api/ready` | Confirm required runtime configuration |
| `GET /api/provider-status` | Test OpenRouter safely and return non-secret usage status |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run typecheck` | Validate TypeScript without emitting files |
| `npm run lint` | Run Next.js lint checks |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |

## Security

- Provider keys are read only in server routes and are never returned to the browser.
- `.env.local` and other local environment files are ignored by Git.
- Provider diagnostics never return the key or a masked key label.
- Attachments are checked for size, extension, and MIME consistency before use.
- File retrieval sends only relevant text chunks instead of the full attachment.
- The HTML/JavaScript preview uses a sandboxed iframe.
- Set OpenRouter credit limits before sharing or deploying the application.
- Keep Supabase Row Level Security enabled for user-owned tables.
- Revoke any key exposed in a screenshot, commit, issue, message, or shared log.

## Project structure

```text
app/                 Next.js pages, metadata, and server API routes
components/          Product views and workspace components
components/ui/       Reusable Radix UI primitives
lib/eureka/          AI orchestration and workspace domain logic
lib/db-safe.ts       Supabase/browser persistence adapter
public/brand/        Reeka AI logo assets
docs/screenshots/    Product screenshots
docs/HANDOFF.md      Onboarding prompt for new contributors / AI IDEs
supabase/migrations/ Optional cloud persistence schema
```

## Design and architecture inspiration

Reeka AI adapts workflow ideas from [ByteDance DeerFlow](https://github.com/bytedance/deer-flow) and production patterns evaluated from Reeka workspace implementations. It remains an independent Next.js application and does not require a DeerFlow runtime.

## Current limitations

- Free OpenRouter models can be slower and have lower daily rate limits.
- Browser schedules run only while Reeka AI is open; server-side scheduling requires deployment infrastructure.
- The current knowledge library supports text-readable formats. Native PDF, DOCX, and XLSX extraction requires server-side extraction dependencies.
- The sandbox is an isolated browser preview, not a server command-execution environment.

## Validation checklist

- [ ] `.env.local` is not staged.
- [ ] `npm run typecheck` passes.
- [ ] `npm run build` passes.
- [ ] `/api/health` returns `Reeka AI` with status `ok`.
- [ ] Chat returns a live response with a configured OpenRouter key.
- [ ] Research, Compare, attachments, Workspace, and analytics are interactive.

---

<div align="center">
  <strong>Reeka AI</strong><br />
  Transparent routing, grounded work, and visible AI operations.
</div>
