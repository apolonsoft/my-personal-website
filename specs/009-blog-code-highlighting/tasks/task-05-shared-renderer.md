### Task T005 — Render and sanitize fenced Markdown

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Create `apps/web/src/lib/render-post-markdown.ts` |
| Depends on | T003, T004 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

One request-local renderer gives both entry points identical HTML and prevents warnings from one post or draft reaching another.

## Implementation

1. Export `type RenderedPost = { html: string; warnings: { block: number; language: string | null }[] }` and `renderPostMarkdown(markdown: string): RenderedPost`. Keep the fence counter and warnings local to each call. Use a fresh `Marked` instance with a `renderer.code` override.
2. For `codeBlockStyle === "indented"`, delegate to Marked’s default. For each fenced token, increment the one-based counter in document order. Use the first whitespace-delimited word of `token.lang`, normalize case for lookup and retain the original spelling for diagnostics. Let Marked handle inline code, nested Markdown and both fence delimiters.
3. Treat `text`, `plaintext`, `plain`, and `txt` as intentional plain text. Treat `astro` or an own, non-null object-valued grammar in the virtual registry as highlightable. Call `runHighlighterWithAstro(tag, token.text)` from `@astrojs/prism/dist/highlighter` for those tags. Wrap its HTML in `pre` and `code` without interpolating user-supplied attributes.
4. For a missing or unknown tag, append `{ block, language }` and generate escaped plain code. Use Marked’s default `Renderer.code` with `lang: undefined` and `escaped: false` so it escapes the literal input. Use the same plain path for intentional plain text without adding a warning. Preserve indentation and blank lines.
5. Apply the current public page’s `sanitize-html` tag, image and link policy to the complete rendered body. Allow `span` and allow only `token` plus the styling classes enumerated in T007 on spans. Keep author styles and unrelated class attributes out of the allowlist.

## Verification

- Run the smoke check below. Indented code must leave the fence counter alone. The literal angle brackets and ampersand must survive as escaped text. A second render must start with fresh diagnostics.
- `rtk proxy npm run check:web` must pass. T011 adds durable coverage for aliases, nested fences, literal content, and sanitizer behavior.

```sh
rtk proxy node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import config from './apps/web/astro.config.mjs';
const server = await createServer({ root: 'apps/web', configFile: false, plugins: config.vite.plugins, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const { renderPostMarkdown: render } = await server.ssrLoadModule('/src/lib/render-post-markdown.ts');
  const body = ['    indented', '', '```js', 'const n = 1', '```', '', '~~~javascritp', '<em>a & b</em>', '~~~', '', '```', 'sample', '```'].join('\n');
  const result = render(body);
  assert.deepEqual(result.warnings, [{ block: 2, language: 'javascritp' }, { block: 3, language: null }]);
  assert.match(result.html, /token keyword/);
  assert.match(result.html, /&lt;em&gt;a &amp; b&lt;\/em&gt;/);
  assert.deepEqual(render('```text\nexample\n```').warnings, []);
} finally { await server.close(); }
NODE
```

## Suggested commit

```text
feat(web): render highlighted Markdown with fence warnings

Use Astro Prism for known languages, retain literal code through sanitization, and collect per-render diagnostics for the editor.
```
