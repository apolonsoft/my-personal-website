### Task 06: Wire Mermaid rendering & warnings into Preview

- [x] Completed

**Description**
Update `apps/web/src/components/admin/PostEditorModal.tsx` to enhance `.mermaid-diagram` blocks in the **Preview** tab using the shared `renderMermaidDiagrams` helper, cancel stale async renders on rapid edits/tab switches, and display non-blocking author-only Mermaid diagram warnings when syntax errors occur.

**Rationale**
Provides visual parity between Studio Admin Preview and published posts while surfacing invalid Mermaid syntax before publishing without blocking saves (`spec.md` US-3, US-4, FR-2, FR-3, FR-4, FR-8).

**Technical Instructions**
1. In `apps/web/src/components/admin/PostEditorModal.tsx`:
   - Import `useRef` from `"react"`.
   - Import `{ renderMermaidDiagrams, type MermaidRenderError } from "../../lib/mermaid-client";`.
   - Add:
     ```ts
     const previewContainerRef = useRef<HTMLDivElement | null>(null);
     const [mermaidErrors, setMermaidErrors] = useState<MermaidRenderError[]>([]);
     ```
   - Reset `setMermaidErrors([])` in the existing preview-fetch `useEffect` whenever `tab !== "preview"` or a new fetch begins.
   - Add a `useEffect` reacting to `[tab, preview]`:
     ```ts
     useEffect(() => {
       if (tab !== "preview" || !preview || !previewContainerRef.current) {
         setMermaidErrors([]);
         return;
       }

       const controller = new AbortController();
       let active = true;
       setMermaidErrors([]);

       void renderMermaidDiagrams(previewContainerRef.current, {
         signal: controller.signal,
       }).then((errors) => {
         if (active && !controller.signal.aborted) {
           setMermaidErrors(errors);
         }
       });

       return () => {
         active = false;
         controller.abort();
       };
     }, [tab, preview]);
     ```
   - Attach `ref={previewContainerRef}` to the `<div className="article-body ..." dangerouslySetInnerHTML=... />` preview container.
   - Directly below the existing `Code block warnings:` banner, render a matching non-blocking `Mermaid diagram warnings:` banner when `mermaidErrors.length > 0`:
     ```tsx
     {mermaidErrors.length > 0 && (
       <div
         role="status"
         aria-live="polite"
         className="rounded-lg border border-studio-ink/20 bg-powder-blue/30 px-4 py-3 text-sm text-studio-ink"
       >
         <p className="font-medium">Mermaid diagram warnings:</p>
         <ul className="mt-1 list-disc space-y-0.5 pl-5">
           {mermaidErrors.map((err) => (
             <li key={err.diagram}>
               Diagram {err.diagram}: {err.message} (rendered as raw code fallback).
             </li>
           ))}
         </ul>
       </div>
     )}
     ```
   - Ensure the Save / Publish button remains enabled when Mermaid warnings are present.
2. Run `npm run check:web`.

**Files Touched**
- Modified: `apps/web/src/components/admin/PostEditorModal.tsx` — run `renderMermaidDiagrams` on Preview HTML with `AbortController` cleanup and show non-blocking author-only Mermaid warning banner.

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run check:web
```
Expected: Astro build, `tsc`, and Wrangler dry run succeed with zero errors.

**Prepared Git Commit**
```text
feat(web): render Mermaid diagrams and syntax warnings in admin Preview

- Invoke shared renderMermaidDiagrams in PostEditorModal Preview with AbortController cleanup
- Add non-blocking Mermaid diagram warnings banner while keeping raw code fallback and save enabled
- Verified: npm run check:web
```
