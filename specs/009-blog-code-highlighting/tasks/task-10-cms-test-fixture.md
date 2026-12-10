### Task T010 — Supply a deterministic local CMS fixture

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Create `apps/web/tests/fixtures/blog-api.mjs` |
| Depends on | T002 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

The built Astro Worker normally reads posts and verifies sessions through its API service binding. A small read-only fixture lets the route tests use that boundary without editing a CMS database.

## Implementation

1. Export `sampleMarkdown` with known tokens for all nine languages in AC-001, including a JavaScript keyword and string for the color comparison. Export `mixedMarkdown` with the four fences from AC-002. Export a default Worker with a `fetch` method.
2. Serve valid `ApiPost` records at `GET /api/posts/highlight-sample` and `GET /api/posts/mixed-fences`, using `sampleMarkdown` and `mixedMarkdown` respectively. Supply a minimal public profile at `GET /api/profile`. Use deterministic dates and safe local image paths. Other slugs return `404`.
3. Implement `GET /api/profile/me` with synthetic bearer values `fixture-admin` and `fixture-viewer` returning profiles with roles `admin` and `viewer`. Missing or expired fixture credentials return `401`. Reject writes, so any attempt to persist a preview is observable.

## Verification

- `rtk proxy node --check apps/web/tests/fixtures/blog-api.mjs` must pass.
- Run the fixture check below. It must serve the exact exported body, distinguish the synthetic sessions, and reject a post mutation.

```sh
rtk proxy node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import api, { sampleMarkdown, mixedMarkdown } from './apps/web/tests/fixtures/blog-api.mjs';
const call = (path, init) => api.fetch(new Request(`https://fixture.test${path}`, init));
assert.equal((await (await call('/api/posts/highlight-sample')).json()).content, sampleMarkdown);
assert.equal((await (await call('/api/posts/mixed-fences')).json()).content, mixedMarkdown);
for (const role of ['admin', 'viewer']) assert.equal((await (await call('/api/profile/me', { headers: { Authorization: `Bearer fixture-${role}` } })).json()).role, role);
assert.equal((await call('/api/profile/me')).status, 401);
assert.equal((await call('/api/posts/highlight-sample', { method: 'PATCH' })).status, 405);
NODE
```

## Suggested commit

```text
test(web): add a local CMS fixture for blog previews

Serve a fixed published post and synthetic profile responses through the Worker API binding for reproducible route checks.
```
