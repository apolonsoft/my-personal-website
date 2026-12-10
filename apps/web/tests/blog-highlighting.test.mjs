import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createTestHarness } from "wrangler";
import { mixedMarkdown, sampleMarkdown } from "./fixtures/blog-api.mjs";

const ADMIN_COOKIE = "apolonsoft_session=fixture-admin";
const VIEWER_COOKIE = "apolonsoft_session=fixture-viewer";
const EXPIRED_COOKIE = "apolonsoft_session=expired-token";

let server;
let wrapperDir;

function previewRequest(body, cookie) {
	const headers = { "Content-Type": "application/json" };
	if (cookie) {
		headers.Cookie = cookie;
	}
	return server.fetch("/api/cms/preview", {
		method: "POST",
		headers,
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}

describe("blog code highlighting Worker routes", () => {
	before(async () => {
		const fixturePath = fileURLToPath(
			new URL("./fixtures/blog-api.mjs", import.meta.url),
		);
		// workerd rejects non-handler named exports on a Worker entrypoint
		wrapperDir = mkdtempSync(join(tmpdir(), "blog-api-fixture-"));
		const wrapperMain = join(wrapperDir, "worker.mjs");
		writeFileSync(wrapperMain, `export { default } from ${JSON.stringify(fixturePath)};\n`);

		server = createTestHarness({
			workers: [
				{
					configPath: fileURLToPath(new URL("../wrangler.json", import.meta.url)),
					bindingOverrides: { API: "blog-api-fixture" },
				},
				{
					config: {
						name: "blog-api-fixture",
						main: wrapperMain,
						compatibility_date: "2025-10-08",
					},
				},
			],
		});
		await server.listen();
	});

	after(async () => {
		if (server) {
			await server.close();
		}
		if (wrapperDir) {
			rmSync(wrapperDir, { recursive: true, force: true });
		}
	});

	it("renders all nine AC-001 languages with parity between preview and published post", async () => {
		const [publicRes, previewRes] = await Promise.all([
			server.fetch("/blog/highlight-sample/"),
			previewRequest({ content: sampleMarkdown }, ADMIN_COOKIE),
		]);

		assert.equal(publicRes.status, 200);
		assert.equal(previewRes.status, 200);
		assert.equal(previewRes.headers.get("cache-control"), "private, no-store");

		const publicHtml = await publicRes.text();
		const preview = await previewRes.json();

		assert.deepEqual(preview.warnings, []);
		assert.ok(publicHtml.includes(preview.html), "published HTML should include rendered preview HTML");

		// Verify all nine language blocks produced token spans
		const preBlocks = [...preview.html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g)];
		assert.equal(preBlocks.length, 11, "expected 11 fenced blocks in sampleMarkdown");
		for (const [, blockHtml] of preBlocks) {
			assert.match(blockHtml, /<span class="token /);
		}
	});

	it("produces equivalent highlighting for js/javascript and ts/typescript aliases", async () => {
		const jsCode = 'const greeting = "hello";';
		const tsCode = "type UserId = number;";

		const [jsRes, javascriptRes, tsRes, typescriptRes] = await Promise.all([
			previewRequest({ content: `\`\`\`js\n${jsCode}\n\`\`\`` }, ADMIN_COOKIE),
			previewRequest({ content: `\`\`\`javascript\n${jsCode}\n\`\`\`` }, ADMIN_COOKIE),
			previewRequest({ content: `\`\`\`ts\n${tsCode}\n\`\`\`` }, ADMIN_COOKIE),
			previewRequest({ content: `\`\`\`typescript\n${tsCode}\n\`\`\`` }, ADMIN_COOKIE),
		]);

		for (const res of [jsRes, javascriptRes, tsRes, typescriptRes]) {
			assert.equal(res.status, 200);
		}

		const [js, javascript, ts, typescript] = await Promise.all([
			jsRes.json(),
			javascriptRes.json(),
			tsRes.json(),
			typescriptRes.json(),
		]);

		assert.deepEqual(js, javascript);
		assert.deepEqual(ts, typescript);
		assert.deepEqual(js.warnings, []);
		assert.deepEqual(ts.warnings, []);
	});

	it("reports mixed fence warnings in preview, omits them in public post, and clears on fix", async () => {
		const [publicRes, previewRes] = await Promise.all([
			server.fetch("/blog/mixed-fences/"),
			previewRequest({ content: mixedMarkdown }, ADMIN_COOKIE),
		]);

		assert.equal(publicRes.status, 200);
		assert.equal(previewRes.status, 200);

		const publicHtml = await publicRes.text();
		const preview = await previewRes.json();

		assert.deepEqual(preview.warnings, [
			{ block: 1, language: null },
			{ block: 2, language: "javascritp" },
		]);
		assert.ok(publicHtml.includes(preview.html));
		assert.doesNotMatch(publicHtml, /Code block warnings|unrecognized language tag|missing language tag/);

		const fixedMarkdown = mixedMarkdown
			.replace("```\nuntagged block\n```", "```text\nuntagged block\n```")
			.replace("```javascritp", "```javascript");
		const fixedRes = await previewRequest({ content: fixedMarkdown }, ADMIN_COOKIE);
		assert.equal(fixedRes.status, 200);
		const fixed = await fixedRes.json();
		assert.deepEqual(fixed.warnings, []);
		assert.match(fixed.html, /<span class="token keyword">const<\/span>/);
	});

	it("isolates warnings across nested fences, indented code, and concurrent previews", async () => {
		const draftA = [
			"    indented ignored",
			"",
			"> ```bogus",
			"> nested",
			"> ```",
			"",
			"```js",
			"const a = 1;",
			"```",
		].join("\n");
		const draftB = ["```js", "const b = 2;", "```"].join("\n");

		const [resA, resB] = await Promise.all([
			previewRequest({ content: draftA }, ADMIN_COOKIE),
			previewRequest({ content: draftB }, ADMIN_COOKIE),
		]);

		assert.equal(resA.status, 200);
		assert.equal(resB.status, 200);
		const [a, b] = await Promise.all([resA.json(), resB.json()]);
		assert.deepEqual(a.warnings, [{ block: 1, language: "bogus" }]);
		assert.deepEqual(b.warnings, []);
	});

	it("preserves literal characters, whitespace, inline code, allowed media, and strips unsafe attributes", async () => {
		const md = [
			'Prose with `inline` and [link](https://example.com) and ![alt](/images/a.png).',
			"",
			'<span class="evil" style="color:red">author</span><script>alert(1)</script>',
			"",
			"```js",
			"  const s = '<em>a & b</em>';",
			"",
			"  return s;",
			"```",
			"",
			"```",
			"  <em>a & b</em>",
			"",
			"  line 2",
			"```",
		].join("\n");

		const res = await previewRequest({ content: md }, ADMIN_COOKIE);
		assert.equal(res.status, 200);
		const data = await res.json();

		assert.deepEqual(data.warnings, [{ block: 2, language: null }]);
		assert.match(data.html, /<code>inline<\/code>/);
		assert.match(data.html, /<a href="https:\/\/example\.com">link<\/a>/);
		assert.match(data.html, /<img src="\/images\/a\.png" alt="alt"/);
		assert.doesNotMatch(data.html, /style=|class="evil"|<script>/);
		assert.match(data.html, /&lt;em&gt;a &amp; b&lt;\/em&gt;/);
		assert.match(data.html, /\n\n {2}line 2/);

		const [emptyRes, proseRes] = await Promise.all([
			previewRequest({ content: "" }, ADMIN_COOKIE),
			previewRequest({ content: "Just prose." }, ADMIN_COOKIE),
		]);
		assert.equal(emptyRes.status, 200);
		assert.equal(proseRes.status, 200);
		assert.deepEqual((await emptyRes.json()).warnings, []);
		assert.deepEqual((await proseRes.json()).warnings, []);
	});

	it("enforces auth, validation, private cache headers, and does not mutate published posts", async () => {
		const cases = [
			{ name: "missing cookie", body: { content: "hi" }, cookie: null, status: 401 },
			{ name: "expired cookie", body: { content: "hi" }, cookie: EXPIRED_COOKIE, status: 401 },
			{ name: "viewer role", body: { content: "hi" }, cookie: VIEWER_COOKIE, status: 403 },
			{ name: "malformed JSON", body: "{bad", cookie: ADMIN_COOKIE, status: 400 },
			{ name: "non-string content", body: { content: 123 }, cookie: ADMIN_COOKIE, status: 400 },
		];

		for (const tc of cases) {
			const res = await previewRequest(tc.body, tc.cookie);
			assert.equal(res.status, tc.status, tc.name);
			assert.equal(res.headers.get("cache-control"), "private, no-store", tc.name);
			const payload = await res.json();
			assert.equal(typeof payload.detail, "string", tc.name);
			assert.equal(payload.html, undefined, tc.name);
		}

		// Previewing a distinct draft does not change the published post
		const distinctPreview = await previewRequest(
			{ content: "# Unsaved Draft\n\n```js\nconst unsaved = true;\n```" },
			ADMIN_COOKIE,
		);
		assert.equal(distinctPreview.status, 200);

		const publicAfter = await server.fetch("/blog/highlight-sample/");
		assert.equal(publicAfter.status, 200);
		const publicAfterHtml = await publicAfter.text();
		assert.doesNotMatch(publicAfterHtml, /Unsaved Draft/);
		assert.match(publicAfterHtml, /Highlight Sample/);
	});
});
