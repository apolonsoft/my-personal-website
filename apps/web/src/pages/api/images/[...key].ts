import type { APIRoute } from "astro";
import { apiFetch } from "../../../lib/api";
import {
	IMAGE_IMMUTABLE_CACHE_CONTROL,
	matchEdgeCache,
	putEdgeCache,
} from "../../../lib/cache";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, url, locals }) => {
	const key = params.key;
	if (!key) {
		return new Response("Not Found", { status: 404 });
	}

	const cached = await matchEdgeCache(url);
	if (cached) {
		const cachedEtag = cached.headers.get("ETag");
		if (cachedEtag && request.headers.get("if-none-match") === cachedEtag) {
			return new Response(null, {
				status: 304,
				headers: {
					ETag: cachedEtag,
					"Cache-Control": IMAGE_IMMUTABLE_CACHE_CONTROL,
				},
			});
		}
		return cached;
	}

	const ifNoneMatch = request.headers.get("if-none-match");
	const upstream = await apiFetch(
		locals,
		`/api/images/${key}`,
		ifNoneMatch ? { headers: { "If-None-Match": ifNoneMatch } } : undefined,
	);
	if (upstream.status === 304) {
		const headers = new Headers();
		const etag = upstream.headers.get("ETag");
		if (etag) headers.set("ETag", etag);
		headers.set("Cache-Control", IMAGE_IMMUTABLE_CACHE_CONTROL);
		return new Response(null, { status: 304, headers });
	}
	if (!upstream.ok) {
		return new Response(upstream.status === 404 ? "Not Found" : "Upstream Error", {
			status: upstream.status,
		});
	}

	const headers = new Headers({
		"Content-Type": upstream.headers.get("Content-Type") || "application/octet-stream",
		"Cache-Control":
			upstream.headers.get("Cache-Control") || IMAGE_IMMUTABLE_CACHE_CONTROL,
	});
	const etag = upstream.headers.get("ETag");
	if (etag) {
		headers.set("ETag", etag);
	}

	const imageResponse = new Response(upstream.body, {
		status: 200,
		headers,
	});
	putEdgeCache(locals, url, imageResponse.clone());
	return imageResponse;
};
