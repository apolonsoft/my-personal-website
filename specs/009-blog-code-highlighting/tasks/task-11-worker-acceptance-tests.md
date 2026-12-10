### Task T011 — Exercise published posts and previews in the built Worker

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Create `apps/web/tests/blog-highlighting.test.mjs` |
| Depends on | T006, T007, T008, T009, T010 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

A successful Node import or Wrangler dry run cannot show whether grammar tokens survive Markdown sanitization, authentication, SSR bundling and the production route. These regression checks exercise all four.

## Implementation

1. Use `node:test`, `node:assert/strict`, the T010 fixture and the web workspace’s existing Wrangler `createTestHarness`. Resolve worktree paths from `import.meta.url`. Run `apps/web/wrangler.json` as the primary Worker with `bindingOverrides: { API: "blog-api-fixture" }`. Add an inline Wrangler config named `blog-api-fixture` whose absolute `main` is the fixture module and whose compatibility date is `2025-10-08`. Start the harness locally and always `close()` it in teardown.
2. Fetch `/blog/highlight-sample/` as raw HTML. Submit `sampleMarkdown` to `/api/cms/preview` with cookie `apolonsoft_session=fixture-admin`. Assert `200`, private preview headers, an empty warning list, token spans in each of the nine examples, and inclusion of that same rendered article HTML in the public response. Compare `js` with `javascript` and `ts` with `typescript` for identical code.
3. Submit `mixedMarkdown` from T010 and fetch `/blog/mixed-fences/`. Assert the two original one-based warning records in the response JSON, identical article HTML in both views, and absence of author warning UI on that public article. Correct the tags in a later preview and assert the warnings clear. Cover a nested fence, ordinary indented code and two distinct simultaneous drafts to catch index drift or warning leakage.
4. Assert literal `<em>a & b</em>`, indentation and blank lines in plain and highlighted code, inline backtick semantics, and ordinary allowed links and images. Confirm author style attributes are stripped while token classes survive. Use an empty draft and a post containing only prose as controls.
5. Check missing and expired cookies, the fixture viewer, malformed JSON, and a non-string `content`. Assert `401`, `403` or `400` as specified, `private, no-store` on each response, and an error shape with no rendered article. Fetch the published post again after previewing a distinct draft and confirm the published body still matches the fixture.

## Verification

- `rtk proxy npm run check:web` followed by `rtk proxy node --test apps/web/tests/blog-highlighting.test.mjs` must pass using the built Worker and local service binding.
- `rtk proxy uv --directory apps/api run --frozen pytest -q` must pass. Finish the T007 and T009 browser checks with the built local Worker for computed colors, narrow screens, error recovery, and request ordering.

## Suggested commit

```text
test(web): verify syntax highlighting across published and draft routes

Exercise the production Worker with a local API binding and pin language coverage, literal text, private access and preview parity.
```
