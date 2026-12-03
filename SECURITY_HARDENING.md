# HabitFlow security hardening (HF-01 to HF-05)

This change set hardens API request rates, JWT configuration, Web Push subscriptions,
and habit date/schedule validation without changing the product flows.

## Changes

- HF-01: global API throttle (120 requests/minute per client IP) and stricter
  limits on registration and login (5 requests/minute per client IP).
- HF-02: a Push endpoint can only be updated by its existing owner. Concurrent
  duplicate registration is rejected instead of transferring ownership.
- HF-03: subscription DTO validation and HTTPS/provider-host allowlisting before
  storing or sending a Web Push request. Network-level egress restrictions should
  also be enabled in the hosting environment.
- HF-04: removed the known JWT fallback. The API fails at startup unless
  JWT_ACCESS_SECRET is configured and contains at least 32 bytes.
- HF-05: validates weekdays as unique integers from 0 to 6, validates reminder
  times, and parses completion dates strictly as real YYYY-MM-DD calendar dates.

## Deployment requirements

- Keep JWT_ACCESS_SECRET configured in the Render service environment. Use a
  randomly generated value of at least 32 bytes. Do not put the value in source
  control, logs, tickets, or this document.
- Keep VAPID_PRIVATE_KEY secret and VAPID_PUBLIC_KEY public.
- Deploy the backend through the normal Render pipeline after review.
- Verify login, registration, habit CRUD, completion/uncompletion, and browser
  Push subscription on a test account after deployment.
- Confirm the production browser Push provider hostname is included in the
  allowlist before rollout. Add only documented provider domains, not arbitrary
  hostnames.

## Validation still required

Run the backend TypeScript build and automated tests in CI. Perform post-deploy
smoke tests with dedicated test accounts. This patch does not claim that a
production penetration test has been completed.
