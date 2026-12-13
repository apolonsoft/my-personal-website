import { useCallback, useEffect, useState } from "react";
import type { ApiAdminComment, ApiAdminCommentList } from "../../lib/api";

type CommentFilter = "pending" | "approved" | "all";

interface CommentsModerationProps {
	onPendingCountChange: (count: number) => void;
	onPostCountDelta: (postId: number, delta: number) => void;
}

const PAGE_SIZE = 50;

function formatCommentDate(iso: string): string {
	return new Date(iso).toLocaleDateString("en-US", {
		year: "numeric",
		month: "short",
		day: "numeric",
	});
}

export default function CommentsModeration({
	onPendingCountChange,
	onPostCountDelta,
}: CommentsModerationProps) {
	const [filter, setFilter] = useState<CommentFilter>("pending");
	const [items, setItems] = useState<ApiAdminComment[]>([]);
	const [pendingCount, setPendingCount] = useState(0);
	const [hasMore, setHasMore] = useState(false);
	const [nextOffset, setNextOffset] = useState<number | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadingMore, setLoadingMore] = useState(false);
	const [busyId, setBusyId] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);

	const loadComments = useCallback(
		async (statusFilter: CommentFilter) => {
			setLoading(true);
			setError(null);
			try {
				const res = await fetch(
					`/api/cms/comments?status=${statusFilter}&limit=${PAGE_SIZE}&offset=0`,
				);
				if (!res.ok) {
					setError("Could not load comments.");
					return;
				}
				const data = (await res.json()) as ApiAdminCommentList;
				setItems(data.items);
				setPendingCount(data.pending_count);
				onPendingCountChange(data.pending_count);
				setHasMore(data.has_more);
				setNextOffset(data.next_offset);
			} catch {
				setError("Network error while loading comments.");
			} finally {
				setLoading(false);
			}
		},
		[onPendingCountChange],
	);

	useEffect(() => {
		void loadComments(filter);
	}, [filter, loadComments]);

	async function handleLoadMore() {
		if (loadingMore || nextOffset === null) {
			return;
		}
		setLoadingMore(true);
		setError(null);
		try {
			const res = await fetch(
				`/api/cms/comments?status=${filter}&limit=${PAGE_SIZE}&offset=${nextOffset}`,
			);
			if (!res.ok) {
				setError("Could not load more comments.");
				return;
			}
			const data = (await res.json()) as ApiAdminCommentList;
			setItems((prev) => {
				const seen = new Set(prev.map((item) => item.id));
				return [...prev, ...data.items.filter((item) => !seen.has(item.id))];
			});
			setPendingCount(data.pending_count);
			onPendingCountChange(data.pending_count);
			setHasMore(data.has_more);
			setNextOffset(data.next_offset);
		} catch {
			setError("Network error while loading more comments.");
		} finally {
			setLoadingMore(false);
		}
	}

	async function handleApprove(comment: ApiAdminComment) {
		if (busyId !== null) {
			return;
		}
		setBusyId(comment.id);
		setError(null);
		try {
			const res = await fetch(
				`/api/cms/comments/${comment.id}?post_slug=${encodeURIComponent(comment.post_slug)}`,
				{ method: "POST" },
			);
			if (!res.ok) {
				setError("Could not approve comment.");
				return;
			}
			const updated = (await res.json()) as ApiAdminComment;
			setItems((prev) =>
				filter === "pending"
					? prev.filter((item) => item.id !== comment.id)
					: prev.map((item) => (item.id === comment.id ? updated : item)),
			);
			const nextPending = Math.max(0, pendingCount - 1);
			setPendingCount(nextPending);
			onPendingCountChange(nextPending);
			onPostCountDelta(comment.post_id, 1);
		} catch {
			setError("Network error while approving comment.");
		} finally {
			setBusyId(null);
		}
	}

	async function handleDelete(comment: ApiAdminComment) {
		if (busyId !== null || !window.confirm("Delete this comment? This cannot be undone.")) {
			return;
		}
		setBusyId(comment.id);
		setError(null);
		try {
			const res = await fetch(
				`/api/cms/comments/${comment.id}?post_slug=${encodeURIComponent(comment.post_slug)}`,
				{ method: "DELETE" },
			);
			if (!res.ok) {
				setError("Could not delete comment.");
				return;
			}
			setItems((prev) => prev.filter((item) => item.id !== comment.id));
			if (comment.status === "pending") {
				const nextPending = Math.max(0, pendingCount - 1);
				setPendingCount(nextPending);
				onPendingCountChange(nextPending);
			} else if (comment.status === "approved") {
				onPostCountDelta(comment.post_id, -1);
			}
		} catch {
			setError("Network error while deleting comment.");
		} finally {
			setBusyId(null);
		}
	}

	const filters: Array<{ key: CommentFilter; label: string }> = [
		{ key: "pending", label: "Pending" },
		{ key: "approved", label: "Approved" },
		{ key: "all", label: "All" },
	];

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="inline-flex rounded-lg border border-studio-ink/20 bg-white p-1 text-xs font-medium">
					{filters.map(({ key, label }) => (
						<button
							key={key}
							type="button"
							onClick={() => setFilter(key)}
							className={`cursor-pointer rounded-md px-3 py-1.5 ${
								filter === key ? "bg-studio-ink text-white" : "text-studio-ink"
							}`}
						>
							{label}
						</button>
					))}
				</div>
				<button
					type="button"
					onClick={() => void loadComments(filter)}
					disabled={loading}
					className="cursor-pointer rounded-lg border border-studio-ink/20 bg-white px-3 py-1.5 text-xs font-medium hover:bg-cream-paper disabled:opacity-50"
				>
					Refresh
				</button>
			</div>

			{error && (
				<div
					role="alert"
					className="rounded-lg border border-studio-ink/20 bg-blush-tint/60 px-4 py-3 text-sm font-medium"
				>
					{error}
				</div>
			)}

			{loading ? (
				<div className="rounded-xl border border-studio-ink/15 bg-white p-8 text-center text-sm text-studio-ink/70">
					Loading comments…
				</div>
			) : items.length === 0 ? (
				<div className="rounded-xl border border-studio-ink/15 bg-white p-8 text-center text-sm text-studio-ink/70">
					No {filter === "all" ? "" : `${filter} `}comments found.
				</div>
			) : (
				<ul className="divide-y divide-studio-ink/15 rounded-xl border border-studio-ink/15 bg-white">
					{items.map((comment) => {
						const isBusy = busyId === comment.id;
						return (
							<li key={comment.id} className="space-y-2.5 p-5">
								<div className="flex flex-wrap items-center justify-between gap-3">
									<div className="flex flex-wrap items-center gap-2 text-xs font-medium">
										<span
											className={`rounded-full px-2.5 py-0.5 ${
												comment.status === "approved"
													? "bg-mint-wash"
													: "bg-blush-tint"
											}`}
										>
											{comment.status === "approved" ? "Approved" : "Pending"}
										</span>
										{comment.is_author && (
											<span className="rounded-full bg-studio-ink px-2 py-0.5 text-white">
												Author
											</span>
										)}
										<span className="text-sm font-semibold text-studio-ink">
											{comment.author_name}
										</span>
										<span className="text-studio-ink/50">
											{formatCommentDate(comment.created_at)}
										</span>
										{comment.edited_at !== null && (
											<span className="text-studio-ink/50">(edited)</span>
										)}
										<span className="text-studio-ink/40">·</span>
										<a
											href={`/blog/${comment.post_slug}/`}
											target="_blank"
											rel="noreferrer"
											className="text-studio-ink/75 underline hover:text-studio-ink"
										>
											{comment.post_title}
										</a>
									</div>

									<div className="flex items-center gap-2">
										{comment.status === "pending" && (
											<button
												type="button"
												disabled={isBusy}
												onClick={() => void handleApprove(comment)}
												className="cursor-pointer rounded-lg bg-studio-ink px-3 py-1.5 text-xs font-medium text-white hover:opacity-85 disabled:opacity-50"
											>
												{isBusy ? "Working…" : "Approve"}
											</button>
										)}
										<button
											type="button"
											disabled={isBusy}
											onClick={() => void handleDelete(comment)}
											className="cursor-pointer rounded-lg border border-studio-ink/20 px-3 py-1.5 text-xs font-medium hover:bg-blush-tint/60 disabled:opacity-50"
										>
											Delete
										</button>
									</div>
								</div>

								<p className="whitespace-pre-line text-sm leading-relaxed text-studio-ink/90">
									{comment.body}
								</p>
							</li>
						);
					})}
				</ul>
			)}

			{hasMore && nextOffset !== null && (
				<div>
					<button
						type="button"
						disabled={loadingMore}
						onClick={() => void handleLoadMore()}
						className="cursor-pointer rounded-lg border border-studio-ink/25 bg-white px-4 py-2 text-sm font-medium hover:bg-studio-ink/5 disabled:opacity-50"
					>
						{loadingMore ? "Loading…" : "Load more"}
					</button>
				</div>
			)}
		</div>
	);
}
