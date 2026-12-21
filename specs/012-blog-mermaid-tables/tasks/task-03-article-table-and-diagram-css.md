### Task 03: Add editorial table & diagram CSS

- [x] Completed

**Description**
Add `.article-body` styles in `apps/web/src/styles/global.css` for `.table-scroll`, `table`, `thead`, `tbody`, `tr`, `th`, `td` (including explicit `align` rules), and `.mermaid-diagram` (including fallback `pre` reset and `svg` layout) aligned with `DESIGN.md`.

**Rationale**
Tailwind v4 Preflight strips all table padding and borders, causing adjacent cell text to collide (`spec.md` US-2, FR-6, FR-7). Both published posts and Studio Admin Preview share `.article-body`, so one CSS block ensures visual parity with zero runtime JavaScript for tables.

**Technical Instructions**
1. In `apps/web/src/styles/global.css`, inside `@layer components` directly below the existing `.article-body blockquote` rule, add:
   ```css
   .article-body .table-scroll {
     width: 100%;
     overflow-x: auto;
     -webkit-overflow-scrolling: touch;
     border: 1px solid rgb(26 26 26 / 0.14);
     border-radius: 12px;
     background: #ffffff;
   }
   .article-body table {
     width: 100%;
     border-collapse: collapse;
     font-size: 0.95rem;
     line-height: 1.5;
     text-align: left;
   }
   .article-body thead { background: var(--color-cream-paper); }
   .article-body th,
   .article-body td {
     padding: 0.75rem 1rem;
     vertical-align: top;
     border-bottom: 1px solid rgb(26 26 26 / 0.12);
   }
   .article-body th {
     font-weight: 600;
     color: var(--color-studio-ink);
     border-bottom-color: rgb(26 26 26 / 0.22);
   }
   .article-body tbody tr:last-child td { border-bottom: 0; }
   .article-body th[align="left"], .article-body td[align="left"] { text-align: left; }
   .article-body th[align="center"], .article-body td[align="center"] { text-align: center; }
   .article-body th[align="right"], .article-body td[align="right"] { text-align: right; }

   .article-body .mermaid-diagram {
     max-width: 100%;
     overflow-x: auto;
     -webkit-overflow-scrolling: touch;
     padding: 1.25rem;
     border: 1px solid rgb(26 26 26 / 0.14);
     border-radius: 12px;
     background: #ffffff;
   }
   .article-body .mermaid-diagram pre {
     margin: 0;
     padding: 0;
     background: transparent;
     border-radius: 0;
   }
   .article-body .mermaid-diagram svg {
     display: block;
     height: auto;
     margin-inline: auto;
   }
   ```
2. Keep existing `.article-body` rules untouched.
3. Run `npm run check:web`.

**Files Touched**
- Modified: `apps/web/src/styles/global.css` — add editorial table, alignment, scroll wrapper, and Mermaid container styles matching `DESIGN.md`.

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run check:web
```
Expected: Astro build (inlining CSS), `tsc`, and Wrangler dry run succeed with zero errors.

**Prepared Git Commit**
```text
feat(web): style article GFM tables and mermaid diagram containers

- Add DESIGN.md table styling with .table-scroll wrapper, subtle dividers, and left/center/right align rules
- Style .mermaid-diagram containers with horizontal scroll, clean fallback pre reset, and centered SVG layout
- Verified: npm run check:web
```
