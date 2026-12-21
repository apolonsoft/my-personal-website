### Task 08: Browser E2E & responsive verification

- [ ] Pending

**Description**
Verify the complete Mermaid diagrams and GFM tables experience in a real browser against the built local Astro Worker on both desktop and `375px` mobile viewports. No source files are modified in this task unless a real bug is discovered.

**Rationale**
Server-side Worker tests cannot execute browser JavaScript, Mermaid SVG layout, CSS computed spacing/overflow, CSP enforcement, or JS-disabled fallback rendering (`spec.md` US-1 through US-5).

**Technical Instructions**
1. Build and start the local Worker preview from the worktree (plus local API if testing Preview in Studio Admin):
   ```bash
   cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run build:web && npm run preview --workspace=apps/web -- --local --port 8788
   ```
   (And confirm no `mermaid` bundle is pulled into `apps/web/dist/_worker.js/`.)
2. **Desktop & Diagram Types (US-1):**
   - Open a post containing the `anonic-testrun-01-overview` `flowchart LR`, a `sequenceDiagram`, a `stateDiagram-v2`, and an `erDiagram`.
   - Confirm each renders as a legible SVG styled in the `cream-paper` (`#f8f8f2`) / `studio-ink` (`#1a1a1a`) palette, with horizontal scrolling inside `.mermaid-diagram` when wider than `42rem`.
3. **Zero-diagram network check (FR-2):**
   - Open a post with zero Mermaid blocks (e.g., prose + code + table) and confirm DevTools Network shows **zero** Mermaid JS chunk requests.
4. **GFM Table layout & `375px` mobile check (US-2):**
   - Verify crisp padding, subtle horizontal borders, bold header tint, inline `<strong>`/`<em>`/`<code>`/`<a>`, and left/center/right alignment.
   - Resize viewport to `375px` and confirm wide tables and wide flowcharts scroll inside `.table-scroll` / `.mermaid-diagram` with zero page-level horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).
5. **Studio Admin Preview & Invalid Syntax (US-3, US-4):**
   - Open **Preview** with valid Mermaid + table + invalid Mermaid syntax.
   - Confirm valid diagrams render identically to the published post, the invalid block keeps its `<pre><code>` fallback with a non-blocking `Mermaid diagram warnings:` banner, no bomb error SVG leaks into `document.body`, and Save/Publish still succeeds.
   - On the published post, confirm the invalid block falls back cleanly to `<pre><code>` with no reader-facing error banner while valid diagrams still render.
6. **CSP & JS-disabled check (US-4, US-5):**
   - Check DevTools Console/Issues for zero `unsafe-eval` or site JS errors.
   - Disable JavaScript in DevTools and reload: Mermaid blocks show readable `<pre><code>` source and GFM tables remain fully styled.

**Files Touched**
- None (verification task only).

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && ls -lh apps/web/dist/_astro/ | grep -i mermaid && npm run check:web
```
Plus completed browser checks above with results recorded in the task completion report.

**Prepared Git Commit**
```text
docs(spec): mark browser E2E verification complete for blog Mermaid and tables

- Verified desktop and 375px mobile SVG rendering, GFM table styles/alignment, zero-diagram network skip, Preview warnings, JS-disabled fallback, and CSP cleanliness
- Verified: npm run check:web
```
