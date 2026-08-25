# Eureka AI Architecture

## System boundaries

```text
Web browser ----\
                 >---- Eureka AI Next.js backend ---- OpenRouter
Flutter mobile -/                |
                                  +---- JSON runtime storage or Supabase
                                  +---- SMTP/Sendmail authentication email
```

## Website/backend

- Next.js App Router, React and TypeScript.
- Protected API routes use signed sessions and server-side authorization.
- OpenRouter credentials remain on the backend.
- Chat, Research, Compare, image generation, attachments, analytics and account tools share the same backend.

## Mobile

- Flutter, Riverpod, GoRouter and Dio.
- Production API: `https://reeka.eureka.digital`.
- Development Android bridge: `http://10.0.2.2:3000`.
- Uses the same account and compatible conversation history as the website.

## Persistence

- Supabase when configured.
- Otherwise authenticated server JSON files under runtime `data/`.
- Runtime data is never part of source or documentation packages.
