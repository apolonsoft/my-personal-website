### Task 04: Create shared lazy-loaded Mermaid client module

- [x] Completed

**Description**
Create `apps/web/src/lib/mermaid-client.ts`, a browser-only helper shared by published blog posts and Studio Admin Preview that lazily imports `mermaid` v11 only when unrendered `.mermaid-diagram` placeholders exist, renders them with the `DESIGN.md` light theme under `securityLevel: "strict"` and `suppressErrorRendering: true`, preserves intrinsic horizontal sizing, and isolates per-diagram errors cleanly.

**Rationale**
Centralizes Mermaid initialization, CSP-safe configuration, theme variables, unique SVG IDs, DOM cleanup, and `AbortSignal` cancellation in one module (`spec.md` FR-2, FR-3, FR-4, FR-7, US-1, US-3, US-4, US-5).

**Technical Instructions**
1. Create `apps/web/src/lib/mermaid-client.ts`:
   - Export `export type MermaidRenderError = { diagram: number; message: string };`.
   - Maintain module-level `let mermaidPromise: Promise<typeof import("mermaid")["default"]> | null = null;` and `let renderSeq = 0;`.
   - Implement `loadMermaid()` to dynamically `import("mermaid")` once and call `mermaid.initialize(...)` with:
     - `startOnLoad: false`
     - `securityLevel: "strict"`
     - `suppressErrorRendering: true`
     - `theme: "base"`
     - `themeVariables` using `DESIGN.md` tokens:
       - `background: "#ffffff"`
       - `primaryColor: "#f8f8f2"`, `primaryTextColor: "#1a1a1a"`, `primaryBorderColor: "#1a1a1a"`
       - `lineColor: "#1a1a1a"`, `textColor: "#1a1a1a"`
       - `secondaryColor: "#bedbff"`, `secondaryTextColor: "#1a1a1a"`, `secondaryBorderColor: "#1a1a1a"`
       - `tertiaryColor: "#a4f4cf"`, `tertiaryTextColor: "#1a1a1a"`, `tertiaryBorderColor: "#1a1a1a"`
       - `clusterBkg: "#f8f8f2"`, `clusterBorder: "#1a1a1a"`
       - `edgeLabelBackground: "#ffffff"`, `mainBkg: "#f8f8f2"`, `nodeBorder: "#1a1a1a"`
       - `fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", "Helvetica Neue", Arial, sans-serif'`
       - `fontSize: "15px"`
   - Export `async function renderMermaidDiagrams(root: ParentNode, options?: { signal?: AbortSignal }): Promise<MermaidRenderError[]>`:
     - Query `Array.from(root.querySelectorAll<HTMLElement>(".mermaid-diagram:not([data-mermaid-rendered])"))`.
     - If empty or `options?.signal?.aborted`, return `[]` immediately (never calling `loadMermaid()`).
     - Load Mermaid via `const mermaid = await loadMermaid();`. If `options?.signal?.aborted`, return `[]`.
     - Loop over each container (`index`):
       - Stop and return `errors` if `options?.signal?.aborted`.
       - Read `source = container.querySelector("code")?.textContent?.trim() ?? ""`. If empty, continue.
       - Allocate `const id = \`mermaid-svg-${++renderSeq}\`;`.
       - Inside `try`:
         - Call `const { svg, bindFunctions } = await mermaid.render(id, source);`.
         - Guard `if (options?.signal?.aborted || !container.isConnected) return errors;`.
         - Set `container.innerHTML = svg;` and `container.dataset.mermaidRendered = "true";`.
         - Inspect `const svgEl = container.querySelector("svg"); const vbWidth = svgEl?.viewBox?.baseVal?.width ?? 0;`. When `svgEl && vbWidth > 0`, apply `svgEl.style.width = \`${Math.ceil(vbWidth)}px\`; svgEl.style.maxWidth = "none"; svgEl.style.height = "auto";`.
         - Invoke `bindFunctions?.(container);`.
       - Inside `catch (error)`:
         - Clean up any stray nodes: `document.getElementById(id)?.remove(); document.getElementById(\`d${id}\`)?.remove();`.
         - If `options?.signal?.aborted`, return `errors`.
         - Push `{ diagram: index + 1, message: error instanceof Error ? error.message : "Invalid Mermaid syntax." }`.
     - Return `errors`.
2. Run `npm run check:web` and inspect `apps/web/dist/_astro/` vs `apps/web/dist/_worker.js/` to verify Mermaid is code-split into client assets only.

**Files Touched**
- Created: `apps/web/src/lib/mermaid-client.ts` — shared lazy-loaded, CSP-safe Mermaid renderer with editorial theme, intrinsic `viewBox` sizing, error isolation, and cancellation support.

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run check:web
```
Expected: build, `tsc`, and Wrangler dry run pass with zero errors.

**Prepared Git Commit**
```text
feat(web): add lazy-loaded CSP-safe Mermaid client renderer

- Create apps/web/src/lib/mermaid-client.ts with dynamic import('mermaid')
- Configure startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true, and DESIGN.md themeVariables
- Add intrinsic viewBox width sizing, per-diagram error isolation, temp DOM cleanup, and AbortSignal support
- Verified: npm run check:web
```
