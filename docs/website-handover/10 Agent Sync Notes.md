---
title: Eureka AI Agent Handoff
project: Eureka AI
type: handoff
updated_at: 2026-08-24
from_agent: Codex
to_agent: Claude or Codex
---

# Handoff

## What Was Completed

- Added and deployed mobile authentication support, account deletion, AI-response reporting, and a public privacy policy.
- Verified backend typecheck/build and production health.
- Prepared a secret-free source folder for private Box transfer.

## What Is Currently Being Worked On

- Store-review support and release verification.

## Files Changed

- The Box copy adds `obsidian/Eureka-AI/` agent context files and an AGENTS vault-routing note.
- Production data, environment values, build output, and local tooling settings are excluded.

## Problems Encountered

- cPanel requires its alt-nodejs environment to build and Passenger restart handling.
- The live checkout may contain a generated `server.js`; do not discard it without checking the deployment configuration.

## Decisions Made

- Use Git for code history and Box only as a private source replica.
- Keep production storage and secrets outside transferred source folders.

## Exact Next Step

- Open this vault first, verify the active Git branch and deployment state, then run typecheck/build before any code deployment.
