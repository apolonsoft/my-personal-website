# Feature Specification: Blog Mermaid Diagrams & GFM Tables

| Field | Value |
| --- | --- |
| Feature branch | `feat/blog-mermaid-tables` |
| Worktree | `/home/ahmad/projects/my-personal-website-blog-mermaid-tables` |
| Created | 2026-12-21 |
| Status | Approved on 2026-12-21 |

## Overview

Enable rendering of **all Mermaid diagram types** (flowcharts, sequence, state, class, ER, Gantt, pie, mindmap, etc.) and properly styled **GitHub Flavored Markdown (GFM) tables** in both published blog posts and the Studio Admin editor Preview.

Work is scoped strictly to `apps/web`. No database migrations, re-saves of existing posts, or `apps/api` changes are required.

## Current State (Relevant Findings)

- **Shared Markdown renderer:** `renderPostMarkdown` in `apps/web/src/lib/render-post-markdown.ts` uses `marked` (`^18.3.0`), `@astrojs/prism` + `prismjs`, and `sanitize-html` (`^2.18.2`). It is shared by both published post SSR (`apps/web/src/pages/blog/[...slug].astro`) and the admin preview endpoint (`apps/web/src/pages/api/cms/preview.ts`, consumed by `apps/web/src/components/admin/PostEditorModal.tsx`).
- **Mermaid blocks render as raw highlighted code:** Because Prism bundles a `mermaid` grammar, fenced ```` ```mermaid ```` blocks (such as the `flowchart LR` on `/blog/anonic-testrun-01-overview/`) match `isHighlightableGrammar("mermaid")` and render as syntax-highlighted `<pre><code>` text rather than SVG diagrams.
- **Tables render unstyled and un-wrapped:** `marked` already parses GFM pipe tables into valid semantic `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, and `<td>` elements, and `sanitize-html` keeps those tags. However:
  - Tailwind CSS v4 Preflight resets cell padding and borders to `0`, and `.article-body` in `apps/web/src/styles/global.css` has zero CSS rules targeting tables.
  - Bare `<table>` elements have no horizontal scroll container, so wide tables overflow on narrow viewports.
  - `sanitize-html` strips `align` attributes used for GFM column alignment (`:---`, `:---:`, `---:`), causing headers and cells to lose author-specified alignment.
- **CSP constraint:** The live site's Content Security Policy blocks `unsafe-eval` (`script-src`). Client-side Mermaid rendering must avoid `eval` and enforce `securityLevel: "strict"`.

## Answered Clarifications

1. **Diagram scope:** Support **all Mermaid diagram types** provided by official `mermaid` (not only flowcharts).
2. **Rendering strategy:** **Lazy-loaded client-side `mermaid`** (Option B), loaded only when a page or preview contains at least one `mermaid` block. Pages without diagrams load zero Mermaid JavaScript, and JS-disabled browsers see a clean `<pre><code>` fallback.
3. **Admin Preview & invalid syntax:** Diagrams and tables render identically in published posts and the admin editor Preview. Invalid Mermaid syntax shows a **non-blocking author warning** in Preview (matching existing code-block warnings) and falls back cleanly to the raw `<pre><code>` block on published posts.
4. **Layout & styling:** Tables and diagrams stay within the `42rem` `.article-body` column with horizontal scrolling (`overflow-x: auto`) when wider than the column. Both follow the site's warm editorial `cream-paper` (`#f8f8f2`) / `studio-ink` (`#1a1a1a`) palette from `DESIGN.md`, preserving GFM left/center/right column alignment on tables.

## Approaches Considered

| Option | Summary | Trade-off |
| --- | --- | --- |
| **A. Server-side SVG in Cloudflare Worker** | Render Mermaid fences to SVG on the Worker using a pure-JS Mermaid renderer. | Zero client JS and works with JS off, but only supports a subset of Mermaid diagram types and increases Worker bundle size. |
| **B. Lazy-loaded client-side `mermaid` + semantic HTML placeholders + CSS table styling (chosen)** | Intercept ```` ```mermaid ```` fences on the server to emit sanitized `<pre><code>` placeholders; dynamically import official `mermaid` in the browser only when placeholders exist; style GFM tables with pure HTML/CSS and a scroll wrapper. | Full official Mermaid diagram coverage, zero Mermaid JS loaded on pages without diagrams, clean `<pre><code>` fallback with JS off or invalid syntax, shared server/client rendering across published posts and Preview, and zero-JS styled tables. |
| **C. Headless browser pre-rendering at save/build time** | Render Mermaid SVGs via Chromium on publish or CI build. | Requires Chromium or an external rendering service incompatible with the Cloudflare Workers architecture and complicates unsaved draft previews. |

## User Stories & Acceptance Criteria

### US-1: Reader views Mermaid diagrams in a published blog post
- **Given** a published post containing a ```` ```mermaid ```` block — including the `flowchart LR` diagram from `/blog/anonic-testrun-01-overview/` and other Mermaid types such as `sequenceDiagram`, `stateDiagram-v2`, or `erDiagram` —
- **When** the reader opens the post in a browser with JavaScript enabled,
- **Then** the block renders as a legible SVG diagram styled in the `cream-paper` / `studio-ink` editorial theme within the `42rem` `.article-body` column, scrolling horizontally inside its container if wider than the column.
- **And** posts with zero ```` ```mermaid ```` blocks do **not** download the Mermaid JavaScript bundle.

### US-2: Reader views GFM tables in a published blog post
- **Given** a published post containing a GFM pipe table (including inline `<strong>`, `<em>`, `<code>`, and `<a>` inside cells and `:---` / `:---:` / `---:` alignment markers),
- **When** the reader opens the post (with or without browser JavaScript enabled),
- **Then** the table renders as semantic HTML inside a horizontal scroll wrapper with crisp cell padding, readable typography, subtle `studio-ink` borders and header separation matching `DESIGN.md`, and preserved left/center/right column alignment.
- **And** on narrow viewports (e.g. `375px`), wide tables scroll horizontally inside their wrapper without causing page-level horizontal overflow.

### US-3: Author previews Mermaid diagrams and tables in Studio Admin
- **Given** an authenticated admin editing a draft containing Mermaid blocks and GFM tables in `PostEditorModal.tsx`,
- **When** the admin switches from **Write** to **Preview**,
- **Then** Mermaid diagrams and GFM tables render with visual parity to published posts.
- **And** editing the draft and reopening Preview reflects the latest draft content with no stale SVGs or leaked Mermaid temporary error nodes.

### US-4: Graceful fallback for invalid Mermaid syntax and JS-disabled browsers
- **Given** a draft or published post containing invalid Mermaid syntax,
- **When** the author opens **Preview**,
- **Then** the invalid block retains its readable raw `<pre><code>` fallback, a non-blocking author warning identifies the diagram block and syntax error, any other valid diagrams in the draft still render, and publishing still succeeds.
- **When** a reader opens a published post containing invalid Mermaid syntax,
- **Then** the invalid block falls back cleanly to its raw `<pre><code>` code block with no reader-facing error banner, no leaked Mermaid error SVG in the DOM, and other valid diagrams on the same page still render.
- **When** a reader opens any post with browser JavaScript disabled,
- **Then** Mermaid blocks appear as readable `<pre><code>` code blocks and GFM tables render fully styled.

### US-5: Sanitization, CSP, and backwards compatibility
- **Given** Mermaid diagrams or GFM tables containing special characters, HTML entities, or untrusted markup,
- **When** rendered in published posts or Preview,
- **Then** Mermaid runs with `securityLevel: "strict"` and requires no `unsafe-eval`.
- **And** untrusted HTML/attributes (`<script>`, inline `style`, `on*` event handlers, `javascript:` URLs) are stripped by `sanitize-html`.
- **And** ```` ```mermaid ```` fences do **not** emit Prism "unrecognized language tag" warnings.
- **And** existing posts stored in D1 (including `anonic-testrun-01-overview`) render correctly immediately with no database migration or post re-save.

## Functional Requirements

- **FR-1 Mermaid Fence Interception:** `renderPostMarkdown` intercepts fenced code blocks whose first info-string token is `mermaid` (case-insensitive, ignoring trailing tokens) before Prism highlighting. It emits a sanitized semantic container holding the literal escaped Mermaid source (degrading cleanly as `<pre><code>` when JS is disabled) and does not emit a Prism unknown-language warning.
- **FR-2 Lazy-Loaded Client-Side Enhancement:** Client enhancement dynamically imports `mermaid` only when at least one Mermaid placeholder exists in the rendered article or preview DOM. Zero Mermaid JS is requested on posts without Mermaid blocks.
- **FR-3 Shared Mermaid Configuration & Editorial Theme:** One shared client module configures Mermaid with `startOnLoad: false`, `securityLevel: "strict"`, and `DESIGN.md` tokens (`#f8f8f2` cream paper, `#ffffff` card white, `#1a1a1a` studio ink, sans-serif font stack) for both published posts and Studio Admin Preview.
- **FR-4 Error Isolation & Preview Warnings:** Each Mermaid block renders independently with a unique ID. On render error, the block retains its raw `<pre><code>` fallback and cleans up any temporary DOM error element Mermaid inserts. Preview collects diagram render failures into a non-blocking author warning banner; published posts suppress error banners.
- **FR-5 Table Scroll Wrapper & Alignment Preservation:** `renderPostMarkdown` wraps every rendered `<table>` in a horizontal scroll container (e.g., `<div class="table-scroll">`) and preserves GFM column alignment (`left`, `center`, `right`) on `<th>` and `<td>` via allowlisted attributes or classes without permitting arbitrary inline `style` or arbitrary classes.
- **FR-6 Editorial Table Styling:** `.article-body` CSS in `apps/web/src/styles/global.css` styles `.table-scroll`, `table`, `thead`, `tbody`, `tr`, `th`, and `td` consistently with `DESIGN.md` — comfortable cell padding, subtle horizontal dividers, clear header styling, left-aligned default with preserved center/right alignment, and readable font sizing/line-height.
- **FR-7 Diagram Container Overflow & Sizing:** Mermaid containers stay within the `42rem` `.article-body` column with `overflow-x: auto` and legible intrinsic/minimum sizing so wide diagrams (such as `flowchart LR`) scroll cleanly rather than shrinking text into illegibility.
- **FR-8 Existing Feature Parity:** Existing Prism syntax highlighting, code-block warning numbering and behavior, `/api/cms/preview` authentication and `Cache-Control: private, no-store` headers, and public edge caching remain unchanged.

## Edge Cases

- **Mixed valid and invalid diagrams:** A single post with multiple Mermaid blocks where one has invalid syntax must still render all valid diagrams and cleanly fall back only the failing block.
- **Special characters and HTML entities:** Labels containing `&`, `<`, `>`, `"`, `-->`, or parentheses (e.g., `["iOS Simulator & iPhone"]`, `["CI Pipeline (--json / suite run)"]`) must survive HTML escaping and client decoding without double-escaping or XSS.
- **Indented code blocks:** Four-space indented code blocks containing Mermaid keywords remain plain indented code blocks and are not converted to diagrams.
- **Rapid Preview updates:** Rapid Write ↔ Preview toggles or edits in `PostEditorModal.tsx` cancel or discard stale async Mermaid renders cleanly so old diagrams or warnings never overwrite newer drafts.
- **Narrow viewports (`375px`):** Wide tables, long unbroken inline `<code>` spans inside table cells, and wide horizontal flowcharts scroll inside their containers without producing horizontal page overflow.
- **Zero-diagram posts:** Posts containing only prose, code blocks, and/or tables load zero Mermaid JS chunks.

## Non-Goals

- Database schema changes, D1 migrations, or `apps/api` changes.
- Interactive pan/zoom lightboxes, fullscreen diagram modals, or SVG/PNG download buttons.
- Dark mode theming (the site is light-only editorial per `DESIGN.md`).
- Non-standard Markdown table extensions or custom diagram DSLs beyond Mermaid.
- Replacing Prism for standard fenced code blocks.

## Calls Made by the Assistant (Please Check)

1. **`securityLevel: "strict"` for Mermaid:** Raw HTML tags and inline JS click handlers inside diagram definitions are disabled for XSS safety.
2. **Editorial light theme:** Mermaid uses the site's `DESIGN.md` palette (`#f8f8f2` cream canvas, `#ffffff` node cards, `#1a1a1a` ink strokes/text) instead of Mermaid's default purple/grey theme.
3. **Zero DB migration / re-save:** Existing published posts (including `anonic-testrun-01-overview`) render immediately from stored Markdown at request/render time.
4. **Separate warning counters:** `fenceCount` for Prism code-block warnings only tracks non-Mermaid fences; Mermaid syntax errors are reported separately in Preview as diagram warnings so existing code-block warning indices stay stable.
