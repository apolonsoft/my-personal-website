const TRACKED_PUBLIC_PATHS = new Set(["/", "/blog/", "/sitemap.xml", "/rss.xml"]);

export const PUBLIC_SWR_CACHE_CONTROL =
	"public, max-age=0, s-maxage=300, stale-while-revalidate=3600";
export const PRIVATE_NO_STORE_CACHE_CONTROL = "private, no-store";
export const IMAGE_IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";

interface EdgeCacheStorage {
	default?: Cache;
}

function getDefaultCache(): Cache | undefined {
	return (globalThis as { caches?: EdgeCacheStorage }).caches?.default;
}

export function scheduleWaitUntil(
	locals: App.Locals | undefined,
	work: Promise<unknown>,
): void {
	const safeWork = work.catch((err) => {
		console.error("Background cache task failed:", err);
	});
	const ctx = locals?.runtime?.ctx;
	if (ctx && typeof ctx.waitUntil === "function") {
		ctx.waitUntil(safeWork);
	}
}

export function isCacheablePublicPath(pathname: string): boolean {
	if (TRACKED_PUBLIC_PATHS.has(pathname)) {
		return true;
	}
	return (
		pathname.startsWith("/blog/") &&
		pathname.endsWith("/") &&
		pathname.length > "/blog/".length
	);
}

export function buildEdgeCacheKey(url: URL): Request {
	const normalized = new URL(url.pathname, url.origin);
	return new Request(normalized.toString(), { method: "GET" });
}

export async function matchEdgeCache(url: URL): Promise<Response | undefined> {
	const cache = getDefaultCache();
	if (!cache) {
		return undefined;
	}
	return cache.match(buildEdgeCacheKey(url));
}

export function putEdgeCache(
	locals: App.Locals | undefined,
	url: URL,
	response: Response,
): void {
	const cache = getDefaultCache();
	if (!cache || response.status !== 200) {
		return;
	}
	scheduleWaitUntil(locals, cache.put(buildEdgeCacheKey(url), response.clone()));
}

export function purgePublicCache(
	locals: App.Locals | undefined,
	requestUrl: string | URL,
	slugs: Array<string | undefined | null> = [],
): void {
	const cache = getDefaultCache();
	if (!cache) {
		return;
	}

	const origin = new URL(requestUrl).origin;
	const paths = new Set<string>(TRACKED_PUBLIC_PATHS);
	for (const rawSlug of slugs) {
		const slug = rawSlug?.trim().replace(/^\/+|\/+$/g, "");
		if (slug) {
			paths.add(`/blog/${slug}/`);
		}
	}

	const deletions = Array.from(paths, (path) =>
		cache.delete(buildEdgeCacheKey(new URL(path, origin))),
	);
	scheduleWaitUntil(locals, Promise.all(deletions));
}
