# Blog code highlighting implementation plan

| Branch | Date | Source of truth |
| --- | --- | --- |
| `feat/blog-code-highlighting` | 2026-12-10 | [Approved feature specification](./spec.md) |

## Architecture and data flow

1. **Package the languages.** The web workspace will directly declare the versions already in its lockfile, `@astrojs/prism@3.3.0` and `prismjs@1.30.0`. The Astro package owns tokenization. Its Node loader computes a module path and calls `require.resolve` and `require` at runtime. A small Vite plugin in the existing Astro config will expose `virtual:blog-prism-languages`. At build time, it uses Prism’s own component catalog and dependency sorter to emit static imports for the core and its ordered grammars. Its one export, `languages`, is the initialized registry. Only the server renderer imports it. An isolated probe using this import order and the official Astro highlighter passed for all nine acceptance languages in local `workerd` with this project’s compatibility settings.
2. **Render one Markdown body.** `renderPostMarkdown(markdown: string): RenderedPost` creates a request-local Marked renderer and warning list. Its code-block override handles fenced tokens, including those nested in lists or quotes. It resolves the first word of the fence info string against own grammar entries and aliases, then calls `runHighlighterWithAstro` from the package’s exported `@astrojs/prism/dist/highlighter` path. The official helper also supplies the Astro grammar. Explicit plain text and unresolved tags take an escaped plain-code path. The finished article passes through the existing sanitizer with a narrow allowance for Prism token classes. Both views use the same article CSS.
3. **Serve a published article.** The existing `getPostBySlug` lookup supplies stored Markdown to the renderer. The public page inserts `html` into its existing layout. This works for old posts on their next render and for readers with JavaScript disabled. The CMS continues storing Markdown and its usual publish operation continues invalidating public page caches.
4. **Preview an unsaved edit.** On opening Preview, the editor posts its current `content` to `/api/cms/preview`. The Astro endpoint verifies an active admin through the existing `getAuthenticatedProfile` and upstream `/api/profile/me`. It locally renders the submitted string. The browser displays the returned article and renders each warning separately as React text. Switching to Write or closing the modal cancels the request. Only the latest active request may update the preview, including error state.

## Preview contract

| Item | Contract |
| --- | --- |
| Request | `POST /api/cms/preview`, same-origin session cookie, JSON object `{ content: string }`. An empty string is valid. |
| Success | `200`, JSON `{ html: string, warnings: Array<{ block: number, language: string \| null }> }`. Block numbers count fences from one in document order. A null language means the label was missing. A string contains the original, unrecognized label. |
| Errors | JSON `{ detail: string }`. Return `401` when the existing session helper cannot verify a profile, `403` for a verified non-admin, `400` for malformed JSON or an invalid content field, and `500` for a rendering failure. |
| Privacy | Use the existing `PRIVATE_NO_STORE_CACHE_CONTROL` value on every endpoint response. Preview performs a profile read and never saves or publishes a post. Warnings travel only in the admin response. |

## Affected files and task order

| Task | Action and worktree-relative path | Responsibility |
| --- | --- | --- |
| T001 | Modify `apps/web/package.json` | Declare the official package and the grammar catalog it uses. |
| T002 | Modify `package-lock.json` | Synchronize the npm workspace lock. |
| T003 | Modify `apps/web/astro.config.mjs` | Package the dependency-ordered languages for SSR. |
| T004 | Modify `apps/web/src/env.d.ts` | Type the virtual registry alongside the Astro environment bindings. |
| T005 | Create `apps/web/src/lib/render-post-markdown.ts` | Render and sanitize Markdown and collect fence diagnostics. |
| T006 | Modify `apps/web/src/pages/blog/[...slug].astro` | Serve the shared renderer’s HTML for published posts. |
| T007 | Modify `apps/web/src/styles/global.css` | Apply one readable token palette in both article containers. |
| T008 | Create `apps/web/src/pages/api/cms/preview.ts` | Authenticate the preview and serve private JSON. |
| T009 | Modify `apps/web/src/components/admin/PostEditorModal.tsx` | Request previews, display warnings and preserve unsaved edits. |
| T010 | Create `apps/web/tests/fixtures/blog-api.mjs` | Provide deterministic local post and profile responses. |
| T011 | Create `apps/web/tests/blog-highlighting.test.mjs` | Verify the built Astro Worker through its actual public and admin routes. |

## Verification and review focus

| Spec coverage | Check and owner |
| --- | --- |
| FR-001, FR-002, AC-001 | T003 checks the actual grammar registry. T006 and T011 check first-response token markup for JavaScript, TypeScript, Python, Java, Rust, PHP, Bash, JSON, and CSS, including alias equivalence. T007 and T009 compare computed colors on the same tokens in both views. |
| FR-004, AC-002 | T005 and T011 cover mixed valid, missing, unknown and explicit plain labels in one post. Include nested fences and ordinary indented code so author warnings point to the right block. T009 verifies warnings allow saving. |
| FR-003, AC-003 | T009 exercises a delayed first response overtaken by a second preview, cancellation, and recovery after correcting a tag. T011 verifies previewing an edit does not change the published post. |
| FR-005, AC-004 | T005 and T011 check literal markup characters, meaningful whitespace, inline backticks, and existing image/link sanitization. T007 checks overflow on a 375 px viewport. |
| FR-006, AC-005 | T008 and T011 cover valid, missing, expired and non-admin sessions, malformed requests, and private cache headers. T009 tests a network failure and retry with the same unsaved draft. |

Run `rtk proxy npm run check:web` for the Astro build, TypeScript, and Wrangler dry run. Run `rtk proxy node --test apps/web/tests/blog-highlighting.test.mjs` against the built output. The installed Wrangler test harness can bind the local fixture Worker as `API`. Use the real local editor for browser-only checks of computed color, stale requests, publishing with warnings, and horizontal scrolling. The detailed commands and expected results are in the [task index](./tasks/index.md).

## Scope

Implementation is confined to the existing public post page, admin Preview, and their shared server-side rendering. FastAPI endpoints, database migrations, Markdown rewrites, a theme picker, and client-side grammar downloads fall outside this feature. The authenticated preview lives at a sibling of `/api/cms/posts` so authors can still use `preview` as a post slug.
