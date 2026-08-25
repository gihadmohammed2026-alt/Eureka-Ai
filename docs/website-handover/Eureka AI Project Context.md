---
title: Eureka AI Project Context
project: Eureka AI
type: project-context
updated_at: 2026-08-24
---

# Project Context

Eureka AI is a Next.js AI workspace deployed at `https://reeka.eureka.digital`. It provides authenticated chat, research, model comparison, templates, skills, analytics, attachments, image generation, document workflows, and shared web/mobile conversation history.

## Architecture

- Next.js App Router with TypeScript.
- Server-side AI providers through OpenRouter; provider secrets remain server-only.
- Passwordless magic-link authentication with a mobile PKCE exchange.
- File-backed production storage in the current cPanel deployment, with optional database-related code and migrations retained in the repository.
- Phusion Passenger deployment on cPanel.

## Security boundaries

- Never copy `.env`, `.env.local`, `data/`, logs, tokens, or production account records into source archives.
- Mobile and web clients must use authenticated backend routes.
- GitHub is the canonical code history; Box copies are private source replicas.
