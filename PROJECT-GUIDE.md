# Eureka AI Website Project Overview

Eureka AI is a web-based artificial intelligence workspace that brings conversational AI, research, model comparison, image generation, document workflows, analytics, and reusable productivity tools into one secure experience for individuals and teams.

## Eureka AI is being built as an intelligent web workspace

- Provide one interface for AI chat, research, comparison, image creation, and document generation.
- Connect users to multiple AI models and providers through a controlled backend.
- Preserve authenticated conversations, analysis, and user activity.
- Give administrators visibility into usage, budgets, users, and provider configuration.
- Turn AI responses into reports, PDFs, Word documents, images, and reusable knowledge.

## Core SaaS Platform

- Responsive Next.js website and backend API services.
- Authentication using email and password, magic links, and Google sign-in where configured.
- Persistent account identity and authenticated conversation history.
- Role-aware access foundation for Owner, Admin, and Member users.
- User profiles, application settings, provider preferences, sign-out, and account deletion.
- Privacy policy, AI-response reporting, health-check, and production-readiness endpoints.
- Production deployment support for cPanel and Phusion Passenger.

## AI Chat and Conversation Workspace

- Streaming conversational AI with multiple model and provider support.
- Persistent conversations with titles, messages, timestamps, and authenticated ownership.
- Create, rename, reopen, continue, and delete conversation workflows.
- Attachments for supported documents, text files, PDFs, and images.
- Server-side extraction allows supported document content to be used safely in AI requests.
- Markdown responses, code blocks, copying, sharing, and response reporting.
- Conversation context is retained without storing generated files or raw file bytes in chat history.

## Research and Comparison

- Dedicated Research workspace for structured investigation and source-oriented answers.
- Dedicated Compare workspace for evaluating products, services, documents, ideas, and AI outputs.
- Consistent conversation experience across Chat, Research, and Compare modes.
- Authenticated history allows users to return to previous research and comparisons.
- Structured summaries, findings, recommendations, and follow-up questions.
- Provider routing allows suitable models to be selected for different workloads.

## Image and Document Generation

- Backend-controlled image generation without exposing provider credentials to the browser.
- Generated-image preview and download workflows.
- PDF and Word report generation for supported AI content and structured outputs.
- Export-friendly formatting for headings, paragraphs, lists, tables, and report sections.
- Temporary file handling keeps large generated binaries outside conversation storage.
- Clear errors are returned for unavailable providers, models, attachments, and export services.

## Skills, Templates, and Productivity

- Reusable skills guide AI behavior for specialized tasks and workflows.
- Prompt templates cover business, writing, analysis, planning, and productivity use cases.
- Template discovery and launch paths are integrated into the website.
- The architecture supports additional skills, templates, providers, and output formats.
- Obsidian-compatible documentation supports structured project knowledge and handover.

## Data, Storage, and User History

- Authenticated storage associates conversations and activity with the correct user.
- Conversation and message APIs provide persistent website history.
- Text messages and small analytics records may be retained while generated binaries remain outside chat storage.
- Backend authorization checks enforce user-level data isolation.
- Account deletion supports removal of an account and its associated stored data.
- Production data and environment configuration remain separate from deployment artifacts.

## Analytics, Administration, and Cost Control

- Analytics cover activity, conversations, messages, feature usage, and AI models.
- Administrative views provide visibility into members, permissions, and usage patterns.
- Budgets and provider monitoring help prevent unexpected AI costs.
- Health and readiness endpoints support production monitoring.
- Diagnostics cover authentication, AI providers, attachments, storage, and exports.
- Product or marketing analytics can be added without exposing server secrets.

## AI Providers and Model Routing

- OpenRouter-compatible integration provides access to multiple AI model families.
- Configured GLM models and other enabled models can be supported.
- API credentials and provider configuration are managed on the backend.
- Model selection and fallback behavior can vary by feature and provider availability.
- Provider failures are normalized into understandable application messages.
- Provider and model preferences are presented consistently through website settings.

## Security and Privacy

- API keys and secrets remain in server environment variables and are excluded from Git and browser code.
- HTTPS protects production data in transit.
- Private APIs validate authenticated sessions before returning user data.
- Privacy, data-safety, account deletion, access instructions, and AI reporting support compliance requirements.
- Deployment packages exclude secrets, production data, temporary files, dependencies, and unnecessary build outputs.

## Deployment

- Next.js standalone builds support cPanel and Phusion Passenger deployment.
- Restart handling and public health checks support deployment verification.
- GitHub provides version control for website and backend development.
- Separate local, test, and production settings reduce environment crossover.
- Production releases require dependency installation, a validated build, service restart, and endpoint checks.

## Documentation and Handover

- Obsidian-compatible documentation describes architecture, setup, features, frontend, backend, APIs, data, deployment, and conventions.
- Project context, current state, decisions, tasks, and handover notes support continuity.
- Documentation remains separate from runtime code and uses Markdown links suitable for Obsidian.
- Unverified deployment, database, or provider facts should be marked `TODO/Unknown` until confirmed.

## Current Product Direction

Eureka AI is positioned as a practical web-based AI productivity platform rather than a single chatbot. Its value comes from combining multiple AI workflows, persistent history, exportable outputs, administrative controls, reusable skills, and provider flexibility in one branded website.

Future development can extend organization workspaces, collaboration, subscription billing, advanced knowledge retrieval, richer analytics, additional providers, and stronger automated testing.
