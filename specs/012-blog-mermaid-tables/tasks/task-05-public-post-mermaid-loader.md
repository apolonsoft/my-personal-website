### Task 05: Mount conditional Mermaid loader on published posts

- [x] Completed

**Description**
Create `apps/web/src/components/MermaidRenderer.astro` and conditionally mount it in `apps/web/src/pages/blog/[...slug].astro` only when the rendered HTML contains at least one `.mermaid-diagram` placeholder.

**Rationale**
Ensures published posts containing Mermaid fences render SVG diagrams automatically while diagram-free posts emit zero Mermaid loader scripts and download zero Mermaid JavaScript (`spec.md` US-1, FR-2, FR-8).

**Technical Instructions**
1. Create `apps/web/src/components/MermaidRenderer.astro`:
   ```astro
   ---
   ---

   <script>
   	import { renderMermaidDiagrams } from "../lib/mermaid-client";

   	const articleBody = document.querySelector(".article-body");
   	if (articleBody) {
   		void renderMermaidDiagrams(articleBody);
   	}
   </script>
   ```
   (Published posts suppress error banners — failed diagrams remain as readable `<pre><code>` fallbacks.)
2. Update `apps/web/src/pages/blog/[...slug].astro`:
   - Import `MermaidRenderer from "../../components/MermaidRenderer.astro";`.
   - After computing `htmlContent`, derive:
     ```ts
     const hasMermaid = htmlContent.includes('class="mermaid-diagram"');
     ```
   - Inside `<BlogPost slug={post.id} {...post.data}>`, render:
     ```astro
     <Fragment set:html={htmlContent} />
     {hasMermaid && <MermaidRenderer />}
     ```
3. Run `npm run check:web` and confirm Astro bundles `mermaid-client` as a client-only module loaded exclusively when `MermaidRenderer.astro` is rendered.

**Files Touched**
- Created: `apps/web/src/components/MermaidRenderer.astro` — minimal client script invoking `renderMermaidDiagrams` on `.article-body`.
- Modified: `apps/web/src/pages/blog/[...slug].astro` — conditionally mount `<MermaidRenderer />` only when `hasMermaid` is true.

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run check:web
```
Expected: Astro build, `tsc`, and Wrangler dry run succeed with exit code `0`.

**Prepared Git Commit**
```text
feat(web): conditionally load Mermaid renderer on published blog posts

- Add MermaidRenderer.astro client script calling renderMermaidDiagrams(.article-body)
- Mount MermaidRenderer in blog/[...slug].astro only when class="mermaid-diagram" is present
- Verified: npm run check:web
```
