### Task 07: Add Worker fixture & tests for Mermaid and tables

- [x] Completed

**Description**
Extend `apps/web/tests/fixtures/blog-api.mjs` with a deterministic post containing Mermaid diagrams (including the `anonic-testrun-01-overview` `flowchart LR`), indented Mermaid code, mixed Prism fences, and GFM tables (including alignment markers and unsafe HTML), then create `apps/web/tests/blog-mermaid-tables.test.mjs` to exercise the real built Astro Worker routes.

**Rationale**
Locks down server-side rendering parity, sanitization, warning numbering stability, entity preservation, and conditional loader omission (`spec.md` US-1, US-2, US-4, US-5, FR-1, FR-5, FR-8).

**Technical Instructions**
1. Update `apps/web/tests/fixtures/blog-api.mjs`:
   - Export `mermaidAndTablesMarkdown` containing:
     - The real `flowchart LR` block from `anonic-testrun-01-overview` (including `&` and parentheses in labels).
     - An uppercase/metadata fence (` ```MERMAID title="extra" ` with a `sequenceDiagram`).
     - A 4-space indented code block containing `flowchart TD`.
     - An untagged fence and a `js` fence to prove `fenceCount` numbering is unaffected by Mermaid blocks.
     - A GFM table with `:---`, `:---:`, `---:` alignment markers and inline `<strong>`, `<em>`, `<code>`, and `<a>` inside cells.
     - Unsafe markup (`<script>alert(1)</script>`, `<td align="justify" style="color:red" onclick="alert(1)">`).
   - Register `["mermaid-and-tables", makePost(3, "mermaid-and-tables", "Mermaid and Tables", mermaidAndTablesMarkdown)]` in `POSTS`.
2. Create `apps/web/tests/blog-mermaid-tables.test.mjs` following the exact `createTestHarness` pattern from `apps/web/tests/blog-highlighting.test.mjs`:
   - Test 1: Public `/blog/mermaid-and-tables/` and `POST /api/cms/preview` produce identical rendered HTML (`publicHtml.includes(preview.html)`), emit `<div class="mermaid-diagram"><pre><code>...` for both `mermaid` and `MERMAID title="extra"` fences with zero Prism token spans inside Mermaid blocks, and keep `&amp;`/`&lt;`/`&gt;` properly escaped.
   - Test 2: Mermaid fences do **not** emit Prism warnings, and `fenceCount` for subsequent code blocks stays exact (the untagged fence is reported as `{ block: 1, language: null }`). Indented `flowchart TD` stays a plain `<pre><code>` without `.mermaid-diagram`.
   - Test 3: Posts **without** Mermaid blocks (`/blog/highlight-sample/`, `/blog/mixed-fences/`) do **not** include any Mermaid loader script reference, while `/blog/mermaid-and-tables/` **does**.
   - Test 4: GFM table renders inside `<div class="table-scroll"><table>`, preserves `<strong>`, `<em>`, `<code>`, `<a>`, preserves `align="left"`, `align="center"`, and `align="right"` on `th`/`td`, and strips invalid `align` values (no bare `<th align>` or `align="justify"`), `style`, `onclick`, and `<script>`.
   - Test 5: Existing highlighting suite `apps/web/tests/blog-highlighting.test.mjs` still passes unchanged.
3. Run both test suites against the built Worker.

**Files Touched**
- Modified: `apps/web/tests/fixtures/blog-api.mjs` — add `mermaidAndTablesMarkdown` export and `mermaid-and-tables` fixture post.
- Created: `apps/web/tests/blog-mermaid-tables.test.mjs` — Worker acceptance tests covering Mermaid placeholders, conditional loading, warning stability, table wrapper/alignment, and sanitization.

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/blog-mermaid-tables.test.mjs
```
Expected: build/typecheck/dry-run pass and 100% of tests in both test files pass (0 failures).

**Prepared Git Commit**
```text
test(web): add Worker tests for Mermaid placeholders and GFM tables

- Add mermaid-and-tables fixture post to apps/web/tests/fixtures/blog-api.mjs
- Add apps/web/tests/blog-mermaid-tables.test.mjs verifying HTML parity, entity escaping, warning numbering, conditional loader omission, table scroll wrapper, alignment, and XSS stripping
- Verified: npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/blog-mermaid-tables.test.mjs
```
