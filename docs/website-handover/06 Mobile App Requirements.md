# Eureka AI Mobile App Requirements

## Implemented journeys

- Login and session restoration.
- Dashboard, Chat, History, Analytics, Profile and Settings.
- Chat, Research, Compare and Image composer modes.
- Native attachments with validation and image consent.
- Shared web/mobile history through the production backend.
- Real PDF and DOCX generation and native save flow.
- Image save/share actions.
- Obsidian folder selection and Markdown export.
- Account deletion and AI-response reporting.

## Environments

- Development: Android emulator host bridge and mock authentication.
- Staging: explicit backend URL required.
- Production: HTTPS backend at `reeka.eureka.digital`.

## Store delivery

- Android source version: `1.0.2+3` in the inspected clean copy.
- Google Play requires AAB signing, listing, policy declarations, countries and rollout.
- Apple requires Xcode archive, Bundle ID, signing and App Store Connect review.
