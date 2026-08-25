# Security Model

Eureka AI uses a backend trust boundary. Browsers and mobile devices authenticate to the Eureka backend; they do not receive OpenRouter, SMTP, OAuth client secrets or session-signing secrets.

## Authentication

- Signed sessions protect application routes and APIs.
- Public routes are intentionally limited to Login/auth flows, Privacy, Health and Readiness.
- Production cannot use development's open or mock authentication behavior.

## Authorization

- Owner, Admin and Member permissions are enforced on the server.
- User conversation storage validates ownership for every read and write.
- Supabase deployments require restrictive RLS.

## Data protection

- Production transport uses HTTPS.
- Attachments are validated before use.
- Documents retain extracted text rather than binary payloads in History.
- Backups and runtime data stay outside shared documentation/source packages.

## Incident response

Revoke exposed credentials, preserve relevant logs without secrets, take a runtime backup, document the incident under `Incidents/`, and validate production after remediation.
