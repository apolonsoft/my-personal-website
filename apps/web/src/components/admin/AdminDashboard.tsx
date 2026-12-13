import { Suspense, lazy, useEffect, useState } from "react";
import type { AdminProfile, ApiAdminCommentList, ApiPost } from "../../lib/api";
import CommentsModeration from "./CommentsModeration";
import ProfileEditor from "./ProfileEditor";

const PostEditorModal = lazy(() => import("./PostEditorModal"));

interface AdminDashboardProps {
	initialPosts: ApiPost[];
	initialProfile: AdminProfile;
}

export default function AdminDashboard({
	initialPosts,
	initialProfile,
}: AdminDashboardProps) {
	const [posts, setPosts] = useState<ApiPost[]>(initialPosts);
	const [profile, setProfile] = useState<AdminProfile>(initialProfile);
	const [activeTab, setActiveTab] = useState<"posts" | "comments" | "profile">("posts");
	const [pendingCommentsCount, setPendingCommentsCount] = useState<number | null>(null);
	const [editingPost, setEditingPost] = useState<ApiPost | null | undefined>(undefined);
	const [busySlug, setBusySlug] = useState<string | null>(null);
	const [statusMessage, setStatusMessage] = useState<string | null>(null);

	useEffect(() => {
		let ignore = false;
		fetch("/api/cms/comments?status=pending&limit=1")
			.then((res) => (res.ok ? (res.json() as Promise<ApiAdminCommentList>) : null))
			.then((data) => {
				if (!ignore && data) {
					setPendingCommentsCount(data.pending_count);
				}
			})
			.catch(() => {
				// Ignore non-critical badge fetch failure on mount.
			});
		return () => {
			ignore = true;
		};
	}, []);

	function handlePostCommentCountDelta(postId: number, delta: number) {
		setPosts((prev) =>
			prev.map((post) =>
				post.id === postId
					? { ...post, comment_count: Math.max(0, (post.comment_count ?? 0) + delta) }
					: post,
			),
		);
	}

	async function handleLogout() {
		await fetch("/api/session/logout", { method: "POST" });
		window.location.href = "/login";
	}

	async function handleDelete(post: ApiPost) {
		if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) {
			return;
		}
		setBusySlug(post.slug);
		setStatusMessage(null);
		try {
			const res = await fetch(`/api/cms/posts/${encodeURIComponent(post.slug)}`, {
				method: "DELETE",
			});
			if (res.ok) {
				setPosts((prev) => prev.filter((item) => item.id !== post.id));
				setStatusMessage(`Deleted "${post.title}".`);
			}
		} finally {
			setBusySlug(null);
		}
	}

	function handlePostSaved(saved: ApiPost) {
		setPosts((prev) => {
			const exists = prev.some((item) => item.id === saved.id);
			const next = exists
				? prev.map((item) => (item.id === saved.id ? saved : item))
				: [saved, ...prev];
			return next.sort(
				(a, b) => new Date(b.pub_date).valueOf() - new Date(a.pub_date).valueOf(),
			);
		});
		setEditingPost(undefined);
		setStatusMessage(`Saved "${saved.title}".`);
	}

	return (
		<div className="py-12 sm:py-16">
			<div className="flex flex-wrap items-center justify-between gap-4 border-b border-studio-ink/20 pb-6">
				<div>
					<p className="text-sm font-medium text-studio-ink/60">
						Signed in as {profile.full_name} ({profile.email})
					</p>
					<h1 className="mt-1 text-4xl font-bold tracking-[-0.04em]">
						Studio Admin.
					</h1>
				</div>
				<div className="flex items-center gap-3">
					<button
						type="button"
						onClick={() => setEditingPost(null)}
						className="cursor-pointer rounded-lg bg-studio-ink px-4 py-2.5 text-sm font-medium text-white hover:opacity-85"
					>
						New post
					</button>
					<button
						type="button"
						onClick={handleLogout}
						className="cursor-pointer rounded-lg border border-studio-ink/25 bg-white px-4 py-2.5 text-sm font-medium hover:bg-studio-ink/5"
					>
						Sign out
					</button>
				</div>
			</div>

			<div className="mt-6 flex items-center justify-between gap-4">
				<div className="inline-flex rounded-lg border border-studio-ink/20 bg-white p-1 text-sm font-medium">
					<button
						type="button"
						onClick={() => setActiveTab("posts")}
						className={`cursor-pointer rounded-md px-4 py-1.5 ${
							activeTab === "posts" ? "bg-studio-ink text-white" : "text-studio-ink"
						}`}
					>
						Posts ({posts.length})
					</button>
					<button
						type="button"
						onClick={() => setActiveTab("comments")}
						className={`cursor-pointer rounded-md px-4 py-1.5 ${
							activeTab === "comments" ? "bg-studio-ink text-white" : "text-studio-ink"
						}`}
					>
						{pendingCommentsCount !== null
							? `Comments (${pendingCommentsCount})`
							: "Comments"}
					</button>
					<button
						type="button"
						onClick={() => setActiveTab("profile")}
						className={`cursor-pointer rounded-md px-4 py-1.5 ${
							activeTab === "profile" ? "bg-studio-ink text-white" : "text-studio-ink"
						}`}
					>
						Profile
					</button>
				</div>

				{statusMessage && (
					<span className="rounded-lg bg-mint-wash/70 px-3 py-1.5 text-xs font-medium text-studio-ink">
						{statusMessage}
					</span>
				)}
			</div>

			<div className="mt-6">
				{activeTab === "posts" ? (
					posts.length === 0 ? (
						<div className="rounded-xl border border-studio-ink/15 bg-white p-8 text-center text-studio-ink/70">
							No posts yet. Click <strong>New post</strong> to publish your first article.
						</div>
					) : (
						<ul className="divide-y divide-studio-ink/15 rounded-xl border border-studio-ink/15 bg-white">
							{posts.map((post) => (
								<li
									key={post.id}
									className="flex flex-wrap items-center justify-between gap-4 p-5"
								>
									<div className="min-w-0 flex-1">
										<div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
											<span
												className={`rounded-full px-2.5 py-0.5 ${
													post.published ? "bg-mint-wash" : "bg-blush-tint"
												}`}
											>
												{post.published ? "Published" : "Draft"}
											</span>
											<span className="text-studio-ink/60">{post.category}</span>
											<span className="text-studio-ink/40">·</span>
											<span className="text-studio-ink/60">
												{new Date(post.pub_date).toLocaleDateString("en-US", {
													year: "numeric",
													month: "short",
													day: "numeric",
												})}
											</span>
										</div>
										<h2 className="mt-1.5 truncate text-lg font-semibold tracking-tight">
											{post.title}
										</h2>
										<p className="mt-0.5 truncate text-sm text-studio-ink/65">
											/{post.slug}
										</p>
									</div>

									<div className="flex items-center gap-2">
										{post.published && (
											<a
												href={`/blog/${post.slug}/`}
												target="_blank"
												rel="noreferrer"
												className="rounded-lg border border-studio-ink/20 px-3 py-1.5 text-xs font-medium hover:bg-cream-paper"
											>
												View
											</a>
										)}
										<button
											type="button"
											onClick={() => setEditingPost(post)}
											className="cursor-pointer rounded-lg border border-studio-ink/20 px-3 py-1.5 text-xs font-medium hover:bg-cream-paper"
										>
											Edit
										</button>
										<button
											type="button"
											disabled={busySlug === post.slug}
											onClick={() => handleDelete(post)}
											className="cursor-pointer rounded-lg border border-studio-ink/20 px-3 py-1.5 text-xs font-medium hover:bg-blush-tint/60 disabled:opacity-50"
										>
											{busySlug === post.slug ? "Deleting…" : "Delete"}
										</button>
									</div>
								</li>
							))}
						</ul>
					)
				) : activeTab === "comments" ? (
					<CommentsModeration
						onPendingCountChange={setPendingCommentsCount}
						onPostCountDelta={handlePostCommentCountDelta}
					/>
				) : (
					<ProfileEditor
						initialProfile={profile}
						onUpdated={(updated) => setProfile(updated)}
					/>
				)}
			</div>

			{editingPost !== undefined && (
				<Suspense
					fallback={
						<div className="fixed inset-0 z-50 flex items-center justify-center bg-studio-ink/40 p-4 text-sm font-medium text-white">
							Loading editor…
						</div>
					}
				>
					<PostEditorModal
						post={editingPost}
						onClose={() => setEditingPost(undefined)}
						onSaved={handlePostSaved}
					/>
				</Suspense>
			)}
		</div>
	);
}
