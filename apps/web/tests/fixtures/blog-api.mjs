export const sampleMarkdown = [
	"# Highlight Sample",
	"",
	"```javascript",
	'const message = "one";',
	"```",
	"",
	"```js",
	'const aliasMessage = "two";',
	"```",
	"",
	"```typescript",
	"type UserId = number;",
	"```",
	"",
	"```ts",
	"const id: UserId = 42;",
	"```",
	"",
	"```python",
	'def greet(name): return f"hi {name}"',
	"```",
	"",
	"```java",
	'public class Greeter { String s = "ok"; }',
	"```",
	"",
	"```rust",
	"fn main() { let count = 1; }",
	"```",
	"",
	"```php",
	'<?php $greeting = "hello"; ?>',
	"```",
	"",
	"```bash",
	'echo "done"',
	"```",
	"",
	"```json",
	'{"ok": true, "count": 3}',
	"```",
	"",
	"```css",
	".title { color: #116329; }",
	"```",
].join("\n");

export const mixedMarkdown = [
	"```",
	"untagged block",
	"```",
	"",
	"```javascritp",
	"const typo = 1;",
	"```",
	"",
	"```text",
	"explicit plain",
	"```",
	"",
	"```js",
	'const valid = "ok";',
	"```",
].join("\n");

export const mermaidAndTablesMarkdown = [
	"# Mermaid and Tables",
	"",
	"```mermaid",
	"flowchart LR",
	'    H["Human (Terminal)"] --> M["Background Testrun Manager"]',
	'    A["AI Coding Agent (MCP)"] --> M',
	'    CI["CI Pipeline (--json / suite run)"] --> M',
	'    M --> IOS["iOS Simulator & iPhone"]',
	'    M --> AND["Android Emulator & Device"]',
	'    M --> BR["Chrome, Firefox & WebKit"]',
	'    M --> CLI["CLIs, TUIs & MCP Servers"]',
	'    M --> EV["Evidence & Diagnostics"]',
	"```",
	"",
	'```MERMAID title="extra"',
	"sequenceDiagram",
	"    Alice->>Bob: <hello> & bye",
	"```",
	"",
	"    flowchart TD",
	"      X --> Y",
	"",
	"```",
	"untagged block",
	"```",
	"",
	"```js",
	'const ok = "yes";',
	"```",
	"",
	"| Capability | Target | Notes |",
	"|:-----------|:------:|------:|",
	"| **Mobile** | `iOS & Android` | *Fast* [docs](https://example.com) |",
	"| CLI | `TUI` | `capabilities` -> `report` |",
	"",
	'<table><tr><th align="justify" style="color:red" onclick="alert(1)">Bad</th><td align="RIGHT" style="font-size:1px">Ok</td></tr></table><script>alert(1)</script>',
].join("\n");

const FIXTURE_DATE = "2026-01-01T00:00:00Z";

function makePost(id, slug, title, content) {
	return {
		id,
		slug,
		title,
		description: `${title} description`,
		content,
		category: "Engineering",
		hero_image_key: null,
		hero_image_url: "/images/fixture-hero.png",
		image_alt: `${title} image`,
		published: true,
		pub_date: FIXTURE_DATE,
		updated_date: null,
		created_at: FIXTURE_DATE,
	};
}

const POSTS = new Map([
	["highlight-sample", makePost(1, "highlight-sample", "Highlight Sample", sampleMarkdown)],
	["mixed-fences", makePost(2, "mixed-fences", "Mixed Fences", mixedMarkdown)],
	[
		"mermaid-and-tables",
		makePost(3, "mermaid-and-tables", "Mermaid and Tables", mermaidAndTablesMarkdown),
	],
]);

function makeProfile(role) {
	return {
		id: role === "admin" ? 1 : 2,
		email: `${role}@fixture.test`,
		role,
		full_name: `Fixture ${role}`,
		headline: "Software Engineer",
		bio: "Fixture bio",
		avatar_key: null,
		avatar_url: "/images/fixture-avatar.png",
		social_links: {},
		created_at: FIXTURE_DATE,
		updated_at: FIXTURE_DATE,
	};
}

function json(payload, status = 200) {
	return new Response(JSON.stringify(payload), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

export default {
	async fetch(request) {
		if (request.method !== "GET" && request.method !== "HEAD") {
			return json({ detail: "Method Not Allowed" }, 405);
		}

		const { pathname } = new URL(request.url);

		if (pathname === "/api/profile") {
			const { full_name, headline, bio, avatar_url, social_links } = makeProfile("admin");
			return json({ full_name, headline, bio, avatar_url, social_links });
		}

		if (pathname === "/api/profile/me") {
			const auth = request.headers.get("Authorization");
			if (auth === "Bearer fixture-admin") return json(makeProfile("admin"));
			if (auth === "Bearer fixture-viewer") return json(makeProfile("viewer"));
			return json({ detail: "Unauthorized" }, 401);
		}

		if (pathname.startsWith("/api/posts/")) {
			const slug = decodeURIComponent(pathname.slice("/api/posts/".length));
			const post = POSTS.get(slug);
			return post ? json(post) : json({ detail: "Not found" }, 404);
		}

		return json({ detail: "Not found" }, 404);
	},
};
