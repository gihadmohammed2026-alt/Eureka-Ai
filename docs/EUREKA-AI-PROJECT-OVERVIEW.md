# Eureka AI Project Overview

Eureka AI turns fragmented AI tools and workflows into one trusted workspace for conversation, research, comparison, content creation, document processing, analytics, and reusable business productivity.

## Eureka AI is being built as that intelligent operating system

- Connect users to multiple AI models and providers through one secure interface.
- Preserve conversations and analysis so work can continue across web and mobile.
- Combine chat, research, comparison, image creation, and document generation.
- Give teams reusable skills, templates, analytics, budgets, and administrative controls.
- Turn AI responses into recommendations, reports, images, PDFs, Word documents, and structured knowledge.

## Core SaaS Platform

- Responsive Next.js web application and backend API services.
- Authentication using email and password, magic links, Google sign-in, and mobile session exchange.
- Shared account identity and synchronized chat history across the website and mobile application.
- Role-aware access foundation for Owner, Admin, and Member users.
- User profiles, application settings, provider preferences, sign-out, and account deletion.
- Privacy policy, AI-response reporting, health-check, and production-readiness endpoints.
- Production deployment support for cPanel and Phusion Passenger.

## AI Chat and Conversation Workspace

- Streaming conversational AI with multiple model and provider support.
- Persistent conversations with titles, messages, timestamps, and authenticated user ownership.
- Create, rename, reopen, continue, and delete conversation workflows.
- Attachments for supported documents, text files, PDFs, and images.
- Server-side extraction so document content can be included safely in AI requests.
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

- Backend-controlled image generation without exposing provider credentials to clients.
- Generated-image preview and download workflows.
- PDF and Word report generation for supported AI content and structured outputs.
- Export-friendly formatting for headings, paragraphs, lists, tables, and report sections.
- Temporary file handling keeps large generated binaries outside conversation storage.
- Clear error handling for unavailable providers, models, attachments, and export services.

## Skills, Templates, and Productivity

- Reusable skills guide AI behavior for specialized tasks and workflows.
- Prompt templates cover business, writing, analysis, planning, and productivity use cases.
- Template discovery and launch paths are integrated into the application.
- The architecture can be extended with new skills, templates, providers, and output formats.
- Obsidian-compatible workflows support structured Markdown knowledge and project documentation.

## Data, Storage, and User History

- Authenticated storage associates conversations and activity with the correct user.
- Conversation and message APIs synchronize history between website and mobile.
- Text messages and small analytics records may be retained while generated binaries remain outside chat storage.
- Backend authorization checks enforce user-level data isolation.
- Account deletion supports removal of the account and associated stored data.
- Production data and environment configuration remain separate from deployment artifacts.

## Analytics, Administration, and Cost Control

- Analytics cover activity, conversations, messages, feature usage, and AI models.
- Administrative views provide visibility into members, permissions, and usage patterns.
- Budgets and provider monitoring help prevent unexpected AI costs.
- Health and readiness endpoints support production monitoring.
- Diagnostics cover authentication, AI providers, attachments, storage, and exports.
- Product or marketing analytics can be added without exposing secret keys in clients.

## AI Providers and Model Routing

- OpenRouter-compatible integration provides access to multiple AI model families.
- Configured GLM models and other enabled models can be supported.
- API credentials and provider configuration are managed on the backend.
- Model selection and fallback behavior can vary by feature and provider availability.
- Provider failures are normalized into understandable application messages.
- Provider and model preferences are presented consistently through application settings.

## Mobile Experience

- Flutter application for Android and iOS connected to the Eureka AI backend.
- Native access to authentication, Chat, Research, Compare, images, attachments, and history.
- Mobile dashboard, analytics, profile, settings, providers, skills, templates, and Obsidian workflows.
- Device file picker, download, and sharing support.
- Environment-aware API configuration supports local, testing, and production environments.
- Google Play App Bundle and iOS project foundations support mobile-store distribution.

## Security and Privacy

- API keys and secrets remain in server environment variables and are excluded from Git and client apps.
- HTTPS protects production data in transit.
- Private APIs validate authenticated sessions before returning user data.
- Mobile authentication exchanges browser sign-in state through a controlled backend route.
- Privacy, data-safety, account deletion, access instructions, and AI reporting support store compliance.
- Deployment packages exclude secrets, production data, temporary files, dependencies, and unnecessary build outputs.

## Deployment and Distribution

- Next.js standalone builds support cPanel and Phusion Passenger deployment.
- Restart handling and public health checks support deployment verification.
- GitHub repositories provide version control for website/backend and mobile development.
- Separate local, test, and production settings reduce environment crossover.
- Android releases use signed App Bundles for Google Play.
- iOS releases require Apple signing, Xcode archive validation, TestFlight, and App Store Connect.

## Documentation and Handover

- Obsidian-compatible documentation describes architecture, setup, features, frontend, backend, APIs, data, deployment, and conventions.
- Project context, current state, decisions, tasks, and handover notes support continuity.
- Documentation remains separate from runtime code and uses Markdown links suitable for Obsidian.
- Unverified deployment, database, or provider facts should be marked `TODO/Unknown` until confirmed.

## Current Product Direction

Eureka AI is a practical AI productivity platform rather than a single chatbot. Its value comes from combining multiple AI workflows, persistent cross-device history, exportable outputs, administrative controls, reusable skills, and provider flexibility in one branded web and mobile ecosystem.

Future development can extend organization workspaces, collaboration, subscription billing, advanced knowledge retrieval, richer analytics, additional providers, automated testing, and mobile distribution.
