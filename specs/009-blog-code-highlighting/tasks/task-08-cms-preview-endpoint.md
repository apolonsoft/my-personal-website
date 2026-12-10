### Task T008 — Expose a private authenticated preview endpoint

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Create `apps/web/src/pages/api/cms/preview.ts` |
| Depends on | T005 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

The editor needs to render unsaved Markdown with the production renderer. A sibling endpoint under `/api/cms/` keeps draft content private and preserves the existing posts-by-slug route.

## Implementation

1. Export `prerender = false` and an Astro `POST: APIRoute` handler. Verify `getAuthenticatedProfile(locals, cookies)` before reading or rendering the body. Return `401` for a null profile and `403` unless `profile.role === "admin"`.
2. Parse the request as JSON. Require an object with a string `content` property, accepting the empty string. Return `400` for malformed JSON or a wrong field type.
3. Call `renderPostMarkdown(content)`. Return its `html` and `warnings` as JSON on `200`. Use `{ detail: string }` for errors and a generic `500` for rendering failure. Give all success and error responses `Cache-Control: private, no-store` using `PRIVATE_NO_STORE_CACHE_CONTROL`. The only upstream request is the session helper’s profile read.

## Verification

- `rtk proxy npm run check:web` must pass. Against the local Worker, `rtk proxy curl -si -X POST -H 'Content-Type: application/json' --data '{"content":"sample"}' http://127.0.0.1:8788/api/cms/preview` must return `401` and `private, no-store` without a session.
- With the local admin signed in, submit a valid body and a body with a numeric `content` using the browser’s same-origin fetch. Expect `200` and `400` respectively, both private. An empty body string is a valid preview. T011 checks the response contract and verifies that an expired session cannot render a draft.

## Suggested commit

```text
feat(cms): render private previews for authenticated admins

Verify the existing admin session and render unsaved Markdown with private response headers and structured warnings.
```
