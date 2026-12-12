### Task 08: Server-side Cloudflare Turnstile Siteverify helper

- [x] Completed

**Description**
Create `apps/web/src/lib/turnstile.ts` implementing canonical server-side verification against Cloudflare Turnstile's Siteverify API.

**Rationale**
Enforces fail-closed Turnstile validation (`success === true`, `action === "comment"`, and hostname allowlist check) at the Astro Worker BFF boundary (`spec.md` FR-3, `turnstile-spin` canonical contract).

**Technical Instructions**
1. Create `apps/web/src/lib/turnstile.ts`:
   - Default constant `DEFAULT_SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"`.
   - Export `resolveTurnstileConfig(locals?: App.Locals)`:
     - Reads `TURNSTILE_SECRET`, `TURNSTILE_HOSTNAMES`, and `TURNSTILE_SITEVERIFY_URL` from `locals?.runtime?.env` falling back to `import.meta.env`.
     - Parses comma-separated `TURNSTILE_HOSTNAMES` into a trimmed non-empty `Set<string>`.
   - Export `async function verifyTurnstileToken({ token, remoteIp, expectedAction, locals }): Promise<boolean>`:
     - Fail closed (`return false`) if `typeof token !== "string"`, `token.length === 0`, `token.length > 2048`, `!secret`, or `expectedHostnames.size === 0`.
     - `fetch(siteverifyUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(10_000), body: new URLSearchParams({ secret, response: token, ...(remoteIp ? { remoteip: remoteIp } : {}) }) })`.
     - Catch network errors, timeouts, non-2xx responses, or invalid JSON and return `false`.
     - Return `result.success === true && result.action === expectedAction && typeof result.hostname === "string" && expectedHostnames.has(result.hostname)`.

**Files Touched**
- Created: `apps/web/src/lib/turnstile.ts`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add canonical server-side Turnstile siteverify helper

- Implement fail-closed verifyTurnstileToken validating success, action, and TURNSTILE_HOSTNAMES
- Enforce 10s timeout and token length bounds per Cloudflare Turnstile guidelines
- Verified: npm run check:web
```
