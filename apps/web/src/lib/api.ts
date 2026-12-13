export interface ApiPost {
	id: number;
	slug: string;
	title: string;
	description: string;
	content: string;
	category: string;
	hero_image_key: string | null;
	hero_image_url: string;
	image_alt: string;
	published: boolean;
	pub_date: string;
	updated_date: string | null;
	created_at: string;
	view_count: number;
	like_count: number;
	dislike_count: number;
	comment_count: number;
	comments_enabled: boolean;
}

export type ApiVote = "like" | "dislike" | null;

export interface ApiEngagement {
	view_count: number;
	like_count: number;
	dislike_count: number;
	my_vote: ApiVote;
}

export type ApiCommentStatus = "pending" | "approved";

export interface ApiComment {
	id: number;
	post_id: number;
	author_name: string;
	body: string;
	is_author: boolean;
	status: ApiCommentStatus;
	is_mine: boolean;
	created_at: string;
	updated_at: string;
	edited_at: string | null;
}

export interface ApiCommentList {
	comments_enabled: boolean;
	comment_count: number;
	is_admin: boolean;
	admin_name: string | null;
	my_pending: ApiComment[];
	items: ApiComment[];
	has_more: boolean;
	next_offset: number | null;
}

export type ApiCommentDeletedBy = "visitor" | "admin";
export type ApiCommentBulkAction =
	| "approve"
	| "archive"
	| "trash"
	| "restore"
	| "permanent_delete";

export interface ApiAdminComment {
	id: number;
	post_id: number;
	post_slug: string;
	post_title: string;
	author_name: string;
	body: string;
	is_author: boolean;
	status: ApiCommentStatus;
	created_at: string;
	updated_at: string;
	edited_at: string | null;
	post_comment_count: number;
	archived_at: string | null;
	deleted_at: string | null;
	deleted_by: ApiCommentDeletedBy | null;
}

export interface ApiAdminCommentList {
	pending_count: number;
	archived_count: number;
	trash_count: number;
	items: ApiAdminComment[];
	has_more: boolean;
	next_offset: number | null;
}

export interface ApiAffectedPostCommentCount {
	post_id: number;
	post_slug: string;
	comment_count: number;
}

export interface ApiCommentBulkResult {
	updated_count: number;
	affected_posts: ApiAffectedPostCommentCount[];
}

export interface ApiTrashPurgeResult {
	deleted_count: number;
}

export interface AdminProfile {
	id: number;
	email: string;
	role: string;
	full_name: string;
	headline: string;
	bio: string;
	avatar_key: string | null;
	avatar_url: string;
	social_links: Record<string, string>;
	created_at: string;
	updated_at: string;
}

export interface ImageUploadResult {
	id: number;
	object_key: string;
	filename: string;
	content_type: string;
	size_bytes: number;
	alt_text: string;
	url: string;
	created_at: string;
}

function getApiBaseUrl(locals?: App.Locals): string {
	return (
		locals?.runtime?.env?.API_URL ||
		import.meta.env.API_URL ||
		"http://127.0.0.1:8787"
	).replace(/\/+$/, "");
}

export function authHeaders(token: string): Record<string, string> {
	return { Authorization: `Bearer ${token}` };
}

export async function proxyJsonResponse(res: Response): Promise<Response> {
	if (res.status === 204) {
		return new Response(null, { status: 204 });
	}
	const body = await res.text();
	return new Response(body, {
		status: res.status,
		headers: {
			"Content-Type": res.headers.get("Content-Type") || "application/json",
		},
	});
}

export async function apiFetch(
	locals: App.Locals | undefined,
	path: string,
	init?: RequestInit,
): Promise<Response> {
	const normalizedPath = path.startsWith("/") ? path : `/${path}`;
	const serviceBinding = locals?.runtime?.env?.API;

	if (!import.meta.env.DEV && serviceBinding) {
		return serviceBinding.fetch(
			new Request(`https://api.internal${normalizedPath}`, init),
		);
	}

	return fetch(`${getApiBaseUrl(locals)}${normalizedPath}`, init);
}

export function resolveImageUrl(
	locals: App.Locals | undefined,
	heroImageUrl: string,
): string {
	const explicitPublicBase = (
		locals?.runtime?.env?.PUBLIC_API_URL ||
		import.meta.env.PUBLIC_API_URL ||
		""
	).replace(/\/+$/, "");

	if (heroImageUrl.startsWith("/api/") && explicitPublicBase) {
		return `${explicitPublicBase}${heroImageUrl}`;
	}
	return heroImageUrl;
}
