### Task 02: Intercept Mermaid fences & wrap/sanitize GFM tables

- [x] Completed

**Description**
Update `renderPostMarkdown` in `apps/web/src/lib/render-post-markdown.ts` to intercept ```` ```mermaid ```` fenced blocks before Prism highlighting, wrap rendered GFM tables in a horizontal scroll container, and preserve validated `left`/`center`/`right` column alignment while keeping existing sanitization strict.

**Rationale**
Fixes both root causes in the shared server pipeline used by published posts and `/api/cms/preview` (`spec.md` FR-1, FR-5, FR-8, US-1, US-2, US-4, US-5):
- Prism currently hijacks `mermaid` fences and emits raw highlighted text.
- `sanitize-html` currently strips `align` attributes on `th`/`td`, and bare `<table>` elements have no overflow scroll wrapper.

**Technical Instructions**
1. In `apps/web/src/lib/render-post-markdown.ts`:
   - Add a `const ALLOWED_TABLE_ALIGNS = new Set(["left", "center", "right"]);` constant.
   - Add a small helper `sanitizeTableCellAlign(tagName: string, attribs: sanitizeHtml.Attributes)` that lowercases `attribs.align` if present and deletes `attribs.align` when not in `ALLOWED_TABLE_ALIGNS` (avoiding `sanitize-html`'s bare `<th align>` quirk on rejected values).
   - Update `SANITIZE_OPTIONS`:
     - Add `div: ["table-scroll", "mermaid-diagram"]` to `allowedClasses`.
     - Add `th: ["align"]` and `td: ["align"]` to `allowedAttributes`.
     - Add `transformTags: { th: sanitizeTableCellAlign, td: sanitizeTableCellAlign }`.
   - In `renderer.code(token: Tokens.Code)`:
     - Keep `if (token.codeBlockStyle === "indented") return Renderer.prototype.code.call(this, token);` unchanged.
     - Compute `rawTag = token.lang?.trim().split(/\s+/, 1)[0] ?? ""` and `tag = rawTag.toLowerCase()`.
     - **Before** `fenceCount += 1` and **before** `isHighlightableGrammar(tag)`, add:
       ```ts
       if (tag === "mermaid") {
         const fallback = Renderer.prototype.code.call(this, {
           ...token,
           lang: undefined,
           escaped: false,
         });
         return `<div class="mermaid-diagram">${fallback}</div>\n`;
       }
       ```
   - Add `renderer.table(token: Tokens.Table)` override:
     ```ts
     table(token: Tokens.Table) {
       const html = Renderer.prototype.table.call(this, token);
       return `<div class="table-scroll">${html}</div>\n`;
     }
     ```
2. Run `npm run check:web` and `node --test apps/web/tests/blog-highlighting.test.mjs` to ensure existing highlighting and warning indices remain intact.

**Files Touched**
- Modified: `apps/web/src/lib/render-post-markdown.ts` — intercept Mermaid fences before Prism, wrap GFM tables in `.table-scroll`, allowlist classes, and filter `th`/`td` `align` attributes cleanly.

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs
```
Expected: build/typecheck/dry-run succeed and all 6 existing tests in `blog-highlighting.test.mjs` pass.

**Prepared Git Commit**
```text
feat(web): emit mermaid placeholders and wrapped aligned GFM tables

- Intercept fenced mermaid blocks before Prism and warning counting
- Wrap rendered GFM tables in div.table-scroll containers
- Allowlist div.table-scroll, div.mermaid-diagram, and validated th/td align values
- Verified: npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs
```
