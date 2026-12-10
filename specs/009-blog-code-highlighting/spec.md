# Feature specification — Blog code highlighting

| Field | Value |
| --- | --- |
| Feature branch | `feat/blog-code-highlighting` |
| Created | 2026-12-09 |
| Status | Approved on 2026-12-10 |

## Scope and agreed approach

Blog posts are stored as Markdown. Today the public post page renders that Markdown on the Astro server, while the admin editor renders its Preview in the browser. Readers need to distinguish syntax in published examples, and authors need to see the same colors on an unsaved draft.

Both views will use one server-side renderer with Astro’s official `@astrojs/prism` package. Opening Preview will submit the current Markdown from the authenticated editor. Prism provides the requested language support in JavaScript. The other option considered, Astro’s built-in Shiki, loads a WebAssembly engine in the installed version, adding a packaging constraint on Cloudflare Workers. [Astro syntax highlighting guide](https://docs.astro.build/en/guides/syntax-highlighting/)

## User scenarios

| Priority | User story | Independent test |
| --- | --- | --- |
| P1 | A reader opens a post and can distinguish keywords, strings, and other tokens in its code samples. | Open an existing post with a tagged fence and browser JavaScript disabled. Inspect the visible syntax colors and the original code text. |
| P1 | An author previews unsaved examples, spots a missing or mistyped language tag, and corrects it before publishing. | Open Preview on a mixed-language draft, fix a flagged fence, and preview again. Compare the corrected example with the published version. |

## Functional requirements

| ID | Required behavior |
| --- | --- |
| FR-001 | Render highlighted fenced code in the initial HTML of published posts, including posts saved before this feature. Stored post bodies are the source Markdown. |
| FR-002 | Resolve the language name or alias from the fence against Prism’s bundled language catalog. Coverage must include JavaScript (`javascript`, `js`), TypeScript (`typescript`, `ts`), Python, Java, Rust, and PHP, and extend to other bundled languages. |
| FR-003 | Opening Preview renders the latest unsaved Markdown with the same token styling as the public article. If preview requests overlap, the visible result must correspond to the latest draft requested. |
| FR-004 | Show a fence with a missing or unknown language tag as plain code in both views. For each such fence, show an author-only, nonblocking warning that identifies the block and the missing or unrecognized tag. An explicit `text` or `plaintext` tag is valid. |
| FR-005 | Treat code as literal text, preserving indentation, blank lines, and characters such as `<` and `&` on both highlighted and plain-code paths. Apply the existing article sanitization to author content. Inline backticks retain their Markdown meaning, and long lines can be scrolled inside their block. |
| FR-006 | Require an authenticated admin session to preview a draft. Preview is read-only and its response is private and excluded from caches. If the request fails, the editor must identify the failure and retain the draft for retry. |

## Acceptance criteria

| ID | Given / when | Passing result |
| --- | --- | --- |
| AC-001 | Preview and publish one Markdown body with a short sample for each of the six required languages plus Bash, JSON, and CSS. Open the published URL in the Cloudflare Workers runtime with browser JavaScript disabled. | All nine samples have visible syntax colors. For identical source, each token has the same color in Preview and in the published article. The pairs `js` / `javascript` and `ts` / `typescript` produce equivalent highlighting. |
| AC-002 | In one draft, leave the first fence untagged, label the second `javascritp`, label the third `text`, and use a valid `js` tag on the fourth. | Both views show three plain blocks and one highlighted block. Preview identifies the first two blocks and shows the mistyped label. Publishing succeeds with the warnings present. Readers see only the article content. |
| AC-003 | Correct both flagged tags in the editor and reopen Preview before saving. | The current draft shows the newly highlighted blocks and the warnings clear. A reader still sees the previously saved article until the author publishes the edit. |
| AC-004 | Put `<em>a & b</em>`, indentation, and a blank line in both a tagged and an untagged fence. Include an inline backtick span and a code line wider than a phone screen. | The literal characters and whitespace survive in both fences. Inline code renders inline. The reader can scroll the long line within its block while the article fits the viewport. |
| AC-005 | Open Preview, then repeat with an expired session or a failed request. | A valid request returns a private, non-cacheable preview. An expired session cannot retrieve a rendered draft. On failure the author can return to Write with the unsaved text intact. |
