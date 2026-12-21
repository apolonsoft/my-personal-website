# Blog Mermaid Diagrams & GFM Tables — Implementation Plan

| Field | Value |
| --- | --- |
| Feature branch | `feat/blog-mermaid-tables` |
| Worktree | `/home/ahmad/projects/my-personal-website-blog-mermaid-tables` |
| Date | 2026-12-21 |
| Source of truth | [Approved feature specification](./spec.md) |

## Preparatory Refactoring Assessment

Inspected the existing files touched by this feature before splitting tasks:

- `apps/web/src/lib/render-post-markdown.ts` (107 lines) — focused, single-function Markdown renderer with a local `Marked` instance and `SANITIZE_OPTIONS`.
- `apps/web/src/styles/global.css` (83 lines) — clean Tailwind v4 tokens and `.article-body` component rules.
- `apps/web/src/pages/blog/[...slug].astro` (52 lines) — minimal SSR page wrapping rendered HTML in `<BlogPost>`.
- `apps/web/src/components/admin/PostEditorModal.tsx` (471 lines) — self-contained preview tab with existing `AbortController` effect and `Code block warnings:` banner pattern.

All four files are clean and well-scoped. No preparatory refactor task is required.

## Architecture and Data Flow

### 1. Shared Server Markdown Pipeline (`apps/web/src/lib/render-post-markdown.ts`)

Both published posts and Studio Admin Preview continue flowing through `renderPostMarkdown(markdown: string): RenderedPost` with zero database migrations or API changes.

- **Mermaid fence interception:** Inside `renderer.code(token: Tokens.Code)`:
  1. Keep the existing `if (token.codeBlockStyle === "indented")` early return first so indented code blocks stay plain code.
  2. Parse `rawTag = token.lang?.trim().split(/\s+/, 1)[0] ?? ""` and `tag = rawTag.toLowerCase()`.
  3. When `tag === "mermaid"`, intercept **before** incrementing `fenceCount` and **before** calling `isHighlightableGrammar(tag)`. Emit:
     ```ts
     const fallback = Renderer.prototype.code.call(this, {
       ...token,
       lang: undefined,
       escaped: false,
     });
     return `<div class="mermaid-diagram">${fallback}</div>\n`;
     ```
     This keeps existing Prism `fenceCount` numbering stable, emits zero Prism unknown-language warnings, preserves literal characters (`&`, `<`, `>`, `"`, `-->`) via HTML escaping, and degrades cleanly to a readable `<pre><code>` block when browser JS is disabled or syntax fails.
- **GFM table horizontal scroll wrapper:** Override `renderer.table(token: Tokens.Table)` to wrap `Renderer.prototype.table.call(this, token)` in `<div class="table-scroll">...</div>\n`.
- **Sanitization (`SANITIZE_OPTIONS`):**
  - Add `allowedClasses.div = ["table-scroll", "mermaid-diagram"]`.
  - Allow `align` on `th` and `td` (`th: ["align"]`, `td: ["align"]`).
  - Add `transformTags` handlers for `th` and `td` that normalize `attribs.align` to lowercase and **delete** `attribs.align` whenever its value is not in `new Set(["left", "center", "right"])`. (This avoids `sanitize-html`'s quirk of emitting a bare boolean `<th align>` attribute when an enum value filter rejects an invalid value.)
  - Keep all existing XSS guards intact (no inline `style`, no `on*` handlers, no `<script>`, no `javascript:` URLs, no arbitrary classes).

### 2. Editorial Table & Diagram Styling (`apps/web/src/styles/global.css`)

Style both components inside `.article-body` using the warm editorial palette from `DESIGN.md` (`--color-cream-paper: #f8f8f2`, `--color-studio-ink: #1a1a1a`, `#ffffff` card white, `12px` radius):

- **Tables:**
  - `.article-body .table-scroll`: `width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid rgb(26 26 26 / 0.14); border-radius: 12px; background: #ffffff;`
  - `.article-body table`: `width: 100%; border-collapse: collapse; font-size: 0.95rem; line-height: 1.5; text-align: left;`
  - `.article-body thead`: `background: var(--color-cream-paper);`
  - `.article-body th, .article-body td`: `padding: 0.75rem 1rem; vertical-align: top; border-bottom: 1px solid rgb(26 26 26 / 0.12);`
  - `.article-body th`: `font-weight: 600; color: var(--color-studio-ink); border-bottom-color: rgb(26 26 26 / 0.22);`
  - `.article-body tbody tr:last-child td`: `border-bottom: 0;`
  - Explicit alignment rules: `.article-body th[align="left"], .article-body td[align="left"] { text-align: left; }`, `center`, and `right`.
- **Diagrams:**
  - `.article-body .mermaid-diagram`: `max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; padding: 1.25rem; border: 1px solid rgb(26 26 26 / 0.14); border-radius: 12px; background: #ffffff;`
  - `.article-body .mermaid-diagram pre`: `margin: 0; padding: 0; background: transparent; border-radius: 0;` (prevents double padding/box when showing the `<pre><code>` fallback)
  - `.article-body .mermaid-diagram svg`: `display: block; height: auto; margin-inline: auto;`

### 3. Lazy-Loaded Client Mermaid Module (`apps/web/src/lib/mermaid-client.ts`)

One shared browser-only module drives both published posts and Studio Admin Preview:

- Exports:
  ```ts
  export type MermaidRenderError = { diagram: number; message: string };
  export async function renderMermaidDiagrams(
    root: ParentNode,
    options?: { signal?: AbortSignal },
  ): Promise<MermaidRenderError[]>
  ```
- Queries `root.querySelectorAll<HTMLElement>(".mermaid-diagram:not([data-mermaid-rendered])")`. Returns `[]` immediately **without** executing `import("mermaid")` when empty.
- Dynamically imports `mermaid` (v11) once via a cached module-level promise (`let mermaidPromise: Promise<typeof import("mermaid")["default"]> | null = null`). Calls `mermaid.initialize(...)` once with:
  - `startOnLoad: false`
  - `securityLevel: "strict"` (CSP-safe without `unsafe-eval`; blocks raw HTML tags and JS click handlers)
  - `suppressErrorRendering: true` (throws errors to JS instead of injecting bomb error SVGs into `document.body`)
  - `theme: "base"` with `DESIGN.md` `themeVariables`:
    - `background: "#ffffff"`
    - `primaryColor: "#f8f8f2"`, `primaryTextColor: "#1a1a1a"`, `primaryBorderColor: "#1a1a1a"`
    - `lineColor: "#1a1a1a"`, `textColor: "#1a1a1a"`
    - `secondaryColor: "#bedbff"`, `secondaryTextColor: "#1a1a1a"`, `secondaryBorderColor: "#1a1a1a"`
    - `tertiaryColor: "#a4f4cf"`, `tertiaryTextColor: "#1a1a1a"`, `tertiaryBorderColor: "#1a1a1a"`
    - `clusterBkg: "#f8f8f2"`, `clusterBorder: "#1a1a1a"`
    - `edgeLabelBackground: "#ffffff"`, `mainBkg: "#f8f8f2"`, `nodeBorder: "#1a1a1a"`
    - `fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", "Helvetica Neue", Arial, sans-serif'`
    - `fontSize: "15px"`
- Iterates over each diagram container independently with a unique monotonic ID (`mermaid-svg-${++renderSeq}`):
  - Checks `options?.signal?.aborted` before and after `await mermaid.render(id, source)`.
  - Reads raw source from `container.querySelector("code")?.textContent?.trim() ?? ""` so HTML entities decode exactly once.
  - On success (when not aborted and `container.isConnected`):
    - Replaces `container.innerHTML = svg`, sets `container.dataset.mermaidRendered = "true"`.
    - Sets intrinsic width from SVG `viewBox` (`svgEl.viewBox?.baseVal?.width > 0` → `style.width = "${Math.ceil(vbWidth)}px"`, `style.maxWidth = "none"`, `style.height = "auto"`) so wide `flowchart LR` diagrams scroll horizontally rather than shrinking text into illegibility.
    - Invokes `bindFunctions?.(container)`.
  - On error:
    - Leaves the original `<pre><code>` fallback untouched inside `container`.
    - Defensively removes any stray `#${id}` or `#d${id}` elements from `document`.
    - Records `{ diagram: index + 1, message }` in the returned errors array.

### 4. Published Post Integration (`MermaidRenderer.astro` + `[...slug].astro`)

- `apps/web/src/components/MermaidRenderer.astro` renders a small `<script>` that locates `.article-body` and calls `renderMermaidDiagrams(articleBody)`.
- `apps/web/src/pages/blog/[...slug].astro` computes `const hasMermaid = htmlContent.includes('class="mermaid-diagram"');` and conditionally renders `{hasMermaid && <MermaidRenderer />}` inside `<BlogPost>`.
- Posts without Mermaid blocks emit zero Mermaid loader scripts and trigger zero Mermaid chunk downloads.

### 5. Admin Editor Preview Integration (`apps/web/src/components/admin/PostEditorModal.tsx`)

- Add `previewContainerRef = useRef<HTMLDivElement | null>(null)` and `mermaidErrors: MermaidRenderError[]` state (cleared whenever `tab !== "preview"` or new preview fetch starts).
- Add a `useEffect([tab, preview])` with an `AbortController` that calls `renderMermaidDiagrams(previewContainerRef.current, { signal: controller.signal })` after `preview.html` mounts, updating `mermaidErrors` only if not aborted.
- Render a non-blocking `Mermaid diagram warnings:` banner (matching the existing `Code block warnings:` styling) when `mermaidErrors.length > 0`. Saving and publishing remain enabled.

## Data Flow

```text
Stored Markdown (D1) / Unsaved Draft (Editor)
  └─> renderPostMarkdown(markdown)  [SSR / Cloudflare Worker]
        ├─ ```mermaid fenced blocks ─> <div class="mermaid-diagram"><pre><code>escaped</code></pre></div>
        ├─ GFM pipe tables          ─> <div class="table-scroll"><table>...align="left|center|right"...</table></div>
        ├─ other fenced blocks      ─> Prism highlighting / plain + code-block warnings
        └─ sanitizeHtml(...)        ─> strict allowlist + th/td align transformTags
  ├─> Published Post (/blog/[...slug]/)
  │     ├─ Tables: styled zero-JS immediately in SSR HTML
  │     └─ Diagrams: if hasMermaid, mounts <MermaidRenderer /> -> lazy import("mermaid") -> SVG or <pre><code> fallback
  └─> Admin Preview (/api/cms/preview -> PostEditorModal.tsx)
        ├─ Tables: styled immediately with identical .article-body CSS
        └─ Diagrams: useEffect -> lazy import("mermaid") -> SVG or <pre><code> fallback + author-only warning banner
```

## Affected Files and Task Order

| Task | Action and worktree-relative path | Responsibility |
| --- | --- | --- |
| Task 01 | Modify `apps/web/package.json`, `package-lock.json` | Add `mermaid` (`^11`) dependency to `@my-personal-website/web`. |
| Task 02 | Modify `apps/web/src/lib/render-post-markdown.ts` | Intercept Mermaid fences before Prism, wrap tables in `.table-scroll`, allowlist classes and validated `align`. |
| Task 03 | Modify `apps/web/src/styles/global.css` | Add editorial `DESIGN.md` CSS for tables, alignment, scroll wrappers, and Mermaid containers. |
| Task 04 | Create `apps/web/src/lib/mermaid-client.ts` | Shared lazy-loaded, CSP-safe Mermaid client renderer with editorial theme and error isolation. |
| Task 05 | Create `apps/web/src/components/MermaidRenderer.astro`, modify `apps/web/src/pages/blog/[...slug].astro` | Conditionally mount Mermaid client loader only on posts containing Mermaid diagrams. |
| Task 06 | Modify `apps/web/src/components/admin/PostEditorModal.tsx` | Enhance Preview diagrams with `AbortController` cancellation and non-blocking author warning banner. |
| Task 07 | Modify `apps/web/tests/fixtures/blog-api.mjs`, create `apps/web/tests/blog-mermaid-tables.test.mjs` | Verify built Worker routes for Mermaid placeholders, table markup/alignment, sanitization, and conditional loader omission. |
| Task 08 | Manual verification (no files modified) | Verify live desktop & `375px` mobile rendering, CSP, JS-disabled fallback, zero-diagram network check, and Preview error UX. |

## Testing Strategy

- **Build & type checks:** Run `npm run check:web` (`astro build && tsc && wrangler deploy --dry-run`) after each code task. Confirm Mermaid is code-split into `apps/web/dist/_astro/` client chunks and excluded from the SSR Worker bundle.
- **Worker HTTP tests:**
  - Regression: `node --test apps/web/tests/blog-highlighting.test.mjs` (all 6 existing tests must remain green).
  - New: `node --test apps/web/tests/blog-mermaid-tables.test.mjs` testing real built Worker routes (`/blog/<slug>/` and `POST /api/cms/preview`) for:
    - Mermaid interception (`<div class="mermaid-diagram"><pre><code>...`) with zero Prism warnings and stable `fenceCount` for subsequent code blocks.
    - Case-insensitive `mermaid` info string and trailing metadata ignored; indented Mermaid blocks remain plain code.
    - HTML entity/special-character preservation (`&`, `<`, `>`, `"`, `-->`, parentheses) matching the real `anonic-testrun-01-overview` flowchart.
    - Conditional omission of the Mermaid loader script on diagram-free posts (`highlight-sample`, `mixed-fences`).
    - `.table-scroll` wrapping, inline cell formatting (`<strong>`, `<em>`, `<code>`, `<a>`), preserved `align="left"|"center"|"right"`, and stripping of invalid `align` values, inline `style`, `on*` handlers, and `<script>` tags.
    - HTML parity between published posts and `/api/cms/preview`.
- **Browser E2E checks (Task 08):** Local Worker preview (`npm run preview --workspace=apps/web`) in Chrome covering desktop and `375px` mobile viewports, multiple Mermaid types (`flowchart LR`, `sequenceDiagram`, `stateDiagram-v2`, `erDiagram`), zero Mermaid JS requests on diagram-free posts, zero CSP `unsafe-eval` errors, JS-disabled `<pre><code>` + styled table fallback, invalid Mermaid Preview warning + public fallback, and horizontal scrolling without body overflow.

## Non-Goals

- Database schema changes, D1 migrations, post re-saves, or `apps/api` changes.
- Interactive pan/zoom lightboxes, fullscreen diagram modals, or SVG/PNG download buttons.
- Dark mode theming (site is light-only editorial per `DESIGN.md`).
- Non-standard Markdown table extensions or custom diagram DSLs beyond Mermaid.
- Replacing Prism for standard fenced code blocks.
