<div align="center">

# Eureka AI

### Intelligent multi-model orchestration, grounded research, and visible cost control

[![Next.js](https://img.shields.io/badge/Next.js-13.5-111111?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![OpenRouter](https://img.shields.io/badge/OpenRouter-Live_AI-F34F1C)](https://openrouter.ai/)
[![Supabase](https://img.shields.io/badge/Supabase-Optional-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)

**[Quick start](#quick-start) · [Features](#features) · [Architecture](#architecture) · [Configuration](#configuration) · [Deployment](#deployment)**

</div>

![Eureka AI landing page](docs/screenshots/landing-page.png)

## Overview

Eureka AI is a production-oriented AI workspace that decides how a request should be handled before sending it to a model. It classifies intent and complexity, improves prompts, checks built-in skills and cache, routes to an appropriate provider, streams the answer, and records the resulting cost, latency, and savings.

The application works immediately in demo mode. Adding one server-side OpenRouter key enables live model responses and citation-backed web research. Supabase is optional: when it is not configured, Eureka automatically persists conversations and settings in the browser.

## Product tour

### Focused chat workspace

![Eureka AI chat workspace](docs/screenshots/chat-workspace.png)

The workspace keeps the conversation, model controls, research state, comparison results, and routing details accessible without interrupting the prompt flow.

### Usage analytics and cost visibility

![Eureka AI analytics dashboard](docs/screenshots/analytics-dashboard.png)

Analytics brings request volume, token usage, provider distribution, latency, savings, and budget controls into one operational view.

## Features

| Area | Capabilities |
| --- | --- |
| **AI orchestration** | Request classification, prompt optimization, automatic routing, streaming output, fallback selection, and decision traces |
| **DeerFlow Agent Tasks** | Long-running plan mode, thread-based execution, live SSE activity, tool events, and agent progress timeline |
| **Model comparison** | Choose two agents, prevent duplicate selections, run them concurrently, and compare output, tokens, cost, and latency |
| **Grounded research** | Editable research plan, human approval, OpenRouter web search, real citation annotations, progress states, and structured reports |
| **Local skills** | Calculator, JSON formatting, Base64, timestamps, unit conversion, and Markdown formatting without an LLM call |
| **Memory and cache** | Semantic response cache, visible cache hits, savings calculation, and long-conversation compression |
| **Conversations** | Create, search, pin, organize, share, export, and delete chats with responsive desktop and mobile navigation |
| **Attachments** | Read text and code files up to 2 MB and include their content safely in the prompt context |
| **Analytics** | Requests, tokens, provider usage, model usage, latency, savings, daily/monthly charts, budgets, and CSV export |
| **Prompt tools** | Reusable templates, starter prompts, Research mode, Compare mode, and automatic routing |
| **Persistence** | Supabase cloud storage when configured; transparent localStorage fallback when it is not |

## Runtime modes

| OpenRouter | Supabase | Result |
| --- | --- | --- |
| Configured | Configured | Live AI, live research, and cloud persistence |
| Configured | Not configured | Live AI and research with browser-local persistence |
| Not configured | Configured | Demonstration responses with cloud persistence |
| Not configured | Not configured | Fully usable local demonstration mode |

Demo research never fabricates links or presents sample URLs as verified sources.

## Supported routing targets

| Provider | Workspace choices | OpenRouter behavior |
| --- | --- | --- |
| OpenAI | GPT-4o, GPT-4o mini | Stable latest-family aliases |
| Anthropic | Claude 3.5 Sonnet, Claude 3 Haiku | Stable latest-family aliases |
| Google | Gemini 1.5 Flash, Gemini 1.5 Pro | Stable latest-family aliases |
| DeepSeek | Chat, Reasoner | Provider model routes |
| Qwen | Max, Turbo | Provider model routes |
| Mistral | Large, Small | Provider model routes |
| Codex | Codex Mini | OpenAI mini-family route |
| OpenRouter | Auto | OpenRouter automatic model selection |

Labels remain familiar in the interface while the server uses current OpenRouter aliases where available, reducing breakage as providers retire dated model versions.

## Architecture

```text
User prompt
    |
    +--> Built-in skill? ---------> Instant local answer
    |
    +--> Semantic cache hit? -----> Cached answer
    |
    v
Classify request -> Optimize prompt -> Choose model and fallback
    |
    v
Server-side /api/chat -> OpenRouter -> Stream response
    |
    v
Record tokens, cost, latency, route, and estimated savings

Research request
    |
    v
Build plan -> User approval -> /api/research
    |
    v
OpenRouter web-search tool -> Cited report + normalized sources
```

### Service boundaries

- `app/api/chat/route.ts` validates requests, protects credentials, maps models, and converts OpenRouter SSE into a browser-friendly text stream.
- `app/api/research/route.ts` invokes the OpenRouter web-search server tool and normalizes citation annotations.
- `lib/eureka/` owns classification, optimization, skills, cache, routing, comparison, research, and provider-independent response contracts.
- `lib/db-safe.ts` selects Supabase or local browser persistence without changing component APIs.
- `lib/analytics.ts` aggregates the same usage model across both persistence modes.

## Quick start

### Requirements

- Node.js 18 or newer
- npm
- OpenRouter API key for live AI and research (optional)
- Supabase project for cross-device persistence (optional)

### Install

```bash
git clone https://github.com/gihadmohammed33/Eureka-AI.git
cd Eureka-AI
git switch agent/eureka-ui-redesign
npm install
```

### Configure

Copy `.env.example` to `.env.local`:

```env
OPENROUTER_API_KEY=your_server_side_openrouter_key
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional cloud persistence
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Start the application:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configuration

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | No | Server only | Enables live chat and grounded web research |
| `NEXT_PUBLIC_APP_URL` | Recommended | Public | Identifies the application URL to OpenRouter |
| `DEERFLOW_API_URL` | No | Server only | Connects Eureka to the private DeerFlow Gateway |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Public | Enables Supabase persistence |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Public | Browser-safe Supabase anonymous key |

When Supabase is enabled, run the SQL files in `supabase/migrations` in timestamp order. They create the conversation, message, usage, budget, and prompt-template tables used by the application.

## DeerFlow agent engine

DeerFlow is included as a pinned Git submodule in `services/deer-flow`. Eureka remains the product interface; DeerFlow supplies long-running planning, tool execution, skills, memory, sandboxes, and artifacts through its Gateway API.

Initialize the service after cloning:

```bash
git submodule update --init --recursive
cd services/deer-flow
make setup
make docker-init
make docker-start
```

DeerFlow will be available at `http://localhost:2026`. On Windows, use Git Bash for DeerFlow's `make` commands or run its Docker workflow.

Configure Eureka:

```env
DEERFLOW_API_URL=http://127.0.0.1:2026
```

Restart Eureka, open the chat composer, and select **Agent Task**. The status badge changes from **Offline** to **Connected** when the Gateway is ready.

The browser never calls DeerFlow directly. Eureka's `/api/deerflow/status` and `/api/deerflow/run` routes keep the backend URL private, create threads, enable plan mode, and proxy the SSE event stream. DeerFlow does not provide API authentication by default, so do not expose port `2026` publicly; keep it on a private Docker network, localhost, VPN, or authenticated reverse proxy.
## Security and cost controls

- Model credentials are read only by server routes and never sent to the browser bundle.
- `.env`, `.env.local`, and other local environment files are excluded from Git.
- Never use a `NEXT_PUBLIC_` prefix for private provider keys.
- Revoke any key that appears in a screenshot, commit, issue, chat message, or shared log.
- OpenRouter model calls consume credits according to the selected model and token usage.
- Research adds web-search cost to the underlying model cost.
- Set per-key credit limits in OpenRouter before sharing or deploying the application.
- Supabase Row Level Security should remain enabled for every user-owned table.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Run strict TypeScript validation |
| `npm run lint` | Run Next.js lint checks |
| `npm run build` | Create an optimized production build |
| `npm run start` | Serve the production build |

## Technology stack

- Next.js 13 App Router, React 18, and TypeScript
- Tailwind CSS with reusable design tokens
- Radix UI primitives and Lucide icons
- OpenRouter Chat Completions and web-search server tools
- Supabase database with localStorage fallback
- Recharts analytics and Sonner notifications
- Zod validation and React Hook Form

## Project structure

```text
app/
  api/chat/                 Live streaming chat endpoint
  api/research/             Grounded research endpoint
  api/deerflow/             Private DeerFlow health and run proxies
  layout.tsx                Root metadata, fonts, and providers
  page.tsx                  Application entry point
components/                 Product views and feature components
components/ui/              Reusable Radix-based primitives
hooks/                      Shared React hooks
lib/db-safe.ts              Cloud/local persistence adapter
lib/analytics.ts            Usage aggregation and reporting
lib/eureka/                 Orchestration and AI domain logic
public/                     Eureka AI brand assets
services/deer-flow/          Pinned ByteDance DeerFlow submodule
supabase/migrations/        Database schema migrations
docs/screenshots/           Repository product screenshots
```

## Deployment

The included `netlify.toml` supports deployment through the Netlify Next.js plugin. For any hosting platform:

1. Add `OPENROUTER_API_KEY` as a protected server environment variable.
2. Set `NEXT_PUBLIC_APP_URL` to the deployed HTTPS URL.
3. Add the optional Supabase variables when cloud persistence is required.
4. Run `npm run build` and serve the generated Next.js application.
5. Confirm that `/api/chat` and `/api/research` execute in a Node.js server runtime.

## Validation checklist

- Landing page and workspace render on desktop and mobile.
- Chat streams a real response when OpenRouter is configured.
- Research returns a report with citation sources.
- Compare mode runs two distinct model selections.
- Conversations survive refresh in local or Supabase mode.
- Favorite, share, export, templates, attachments, budgets, and analytics are interactive.
- No `.env.local` file or provider credential is staged by Git.

---

<div align="center">
  <strong>Eureka AI</strong><br />
  Built for transparent routing, grounded answers, and measurable AI operations.
</div>
