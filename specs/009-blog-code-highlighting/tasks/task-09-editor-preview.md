### Task T009 — Show the current server preview in the editor

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Modify `apps/web/src/components/admin/PostEditorModal.tsx` |
| Depends on | T007, T008 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

The editor currently parses and sanitizes in a synchronous browser memo. It needs to display the shared server result while keeping an author’s unsaved text intact across slow or failed requests.

## Implementation

1. Remove the client runtime imports of `marked`, `sanitize-html` and their `useMemo`. Consume `RenderedPost` through an `import type`. Keep the existing `content` state as the source for the textarea and Save.
2. Opening the Preview tab clears the prior result and enters loading state. Use an effect for the active preview and current content to POST `{ content }` as JSON to `/api/cms/preview` with the same-origin cookie. Preserve the existing empty-draft message. Typing on the Write tab must not send preview requests.
3. Create an `AbortController` for each request and invalidate it in effect cleanup on tab change, draft change, or unmount. Guard success, errors and loading completion against stale or aborted requests. A non-OK response must show a useful error without presenting old HTML as the current draft.
4. Put only the server’s sanitized `html` in the existing `.article-body` container. In separate accessible text, list warnings by fence number, distinguishing a missing label from the supplied unknown tag. Use React text rendering for labels. Support retry by returning to Write and reopening Preview. The Save/Publish button keeps its existing save/upload controls.

## Verification

- `rtk proxy npm run check:web` must pass. `rtk proxy rg -l 'markup-templating|Unable to load the language' apps/web/dist/_astro -g '*.js'` should report zero matching browser chunks.
- In the signed-in local editor, preview mixed fences with two warnings, fix them before saving, and reopen Preview. The corrected draft must show the public palette and clear its warnings. Publish with a warning still present in a separate case and check that readers see only the article.
- Throttle the first preview, switch to Write, change a distinctive word, then reopen Preview and release the slow request. Only the second word may display. Repeat with a network failure, restore connectivity, and reopen Preview. The text must survive the failure and retry. Closing the modal during a request must discard its result.

## Suggested commit

```text
feat(admin): preview unsaved Markdown with the shared highlighter

Render server previews and author-only fence warnings while protecting the latest draft across cancellation, retries and tab changes.
```
