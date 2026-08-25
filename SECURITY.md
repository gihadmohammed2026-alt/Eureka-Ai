# Security Model

Eureka AI uses a backend trust boundary. Browser clients authenticate to the Eureka AI backend and never receive OpenRouter, SMTP, OAuth client secrets, or session-signing secrets.

## Authentication

- Signed sessions protect application routes and APIs.
- Public routes are intentionally limited to authentication, privacy, health, and readiness workflows.
- Production cannot use development open or mock authentication behavior.

## Authorization

- Owner, Admin, and Member permissions are enforced on the server.
- User conversation storage validates ownership for every read and write.
- Supabase deployments require restrictive row-level security policies.

## Data Protection

- Production transport uses HTTPS.
- Attachments are validated before use.
- Conversation history retains extracted text rather than uploaded or generated binary payloads.
- Backups and runtime data stay outside shared documentation and source packages.

## Incident Response

Revoke exposed credentials, preserve relevant logs without secrets, take a runtime backup, document the incident, and validate production after remediation.
