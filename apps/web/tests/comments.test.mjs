import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createTestHarness } from "wrangler";

const ADMIN_TOKEN = "fixture-admin-token";
const ADMIN_COOKIE = `apolonsoft_session=${ADMIN_TOKEN}`;
const FORGED_COOKIE = "apolonsoft_session=forged-token";

let turnstileServer;
let turnstileUrl;
let server;
let wrapperDir;

const usedTurnstileTokens = new Set();

function extractCookie(setCookieHeader, name) {
	if (!setCookieHeader) return null;
	const match = setCookieHeader.match(new RegExp(`${name}=([^;]+)`));
	return match ? `${name}=${match[1]}` : null;
}

function buildApiFixtureSource() {
	return `
const ADMIN_TOKEN = ${JSON.stringify(ADMIN_TOKEN)};

const posts = [
	{
		id: 1,
		slug: "comments-sample",
		title: "Comments Sample Post",
		description: "Testing comments end-to-end.",
		content: "# Hello\\n\\nBody text.",
		category: "Engineering",
		hero_image_key: null,
		hero_image_url: "/images/structure.webp",
		image_alt: "Structure",
		published: true,
		pub_date: "2026-12-01T12:00:00Z",
		updated_date: null,
		created_at: "2026-12-01T12:00:00Z",
		view_count: 10,
		like_count: 2,
		dislike_count: 0,
		comment_count: 1,
		comments_enabled: true,
	},
];

let nextCommentId = 2;
const comments = [
	{
		id: 1,
		post_id: 1,
		visitor_id: "seed-visitor",
		author_name: "Seed Reader",
		body: "Initial approved comment",
		is_author: false,
		status: "approved",
		created_at: "2026-12-02T12:00:00Z",
		updated_at: "2026-12-02T12:00:00Z",
		edited_at: null,
		archived_at: null,
		deleted_at: null,
		deleted_by: null,
	},
];

function json(data, status = 200, extraHeaders = {}) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json", ...extraHeaders },
	});
}

function isAdmin(request) {
	return request.headers.get("authorization") === \`Bearer \${ADMIN_TOKEN}\`;
}

function recomputeCount(postId) {
	const post = posts.find((p) => p.id === postId);
	if (post) {
		post.comment_count = comments.filter(
			(c) => c.post_id === postId && c.status === "approved" && !c.archived_at && !c.deleted_at,
		).length;
	}
	return post ? post.comment_count : 0;
}

function toPublicComment(comment, visitorId) {
	return {
		id: comment.id,
		post_id: comment.post_id,
		author_name: comment.author_name,
		body: comment.body,
		is_author: comment.is_author,
		status: comment.status,
		is_mine: Boolean(!comment.is_author && visitorId && comment.visitor_id === visitorId),
		created_at: comment.created_at,
		updated_at: comment.updated_at,
		edited_at: comment.edited_at,
	};
}

function toAdminComment(comment) {
	const post = posts.find((p) => p.id === comment.post_id);
	return {
		id: comment.id,
		post_id: comment.post_id,
		post_slug: post ? post.slug : "",
		post_title: post ? post.title : "",
		author_name: comment.author_name,
		body: comment.body,
		is_author: comment.is_author,
		status: comment.status,
		created_at: comment.created_at,
		updated_at: comment.updated_at,
		edited_at: comment.edited_at,
		post_comment_count: post ? post.comment_count : 0,
		archived_at: comment.archived_at,
		deleted_at: comment.deleted_at,
		deleted_by: comment.deleted_by,
	};
}

export default {
	async fetch(request) {
		const url = new URL(request.url);
		const path = url.pathname;
		const method = request.method;

		if (method === "GET" && path === "/api/posts") {
			return json(posts);
		}
		if (method === "GET" && path === "/api/profile/me") {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			return json({
				id: 1,
				email: "owner@example.com",
				role: "admin",
				full_name: "Ahmad Owner",
				headline: "",
				bio: "",
				avatar_key: null,
				avatar_url: "",
				social_links: {},
				created_at: "2026-12-01T00:00:00Z",
				updated_at: "2026-12-01T00:00:00Z",
			});
		}

		const postCommentsMatch = path.match(/^\\/api\\/posts\\/([^/]+)\\/comments(?:\\/(\\d+))?$/);
		if (postCommentsMatch) {
			const slug = decodeURIComponent(postCommentsMatch[1]);
			const commentId = postCommentsMatch[2] ? Number(postCommentsMatch[2]) : null;
			const post = posts.find((p) => p.slug === slug);
			if (!post) return json({ detail: "Post not found" }, 404);

			const visitorId = request.headers.get("x-visitor-id");

			if (method === "GET" && commentId === null) {
				const myPending = visitorId
					? comments
							.filter(
								(c) =>
									c.post_id === post.id &&
									c.status === "pending" &&
									!c.is_author &&
									c.visitor_id === visitorId &&
									!c.archived_at &&
									!c.deleted_at,
							)
							.map((c) => toPublicComment(c, visitorId))
					: [];
				const approved = comments
					.filter(
						(c) =>
							c.post_id === post.id &&
							c.status === "approved" &&
							!c.archived_at &&
							!c.deleted_at,
					)
					.map((c) => toPublicComment(c, visitorId));
				return json({
					comments_enabled: post.comments_enabled,
					comment_count: post.comment_count,
					is_admin: isAdmin(request),
					admin_name: isAdmin(request) ? "Ahmad Owner" : null,
					my_pending: myPending,
					items: approved,
					has_more: false,
					next_offset: null,
				});
			}

			if (method === "POST" && commentId === null) {
				const body = await request.json();
				const now = new Date().toISOString();
				if (request.headers.get("x-comment-as") === "admin") {
					if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
					const created = {
						id: nextCommentId++,
						post_id: post.id,
						visitor_id: null,
						author_name: "Ahmad Owner",
						body: body.body,
						is_author: true,
						status: "approved",
						created_at: now,
						updated_at: now,
						edited_at: null,
						archived_at: null,
						deleted_at: null,
						deleted_by: null,
					};
					comments.unshift(created);
					recomputeCount(post.id);
					return json(toPublicComment(created, null), 201);
				}

				if (!visitorId) return json({ detail: "Missing visitor id" }, 400);
				const created = {
					id: nextCommentId++,
					post_id: post.id,
					visitor_id: visitorId,
					author_name: body.author_name,
					body: body.body,
					is_author: false,
					status: "pending",
					created_at: now,
					updated_at: now,
					edited_at: null,
					archived_at: null,
					deleted_at: null,
					deleted_by: null,
				};
				comments.unshift(created);
				return json(toPublicComment(created, visitorId), 201, {
					"X-Received-Visitor-Id": visitorId,
				});
			}

			if (commentId !== null && (method === "PATCH" || method === "DELETE")) {
				if (!visitorId) return json({ detail: "Missing visitor id" }, 400);
				const idx = comments.findIndex((c) => c.id === commentId && c.post_id === post.id);
				if (idx === -1) return json({ detail: "Comment not found" }, 404);
				const target = comments[idx];
				if (target.archived_at || target.deleted_at) {
					return json({ detail: "Comment not found" }, 404);
				}
				if (target.is_author || target.visitor_id !== visitorId) {
					return json({ detail: "Forbidden" }, 403);
				}
				if (method === "PATCH") {
					const body = await request.json();
					target.body = body.body;
					target.status = "pending";
					target.edited_at = new Date().toISOString();
					target.updated_at = target.edited_at;
					recomputeCount(post.id);
					return json(toPublicComment(target, visitorId));
				}
				const now = new Date().toISOString();
				target.deleted_at = now;
				target.deleted_by = "visitor";
				target.archived_at = null;
				target.updated_at = now;
				recomputeCount(post.id);
				return new Response(null, { status: 204 });
			}
		}

		if (method === "GET" && path.startsWith("/api/posts/")) {
			const slug = decodeURIComponent(path.slice("/api/posts/".length));
			const post = posts.find((p) => p.slug === slug);
			return post ? json(post) : json({ detail: "Post not found" }, 404);
		}

		if (method === "GET" && path === "/api/comments") {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			const statusFilter = url.searchParams.get("status") || "pending";
			const pendingCount = comments.filter(
				(c) => c.status === "pending" && !c.archived_at && !c.deleted_at,
			).length;
			const archivedCount = comments.filter((c) => c.archived_at && !c.deleted_at).length;
			const trashCount = comments.filter((c) => Boolean(c.deleted_at)).length;
			const filtered = comments
				.filter((c) => {
					if (statusFilter === "pending") return c.status === "pending" && !c.archived_at && !c.deleted_at;
					if (statusFilter === "approved") return c.status === "approved" && !c.archived_at && !c.deleted_at;
					if (statusFilter === "archived") return Boolean(c.archived_at && !c.deleted_at);
					if (statusFilter === "trash") return Boolean(c.deleted_at);
					return !c.deleted_at;
				})
				.map(toAdminComment);
			return json({
				pending_count: pendingCount,
				archived_count: archivedCount,
				trash_count: trashCount,
				items: filtered,
				has_more: false,
				next_offset: null,
			});
		}

		if (method === "POST" && path === "/api/comments/bulk") {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			const payload = await request.json();
			const ids = Array.isArray(payload.ids) ? Array.from(new Set(payload.ids)) : [];
			const action = payload.action;
			const now = new Date().toISOString();
			let updatedCount = 0;
			const affectedPostIds = new Set();

			for (const id of ids) {
				const idx = comments.findIndex((c) => c.id === id);
				if (idx === -1) continue;
				const c = comments[idx];
				if (action === "approve" && !c.deleted_at && !c.archived_at && c.status !== "approved") {
					c.status = "approved";
					c.updated_at = now;
					updatedCount++;
					affectedPostIds.add(c.post_id);
				} else if (action === "archive" && !c.deleted_at && !c.archived_at) {
					c.archived_at = now;
					c.updated_at = now;
					updatedCount++;
					affectedPostIds.add(c.post_id);
				} else if (action === "trash" && !c.deleted_at) {
					c.deleted_at = now;
					c.deleted_by = "admin";
					c.archived_at = null;
					c.updated_at = now;
					updatedCount++;
					affectedPostIds.add(c.post_id);
				} else if (action === "restore" && (c.deleted_at || c.archived_at)) {
					c.deleted_at = null;
					c.deleted_by = null;
					c.archived_at = null;
					c.updated_at = now;
					updatedCount++;
					affectedPostIds.add(c.post_id);
				} else if (action === "permanent_delete" && c.deleted_at) {
					comments.splice(idx, 1);
					updatedCount++;
					affectedPostIds.add(c.post_id);
				}
			}

			const affectedPosts = Array.from(affectedPostIds)
				.map((postId) => {
					const post = posts.find((p) => p.id === postId);
					const count = recomputeCount(postId);
					return post ? { post_id: post.id, post_slug: post.slug, comment_count: count } : null;
				})
				.filter(Boolean);

			return json({ updated_count: updatedCount, affected_posts: affectedPosts });
		}

		if (method === "DELETE" && path === "/api/comments/trash") {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			let deletedCount = 0;
			for (let i = comments.length - 1; i >= 0; i--) {
				if (comments[i].deleted_at) {
					comments.splice(i, 1);
					deletedCount++;
				}
			}
			return json({ deleted_count: deletedCount });
		}

		const approveMatch = path.match(/^\\/api\\/comments\\/(\\d+)\\/approve$/);
		if (method === "POST" && approveMatch) {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			const id = Number(approveMatch[1]);
			const target = comments.find((c) => c.id === id);
			if (!target) return json({ detail: "Comment not found" }, 404);
			if (target.deleted_at || target.archived_at) {
				return json({ detail: "Restore comment before approving." }, 409);
			}
			target.status = "approved";
			target.updated_at = new Date().toISOString();
			recomputeCount(target.post_id);
			return json(toAdminComment(target));
		}

		const archiveMatch = path.match(/^\\/api\\/comments\\/(\\d+)\\/archive$/);
		if (method === "POST" && archiveMatch) {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			const id = Number(archiveMatch[1]);
			const target = comments.find((c) => c.id === id);
			if (!target) return json({ detail: "Comment not found" }, 404);
			if (target.deleted_at) {
				return json({ detail: "Restore comment from Trash before archiving." }, 409);
			}
			if (!target.archived_at) {
				target.archived_at = new Date().toISOString();
				target.updated_at = target.archived_at;
				recomputeCount(target.post_id);
			}
			return json(toAdminComment(target));
		}

		const restoreMatch = path.match(/^\\/api\\/comments\\/(\\d+)\\/restore$/);
		if (method === "POST" && restoreMatch) {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			const id = Number(restoreMatch[1]);
			const target = comments.find((c) => c.id === id);
			if (!target) return json({ detail: "Comment not found" }, 404);
			target.deleted_at = null;
			target.deleted_by = null;
			target.archived_at = null;
			target.updated_at = new Date().toISOString();
			recomputeCount(target.post_id);
			return json(toAdminComment(target));
		}

		const adminPermanentDeleteMatch = path.match(/^\\/api\\/comments\\/(\\d+)\\/permanent$/);
		if (method === "DELETE" && adminPermanentDeleteMatch) {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			const id = Number(adminPermanentDeleteMatch[1]);
			const idx = comments.findIndex((c) => c.id === id);
			if (idx === -1) return json({ detail: "Comment not found" }, 404);
			if (!comments[idx].deleted_at) {
				return json({ detail: "Only trashed comments can be permanently deleted." }, 400);
			}
			comments.splice(idx, 1);
			return new Response(null, { status: 204 });
		}

		const adminDeleteMatch = path.match(/^\\/api\\/comments\\/(\\d+)$/);
		if (method === "DELETE" && adminDeleteMatch) {
			if (!isAdmin(request)) return json({ detail: "Unauthorized" }, 401);
			const id = Number(adminDeleteMatch[1]);
			const target = comments.find((c) => c.id === id);
			if (!target) return json({ detail: "Comment not found" }, 404);
			if (target.deleted_at) {
				return json({ detail: "Comment is already in Trash." }, 409);
			}
			target.deleted_at = new Date().toISOString();
			target.deleted_by = "admin";
			target.archived_at = null;
			target.updated_at = target.deleted_at;
			recomputeCount(target.post_id);
			return new Response(null, { status: 204 });
		}

		return json({ detail: "Not found" }, 404);
	},
};
`;
}

describe("blog post comments Worker routes", () => {
	before(async () => {
		turnstileServer = http.createServer((req, res) => {
			if (req.method !== "POST" || req.url !== "/siteverify") {
				res.writeHead(404).end();
				return;
			}
			let raw = "";
			req.on("data", (chunk) => {
				raw += chunk;
			});
			req.on("end", () => {
				const params = new URLSearchParams(raw);
				const token = params.get("response") || "";
				if (token === "upstream-500") {
					res.writeHead(500, { "Content-Type": "application/json" });
					res.end(JSON.stringify({ success: false }));
					return;
				}
				if (token === "wrong-action") {
					res.writeHead(200, { "Content-Type": "application/json" });
					res.end(JSON.stringify({ success: true, action: "login", hostname: "localhost" }));
					return;
				}
				if (token === "wrong-hostname") {
					res.writeHead(200, { "Content-Type": "application/json" });
					res.end(
						JSON.stringify({ success: true, action: "comment", hostname: "evil.example" }),
					);
					return;
				}
				if (token.startsWith("valid-") && !usedTurnstileTokens.has(token)) {
					usedTurnstileTokens.add(token);
					res.writeHead(200, { "Content-Type": "application/json" });
					res.end(
						JSON.stringify({ success: true, action: "comment", hostname: "localhost" }),
					);
					return;
				}
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ success: false }));
			});
		});

		await new Promise((resolve) => {
			turnstileServer.listen(0, "127.0.0.1", resolve);
		});
		const addr = turnstileServer.address();
		turnstileUrl = `http://127.0.0.1:${addr.port}/siteverify`;

		wrapperDir = mkdtempSync(join(tmpdir(), "comments-api-fixture-"));
		const apiMain = join(wrapperDir, "worker.mjs");
		writeFileSync(apiMain, buildApiFixtureSource());

		server = createTestHarness({
			workers: [
				{
					configPath: fileURLToPath(new URL("../wrangler.json", import.meta.url)),
					bindingOverrides: { API: "comments-api-fixture" },
					vars: {
						PUBLIC_TURNSTILE_SITEKEY: "1x00000000000000000000AA",
						TURNSTILE_SECRET: "test-turnstile-secret",
						TURNSTILE_HOSTNAMES: "localhost",
						TURNSTILE_SITEVERIFY_URL: turnstileUrl,
					},
				},
				{
					config: {
						name: "comments-api-fixture",
						main: apiMain,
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
		if (turnstileServer) {
			await new Promise((resolve) => turnstileServer.close(resolve));
		}
		if (wrapperDir) {
			rmSync(wrapperDir, { recursive: true, force: true });
		}
	});

	it("renders comment_count in /blog/ PostMeta and mounts PostComments on /blog/<slug>/", async () => {
		const [listRes, postRes] = await Promise.all([
			server.fetch("/blog/"),
			server.fetch("/blog/comments-sample/"),
		]);

		assert.equal(listRes.status, 200);
		const postHtml = await postRes.text();
		assert.equal(postRes.status, 200, `Expected 200 for /blog/comments-sample/, got ${postRes.status}: ${postHtml.slice(0, 300)}`);

		const listHtml = await listRes.text();

		assert.match(listHtml, /1 comment/);
		assert.match(postHtml, /id="comments"/);
		assert.match(postHtml, /PostComments/);
	});

	it("issues apolonsoft_vid cookie and private no-store header on GET /api/comments/<slug>", async () => {
		const res = await server.fetch("/api/comments/comments-sample");
		assert.equal(res.status, 200);
		assert.equal(res.headers.get("cache-control"), "private, no-store");
		const vidCookie = extractCookie(res.headers.get("set-cookie"), "apolonsoft_vid");
		assert.ok(vidCookie, "expected apolonsoft_vid cookie to be set");

		const body = await res.json();
		assert.equal(body.comment_count, 1);
		assert.equal(body.items.length, 1);
	});

	it("rejects guest POST without visitor cookie or with non-empty honeypot", async () => {
		const noCookieRes = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				author_name: "Alice",
				body: "Hello",
				website: "",
				"cf-turnstile-response": "valid-no-cookie",
			}),
		});
		assert.equal(noCookieRes.status, 400);
		assert.equal(noCookieRes.headers.get("cache-control"), "private, no-store");
		const vidCookie = extractCookie(noCookieRes.headers.get("set-cookie"), "apolonsoft_vid");
		assert.ok(vidCookie, "expected visitor cookie to be issued on rejection");

		const honeypotRes = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: vidCookie },
			body: JSON.stringify({
				author_name: "Bot",
				body: "Spam",
				website: "https://spam.example",
				"cf-turnstile-response": "valid-honeypot",
			}),
		});
		assert.equal(honeypotRes.status, 400);
	});

	it("fails closed (403) on invalid, wrong-action, wrong-hostname, upstream-500, and replayed Turnstile tokens", async () => {
		const getRes = await server.fetch("/api/comments/comments-sample");
		const vidCookie = extractCookie(getRes.headers.get("set-cookie"), "apolonsoft_vid");

		for (const token of ["invalid", "wrong-action", "wrong-hostname", "upstream-500"]) {
			const res = await server.fetch("/api/comments/comments-sample", {
				method: "POST",
				headers: { "Content-Type": "application/json", Cookie: vidCookie },
				body: JSON.stringify({
					author_name: "Alice",
					body: "Blocked",
					website: "",
					"cf-turnstile-response": token,
				}),
			});
			assert.equal(res.status, 403, `expected 403 for token=${token}`);
		}

		// Valid single-use token succeeds once, then replay fails with 403
		const first = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: vidCookie },
			body: JSON.stringify({
				author_name: "Alice",
				body: "Valid comment",
				website: "",
				"cf-turnstile-response": "valid-once",
			}),
		});
		assert.equal(first.status, 201);
		const created = await first.json();
		assert.equal(created.status, "pending");

		const replay = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: vidCookie },
			body: JSON.stringify({
				author_name: "Alice",
				body: "Replayed",
				website: "",
				"cf-turnstile-response": "valid-once",
			}),
		});
		assert.equal(replay.status, 403);
	});

	it("enforces strict admin session for as_admin=true comments", async () => {
		const unauth = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ body: "Admin post", as_admin: true }),
		});
		assert.equal(unauth.status, 401);

		const forged = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: FORGED_COOKIE },
			body: JSON.stringify({ body: "Forged admin", as_admin: true }),
		});
		assert.equal(forged.status, 401);

		const valid = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE },
			body: JSON.stringify({ body: "Official author reply", as_admin: true }),
		});
		assert.equal(valid.status, 201);
		const created = await valid.json();
		assert.equal(created.is_author, true);
		assert.equal(created.status, "approved");
	});

	it("supports visitor PATCH/DELETE with cookie enforcement and admin moderation BFF routes", async () => {
		const getRes = await server.fetch("/api/comments/comments-sample");
		const vidCookie = extractCookie(getRes.headers.get("set-cookie"), "apolonsoft_vid");

		const postRes = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: vidCookie },
			body: JSON.stringify({
				author_name: "Visitor",
				body: "Original text",
				website: "",
				"cf-turnstile-response": "valid-edit-flow",
			}),
		});
		assert.equal(postRes.status, 201);
		const created = await postRes.json();

		// PATCH/DELETE without cookie -> 400
		const noCookiePatch = await server.fetch(`/api/comments/comments-sample/${created.id}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ body: "No cookie" }),
		});
		assert.equal(noCookiePatch.status, 400);

		const patchRes = await server.fetch(`/api/comments/comments-sample/${created.id}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json", Cookie: vidCookie },
			body: JSON.stringify({ body: "Edited text" }),
		});
		assert.equal(patchRes.status, 200);
		assert.equal((await patchRes.json()).body, "Edited text");

		// Admin moderation routes require admin session
		assert.equal((await server.fetch("/api/cms/comments")).status, 401);

		const listMod = await server.fetch("/api/cms/comments?status=pending", {
			headers: { Cookie: ADMIN_COOKIE },
		});
		assert.equal(listMod.status, 200);
		assert.equal(listMod.headers.get("cache-control"), "private, no-store");
		const modBody = await listMod.json();
		assert.ok(modBody.items.some((item) => item.id === created.id));

		const approveRes = await server.fetch(
			`/api/cms/comments/${created.id}?post_slug=comments-sample`,
			{
				method: "POST",
				headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE },
			},
		);
		assert.equal(approveRes.status, 200);
		assert.equal(approveRes.headers.get("cache-control"), "private, no-store");
		assert.equal((await approveRes.json()).status, "approved");

		// Visitor soft-deletes their own comment -> hidden from public GET, visible in Trash
		const delRes = await server.fetch(`/api/comments/comments-sample/${created.id}`, {
			method: "DELETE",
			headers: { "Content-Type": "application/json", Cookie: vidCookie },
		});
		assert.equal(delRes.status, 204);
		assert.equal(delRes.headers.get("cache-control"), "private, no-store");

		const afterVisitorDel = await (
			await server.fetch("/api/comments/comments-sample", { headers: { Cookie: vidCookie } })
		).json();
		assert.ok(!afterVisitorDel.items.some((item) => item.id === created.id));

		const trashAfterVisitorDel = await (
			await server.fetch("/api/cms/comments?status=trash", {
				headers: { Cookie: ADMIN_COOKIE },
			})
		).json();
		const trashedItem = trashAfterVisitorDel.items.find((item) => item.id === created.id);
		assert.ok(trashedItem);
		assert.equal(trashedItem.deleted_by, "visitor");
	});

	it("supports admin archive, restore, permanent delete, bulk actions, and Empty Trash", async () => {
		const getRes = await server.fetch("/api/comments/comments-sample");
		const vidCookie = extractCookie(getRes.headers.get("set-cookie"), "apolonsoft_vid");

		const createPending = await server.fetch("/api/comments/comments-sample", {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: vidCookie },
			body: JSON.stringify({
				author_name: "Archivable",
				body: "Archive lifecycle test",
				website: "",
				"cf-turnstile-response": "valid-lifecycle-1",
			}),
		});
		assert.equal(createPending.status, 201);
		const comment = await createPending.json();

		// Approve first so we can verify restore preserves approved status
		await server.fetch(`/api/cms/comments/${comment.id}?action=approve&post_slug=comments-sample`, {
			method: "POST",
			headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE },
		});

		// Archive -> private, no-store, hidden from public GET
		const archRes = await server.fetch(
			`/api/cms/comments/${comment.id}?action=archive&post_slug=comments-sample`,
			{ method: "POST", headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE } },
		);
		assert.equal(archRes.status, 200);
		assert.equal(archRes.headers.get("cache-control"), "private, no-store");
		assert.ok((await archRes.json()).archived_at);

		const pubWhileArchived = await (await server.fetch("/api/comments/comments-sample")).json();
		assert.ok(!pubWhileArchived.items.some((item) => item.id === comment.id));

		// Restore -> preserves approved status
		const restoreRes = await server.fetch(
			`/api/cms/comments/${comment.id}?action=restore&post_slug=comments-sample`,
			{ method: "POST", headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE } },
		);
		assert.equal(restoreRes.status, 200);
		assert.equal(restoreRes.headers.get("cache-control"), "private, no-store");
		const restoredBody = await restoreRes.json();
		assert.equal(restoredBody.status, "approved");
		assert.equal(restoredBody.archived_at, null);

		// Permanent delete on active comment fails (400)
		const badPerm = await server.fetch(
			`/api/cms/comments/${comment.id}?permanent=true&post_slug=comments-sample`,
			{ method: "DELETE", headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE } },
		);
		assert.equal(badPerm.status, 400);

		// Soft-delete -> then permanent delete succeeds (204)
		const softDel = await server.fetch(
			`/api/cms/comments/${comment.id}?post_slug=comments-sample`,
			{ method: "DELETE", headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE } },
		);
		assert.equal(softDel.status, 204);

		const goodPerm = await server.fetch(
			`/api/cms/comments/${comment.id}?permanent=true&post_slug=comments-sample`,
			{ method: "DELETE", headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE } },
		);
		assert.equal(goodPerm.status, 204);

		// Bulk & Empty Trash require admin auth
		assert.equal(
			(
				await server.fetch("/api/cms/comments/bulk", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ ids: [1], action: "archive" }),
				})
			).status,
			401,
		);
		assert.equal(
			(
				await server.fetch("/api/cms/comments/trash", {
					method: "DELETE",
					headers: { "Content-Type": "application/json" },
				})
			).status,
			401,
		);

		// Bulk archive -> restore -> trash -> Empty Trash
		for (const action of ["archive", "restore", "trash"]) {
			const bulkRes = await server.fetch("/api/cms/comments/bulk", {
				method: "POST",
				headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE },
				body: JSON.stringify({ ids: [1], action }),
			});
			assert.equal(bulkRes.status, 200);
			assert.equal(bulkRes.headers.get("cache-control"), "private, no-store");
			assert.equal((await bulkRes.json()).updated_count, 1);
		}

		const emptyRes = await server.fetch("/api/cms/comments/trash", {
			method: "DELETE",
			headers: { "Content-Type": "application/json", Cookie: ADMIN_COOKIE },
		});
		assert.equal(emptyRes.status, 200);
		assert.equal(emptyRes.headers.get("cache-control"), "private, no-store");
		assert.ok((await emptyRes.json()).deleted_count >= 1);
	});
});
