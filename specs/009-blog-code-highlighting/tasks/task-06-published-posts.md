### Task T006 — Serve highlighted HTML on published posts

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Modify `apps/web/src/pages/blog/[...slug].astro` |
| Depends on | T005 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

This dynamic route receives CMS Markdown at request time. Astro’s build-time Markdown settings do not process the string passed to its template.

## Implementation

1. Import `renderPostMarkdown` and remove the page-local `marked` and `sanitize-html` calls. After `getPostBySlug`, render `post.body` once when the post exists.
2. Pass only the result’s `html` into the existing `Fragment set:html` inside `BlogPost`. Preserve the route’s slug lookup, metadata, 404 response, and existing public cache behavior.

## Verification

- `rtk proxy npm run check:web` must build and type-check the dynamic route.
- Using the local Worker setup in the task index, open an existing published post with a tagged JS fence. In View Source or the raw HTTP response, find `pre`, `code` and a `token keyword` span. An untagged block must render literally and an unknown slug must return HTTP 404. T007 provides the token colors.

## Suggested commit

```text
feat(blog): serve highlighted code in published articles

Render stored Markdown with the shared server helper so existing and new posts deliver syntax tokens in their initial HTML.
```
