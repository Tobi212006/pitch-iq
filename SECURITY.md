# Security Architecture

- **Secret Isolation**: Optional third-party API keys (`FOOTBALL_DATA_API_KEY`) live strictly in server-side `process.env` and are never exposed in client bundles or committed to Git.
- **HTTP Hardening**: Express disables `x-powered-by`, enforces `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, strict `Permissions-Policy`, and `64kb` JSON payload limits.
- **Rate Limiting**: All `/api/*` endpoints enforce per-IP sliding-window rate limiting (`120 req/min`).
- **Input Validation**: All route IDs and query filters are strictly parsed (`parsePositiveInt`, date regex, status allowlist) before processing.
- **Safe Error Handling**: Upstream errors are logged server-side and return generic sanitized HTTP responses to clients without stack traces or internal details.
- **URL & Rendering Safety**: External club crest URLs pass `safeExternalUrl` protocol validation (`http:`/`https:` only) with safe React JSX rendering (no raw HTML injection).
- **Zero-Trust Firestore Rules**: `firestore.rules` defaults to deny-all, requires verified authenticated identity (`email_verified == true`) for writes, enforces exact schema key allowlists (`hasAll` + `hasOnly`), path ID regex guards, numeric bounds, immutable ownership/timestamps (`request.time`), and rule-enforced `allow list` isolation (`resource.data.userId == request.auth.uid`).

> Please review and adapt `firestore.rules` before expanding to broad public multi-role usage.
