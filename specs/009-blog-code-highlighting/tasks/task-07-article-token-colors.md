### Task T007 — Style code tokens in both article containers

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Modify `apps/web/src/styles/global.css` |
| Depends on | T005, T006 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

The post layout and the editor preview both use `.article-body`. One scoped palette gives their Prism markup the same appearance without browser highlighting code.

## Implementation

1. Extend the existing `.article-body pre` styles. Use the site’s cream-paper background, studio-ink base text and monospace code. Keep horizontal scrolling, padding, radius, and preformatted whitespace. Constrain the block to its containing width.
2. Scope color rules to `.article-body pre .token` using the palette below. Other token spans inherit the base text color. These groups are the span class allowlist in T005.

| Token classes | Color |
| --- | --- |
| `keyword`, `atrule`, `selector` | `#6f42c1` |
| `string`, `char`, `attr-value`, `regex`, `inserted` | `#116329` |
| `number`, `boolean`, `constant`, `property`, `attr-name`, `builtin`, `symbol` | `#0550ae` |
| `function`, `class-name`, `tag`, `deleted` | `#953800` |
| `comment`, `prolog`, `doctype`, `cdata` | `#57606a` |

## Verification

- `rtk proxy npm run check:web` must produce the article CSS.
- On the published fixture, inspect the computed color of a keyword and a string with browser scripting disabled. They must be distinct and legible. At a 375 px viewport, a wide code line must scroll inside the block while the page width fits the viewport. Confirm ordinary inline backtick text stays inline.
- When T009 is available, compare computed colors for the same keyword and string in Preview and on the public post.

## Suggested commit

```text
style(blog): share a readable syntax palette across article views

Scope token colors and overflow behavior to fenced examples in the existing article container.
```
