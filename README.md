<div align="center">
  <img src="public/eureka-digital-wordmark-white.svg" alt="Eureka Digital" width="260" />

  # Eureka AI

  **An intelligent AI gateway that routes every request to the right model, optimizes prompts, controls cost, and makes every routing decision visible.**

  [![Next.js](https://img.shields.io/badge/Next.js-13.5-111111?logo=nextdotjs)](https://nextjs.org/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Supabase](https://img.shields.io/badge/Supabase-2.58-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
</div>

---

## Overview

Eureka AI is a model-agnostic AI orchestration workspace. Instead of asking users to choose a provider for every prompt, Eureka classifies the request, improves the prompt, checks local skills and semantic cache, selects an appropriate model, and records the cost and latency of the decision.

The repository contains a polished responsive interface, server-side OpenRouter streaming, grounded web research, optional Supabase persistence, local-first fallback storage, cost analytics, and side-by-side model comparison.

![Eureka AI landing page](docs/screenshots/landing-page.png)

## Workspace

The main workspace keeps conversations, model controls, message output, and routing information visible without interrupting the user's flow.

![Eureka AI chat workspace](docs/screenshots/chat-workspace.png)

## Features

### Intelligent orchestration

- Request classification by category, complexity, language, and reasoning requirements
- Automatic model and provider routing
- Prompt optimization before model execution
- Fallback model selection
- Long-conversation compression and memory handling
- Per-request routing trace with decision reasoning

### Model comparison

- Select Model A and Model B from the composer
- Models grouped by provider
- Duplicate model prevention
- Speed, reasoning level, and strengths shown during selection
- Parallel response generation
- Side-by-side cost, latency, and token comparison
- Selected pair persisted in local storage

### Deep research

- Research-plan generation and review
- User approval before executing a research plan
- Visible research progress and substeps
- Source collection
- Structured synthesis with citations
- Research latency and cost tracking

### Built-in skills

Eureka can answer supported utility requests without invoking an LLM:

- Calculator
- Base64 encoder and decoder
- JSON formatter and validator
- Unix timestamp converter
- Unit converter
- Markdown formatter

### Semantic cache and memory

- Semantic matching for previously answered requests
- Cache-hit visibility in messages and traces
- Token and cost savings calculation
- Automatic history compression for long conversations

### Conversation workspace

- Create, search, pin, organize, and delete conversations
- Folder-based conversation organization
- Text and code file attachments up to 2 MB
- Markdown rendering and formatted code blocks
- Copy and feedback actions for assistant responses
- Native share sheet with clipboard fallback
- Export conversations as text files
- Responsive sidebar with mobile drawer behavior
- Light and dark themes

### Analytics and budget controls

- Request, token, cost, savings, and latency summaries
- Provider and model usage breakdowns
- Daily and monthly usage charts
- Cache and skill savings metrics
- Configurable budget tracking
- CSV usage export

### Prompt productivity

- Reusable prompt templates
- Starter prompt suggestions
- Auto-route, Research, and Compare modes
- Streaming response presentation
- Clear loading, empty, and error states

## Supported providers and models

| Provider | Models |
| --- | --- |
| OpenAI | GPT-4o, GPT-4o mini |
| Anthropic Claude | Claude 3.5 Sonnet, Claude 3 Haiku |
| Google Gemini | Gemini 1.5 Flash, Gemini 1.5 Pro |
| DeepSeek | DeepSeek Chat, DeepSeek Reasoner |
| Qwen | Qwen Max, Qwen Turbo |
| Mistral | Mistral Large, Mistral Small |
| Codex | Codex Mini |
| OpenRouter | OpenRouter Auto |

## How it works

```text
User prompt
    |
    v
Built-in skill check -----> Instant local response
    |
    v
Semantic cache check -----> Cached response
    |
    v
Classify request
    |
    v
Optimize prompt
    |
    v
Route to model + fallback
    |
    v
Stream response
    |
    v
Record usage, cost, latency, and savings
```

Comparison mode sends the same optimized prompt and context to two selected models concurrently. Research mode first builds a plan, waits for approval, then runs the research pipeline and returns a structured synthesis.

## Technology stack

- **Framework:** Next.js 13 App Router
- **Language:** TypeScript and React 18
- **Styling:** Tailwind CSS and CSS design tokens
- **Components:** Radix UI primitives
- **Icons:** Lucide React
- **Database:** Supabase
- **Charts:** Recharts
- **Forms and validation:** React Hook Form and Zod
- **Notifications:** Sonner
- **Deployment:** Netlify Next.js plugin

## Getting started

### Prerequisites

- Node.js 18 or newer
- npm
- An OpenRouter API key for live AI and web research (optional for demo mode)
- A Supabase project for cloud persistence (optional)

### Installation

```bash
git clone https://github.com/gihadmohammed33/Eureka-AI.git
cd Eureka-AI
git switch agent/eureka-ui-redesign
npm install
```

### Environment variables

Copy `.env.example` to `.env.local` and add the services you want:

```env
OPENROUTER_API_KEY=your_server_side_key
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

`OPENROUTER_API_KEY` is server-only and enables live chat plus grounded research. Supabase is optional; without it, conversations, favorites, templates, budgets, and analytics are stored in the current browser. Never commit real credentials.

### Database setup

Run the SQL files in `supabase/migrations` in timestamp order using the Supabase SQL editor or CLI. They create the conversation, message, usage, budget, and prompt-template data structures used by the application.

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Validation

```bash
npm run typecheck
npm run lint
npm run build
```

### Production

```bash
npm run build
npm run start
```

The included `netlify.toml` configures the Next.js build and Netlify plugin.

## Project structure

```text
app/                         Next.js application entry points and global styles
components/                  Workspace, analytics, research, and UI components
components/ui/               Reusable Radix-based interface primitives
hooks/                       Shared React hooks
lib/eureka/                  Orchestration, routing, skills, cache, and research
lib/db.ts                    Conversation and usage persistence
lib/analytics.ts             Usage aggregation
supabase/migrations/         Database schema migrations
public/                      Eureka Digital brand assets
docs/screenshots/            README screenshots
```

## Runtime modes

- **Live mode:** with `OPENROUTER_API_KEY`, chat streams through the server-side API route and research uses OpenRouter's web-search server tool with citation annotations.
- **Demo mode:** without the key, chat falls back to deterministic sample responses and research shows a clearly labeled preview without fabricated sources.
- **Cloud persistence:** with Supabase variables, data is synchronized through the provided schema.
- **Local persistence:** without Supabase, the app remains usable through browser storage.

Provider credentials stay server-side and never use a `NEXT_PUBLIC_` prefix.
