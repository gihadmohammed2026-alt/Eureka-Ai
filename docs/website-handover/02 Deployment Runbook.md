# Eureka AI Deployment Runbook

## Before deployment

1. Confirm repository, remote, branch and intended commit.
2. Back up production `data/` and environment configuration.
3. Run dependency installation, typecheck and production build.
4. Confirm the deployment archive contains no `.env`, `data/`, signing files or Git metadata.

## cPanel

- Application path: `/home/eureka/reeka.eureka.digital`.
- Runtime: Node.js 24 with Phusion Passenger.
- Preserve `data/` during every release.
- Restart after installation with `touch tmp/restart.txt`.

## Verification

- `GET https://reeka.eureka.digital/api/health` returns HTTP 200.
- `GET https://reeka.eureka.digital/api/ready` returns the expected readiness state.
- Protected API calls without a session return HTTP 401.
- Test Login, Chat, History, files, Research, Compare and Images using a disposable account.

## Mobile releases

- Android uses a signed AAB and Google Play Console rollout.
- iOS requires macOS/Xcode, signing and App Store Connect.
- Never distribute signing keys through this vault.
