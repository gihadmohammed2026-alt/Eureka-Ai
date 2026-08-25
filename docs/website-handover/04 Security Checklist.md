# Eureka AI Security Checklist

- [ ] No `.env` files, API keys, cookies, SMTP passwords or OAuth secrets in Box or Git.
- [ ] Provider credentials remain server-only.
- [ ] Production authentication cannot fall back to development mock mode.
- [ ] Every sensitive API verifies the session and permission server-side.
- [ ] Conversation access verifies ownership.
- [ ] Supabase Row Level Security is enabled when Supabase is used.
- [ ] Image uploads require user consent.
- [ ] Attachment size, extension and MIME/content are validated.
- [ ] Generated binary files are excluded from Chat history.
- [ ] `/privacy`, `/api/health` and `/api/ready` remain public as intended.
- [ ] Account deletion requires explicit confirmation.
- [ ] Runtime data is backed up before deployment.
- [ ] Any exposed key is revoked and replaced immediately.
- [ ] Mobile signing files stay in protected private storage.

See [[SECURITY]] for the security model.
