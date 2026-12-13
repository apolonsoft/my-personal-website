import { useCallback, useEffect, useState } from "react";
import type {
	ApiAdminComment,
	ApiAdminCommentList,
	ApiCommentBulkAction,
	ApiCommentBulkResult,
} from "../../lib/api";

type CommentFilter = "pending" | "approved" | "archived" | "trash" | "all";

interface CommentsModerationProps {
	onPendingCountChange: (count: number) => void;
	onPostCountSet?: (postId: number, commentCount: number) => void;
	onPostCountDelta?: (postId: number, delta: number) => void;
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
	onPostCountSet,
}: CommentsModerationProps) {
	const [filter, setFilter] = useState<CommentFilter>("pending");
	const [items, setItems] = useState<ApiAdminComment[]>([]);
	const [counts, setCounts] = useState({ pending: 0, archived: 0, trash: 0 });
	const [hasMore, setHasMore] = useState(false);
	const [nextOffset, setNextOffset] = useState<number | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadingMore, setLoadingMore] = useState(false);
	const [busyId, setBusyId] = useState<number | null>(null);
	const [bulkBusy, setBulkBusy] = useState(false);
	const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
	const [error, setError] = useState<string | null>(null);

	const applyListMetadata = useCallback(
		(data: ApiAdminCommentList) => {
			setCounts({
				pending: data.pending_count,
				archived: data.archived_count,
				trash: data.trash_count,
			});
			onPendingCountChange(data.pending_count);
			setHasMore(data.has_more);
			setNextOffset(data.next_offset);
		},
		[onPendingCountChange],
	);

	const loadComments = useCallback(
		async (statusFilter: CommentFilter) => {
			setLoading(true);
			setError(null);
			setSelectedIds(new Set());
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
				applyListMetadata(data);
			} catch {
				setError("Network error while loading comments.");
			} finally {
				setLoading(false);
			}
		},
		[applyListMetadata],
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
			applyListMetadata(data);
		} catch {
			setError("Network error while loading more comments.");
		} finally {
			setLoadingMore(false);
		}
	}

	async function handleItemAction(
		comment: ApiAdminComment,
		action: "approve" | "archive" | "restore",
	) {
		if (busyId !== null || bulkBusy) {
			return;
		}
		setBusyId(comment.id);
		setError(null);
		try {
			const res = await fetch(
				`/api/cms/comments/${comment.id}?action=${action}&post_slug=${encodeURIComponent(comment.post_slug)}`,
				{ method: "POST" },
			);
			if (!res.ok) {
				setError(`Could not ${action} comment.`);
				return;
			}
			const updated = (await res.json()) as ApiAdminComment;
			onPostCountSet?.(updated.post_id, updated.post_comment_count);
			await loadComments(filter);
		} catch {
			setError(`Network error while performing ${action}.`);
		} finally {
			setBusyId(null);
		}
	}

	async function handleTrash(comment: ApiAdminComment) {
		if (busyId !== null || bulkBusy) {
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
				setError("Could not move comment to Trash.");
				return;
			}
			if (comment.status === "approved" && comment.archived_at === null) {
				onPostCountSet?.(comment.post_id, Math.max(0, comment.post_comment_count - 1));
			}
			await loadComments(filter);
		} catch {
			setError("Network error while moving comment to Trash.");
		} finally {
			setBusyId(null);
		}
	}

	async function handlePermanentDelete(comment: ApiAdminComment) {
		if (
			busyId !== null ||
			bulkBusy ||
			!window.confirm("Permanently delete this comment? This cannot be undone.")
		) {
			return;
		}
		setBusyId(comment.id);
		setError(null);
		try {
			const res = await fetch(
				`/api/cms/comments/${comment.id}?permanent=true&post_slug=${encodeURIComponent(comment.post_slug)}`,
				{ method: "DELETE" },
			);
			if (!res.ok) {
				setError("Could not permanently delete comment.");
				return;
			}
			await loadComments(filter);
		} catch {
			setError("Network error while permanently deleting comment.");
		} finally {
			setBusyId(null);
		}
	}

	async function handleEmptyTrash() {
		if (
			busyId !== null ||
			bulkBusy ||
			!window.confirm("Permanently delete all comments in Trash? This cannot be undone.")
		) {
			return;
		}
		setBulkBusy(true);
		setError(null);
		try {
			const res = await fetch("/api/cms/comments/trash", { method: "DELETE" });
			if (!res.ok) {
				setError("Could not empty Trash.");
				return;
			}
			await loadComments(filter);
		} catch {
			setError("Network error while emptying Trash.");
		} finally {
			setBulkBusy(false);
		}
	}

	async function handleBulkAction(action: ApiCommentBulkAction) {
		if (selectedIds.size === 0 || busyId !== null || bulkBusy) {
			return;
		}
		if (
			action === "permanent_delete" &&
			!window.confirm(
				`Permanently delete ${selectedIds.size} selected comment(s)? This cannot be undone.`,
			)
		) {
			return;
		}
		setBulkBusy(true);
		setError(null);
		try {
			const res = await fetch("/api/cms/comments/bulk", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ids: Array.from(selectedIds), action }),
			});
			if (!res.ok) {
				setError("Could not apply bulk action.");
				return;
			}
			const result = (await res.json()) as ApiCommentBulkResult;
			for (const affected of result.affected_posts) {
				onPostCountSet?.(affected.post_id, affected.comment_count);
			}
			setSelectedIds(new Set());
			await loadComments(filter);
		} catch {
			setError("Network error while applying bulk action.");
		} finally {
			setBulkBusy(false);
		}
	}

	function toggleSelectAll() {
		if (allSelected) {
			setSelectedIds(new Set());
			return;
		}
		setSelectedIds(new Set(items.map((item) => item.id)));
	}

	function toggleSelectOne(id: number) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}

	const allSelected = items.length > 0 && items.every((item) => selectedIds.has(item.id));

	const filters: Array<{ key: CommentFilter; label: string }> = [
		{ key: "pending", label: `Pending (${counts.pending})` },
		{ key: "approved", label: "Approved" },
		{ key: "archived", label: `Archived (${counts.archived})` },
		{ key: "trash", label: `Trash (${counts.trash})` },
		{ key: "all", label: "All" },
	];

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="inline-flex flex-wrap rounded-lg border border-studio-ink/20 bg-white p-1 text-xs font-medium">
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
				<div className="flex items-center gap-2">
					{filter === "trash" && counts.trash > 0 && (
						<button
							type="button"
							onClick={() => void handleEmptyTrash()}
							disabled={loading || bulkBusy}
							className="cursor-pointer rounded-lg border border-studio-ink/25 bg-blush-tint/60 px-3 py-1.5 text-xs font-medium hover:bg-blush-tint disabled:opacity-50"
						>
							Empty Trash
						</button>
					)}
					<button
						type="button"
						onClick={() => void loadComments(filter)}
						disabled={loading || bulkBusy}
						className="cursor-pointer rounded-lg border border-studio-ink/20 bg-white px-3 py-1.5 text-xs font-medium hover:bg-cream-paper disabled:opacity-50"
					>
						Refresh
					</button>
				</div>
			</div>

			{error && (
				<div
					role="alert"
					className="rounded-lg border border-studio-ink/20 bg-blush-tint/60 px-4 py-3 text-sm font-medium"
				>
					{error}
				</div>
			)}

			{!loading && items.length > 0 && (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-studio-ink/15 bg-white px-4 py-2.5 text-xs">
					<label className="flex cursor-pointer items-center gap-2 font-medium">
						<input
							type="checkbox"
							checked={allSelected}
							onChange={toggleSelectAll}
							disabled={bulkBusy}
						/>
						<span>Select all</span>
					</label>

					{selectedIds.size > 0 && (
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-semibold text-studio-ink">
								{selectedIds.size} selected
							</span>
							<button
								type="button"
								onClick={() => setSelectedIds(new Set())}
								disabled={bulkBusy}
								className="cursor-pointer rounded-md border border-studio-ink/20 px-2.5 py-1 font-medium hover:bg-cream-paper disabled:opacity-50"
							>
								Clear
							</button>
							{(filter === "pending" || filter === "all") && (
								<button
									type="button"
									onClick={() => void handleBulkAction("approve")}
									disabled={bulkBusy}
									className="cursor-pointer rounded-md bg-studio-ink px-2.5 py-1 font-medium text-white hover:opacity-85 disabled:opacity-50"
								>
									Approve
								</button>
							)}
							{filter !== "archived" && filter !== "trash" && (
								<button
									type="button"
									onClick={() => void handleBulkAction("archive")}
									disabled={bulkBusy}
									className="cursor-pointer rounded-md border border-studio-ink/20 px-2.5 py-1 font-medium hover:bg-cream-paper disabled:opacity-50"
								>
									Archive
								</button>
							)}
							{filter !== "trash" && (
								<button
									type="button"
									onClick={() => void handleBulkAction("trash")}
									disabled={bulkBusy}
									className="cursor-pointer rounded-md border border-studio-ink/20 px-2.5 py-1 font-medium hover:bg-blush-tint/60 disabled:opacity-50"
								>
									Move to Trash
								</button>
							)}
							{(filter === "archived" || filter === "trash") && (
								<button
									type="button"
									onClick={() => void handleBulkAction("restore")}
									disabled={bulkBusy}
									className="cursor-pointer rounded-md bg-studio-ink px-2.5 py-1 font-medium text-white hover:opacity-85 disabled:opacity-50"
								>
									Restore
								</button>
							)}
							{filter === "trash" && (
								<button
									type="button"
									onClick={() => void handleBulkAction("permanent_delete")}
									disabled={bulkBusy}
									className="cursor-pointer rounded-md border border-studio-ink/25 bg-blush-tint/60 px-2.5 py-1 font-medium hover:bg-blush-tint disabled:opacity-50"
								>
									Delete permanently
								</button>
							)}
						</div>
					)}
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
						const isBusy = busyId === comment.id || bulkBusy;
						const isTrashed = comment.deleted_at !== null;
						const isArchived = comment.archived_at !== null;
						return (
							<li key={comment.id} className="space-y-2.5 p-5">
								<div className="flex flex-wrap items-center justify-between gap-3">
									<div className="flex flex-wrap items-center gap-2 text-xs font-medium">
										<input
											type="checkbox"
											aria-label={`Select comment by ${comment.author_name}`}
											checked={selectedIds.has(comment.id)}
											onChange={() => toggleSelectOne(comment.id)}
											disabled={bulkBusy}
											className="cursor-pointer"
										/>
										<span
											className={`rounded-full px-2.5 py-0.5 ${
												comment.status === "approved"
													? "bg-mint-wash"
													: "bg-blush-tint"
											}`}
										>
											{comment.status === "approved" ? "Approved" : "Pending"}
										</span>
										{isArchived && comment.archived_at && (
											<span className="rounded-full bg-cream-paper px-2.5 py-0.5 text-studio-ink/80">
												Archived {formatCommentDate(comment.archived_at)}
											</span>
										)}
										{isTrashed && comment.deleted_at && (
											<span className="rounded-full bg-blush-tint/80 px-2.5 py-0.5 text-studio-ink">
												Trashed {formatCommentDate(comment.deleted_at)}
												{comment.deleted_by ? ` (by ${comment.deleted_by})` : ""}
											</span>
										)}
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

									<div className="flex flex-wrap items-center gap-2">
										{isTrashed ? (
											<>
												<button
													type="button"
													disabled={isBusy}
													onClick={() => void handleItemAction(comment, "restore")}
													className="cursor-pointer rounded-lg bg-studio-ink px-3 py-1.5 text-xs font-medium text-white hover:opacity-85 disabled:opacity-50"
												>
													{isBusy ? "Working…" : "Restore"}
												</button>
												<button
													type="button"
													disabled={isBusy}
													onClick={() => void handlePermanentDelete(comment)}
													className="cursor-pointer rounded-lg border border-studio-ink/25 bg-blush-tint/60 px-3 py-1.5 text-xs font-medium hover:bg-blush-tint disabled:opacity-50"
												>
													Delete permanently
												</button>
											</>
										) : isArchived ? (
											<>
												<button
													type="button"
													disabled={isBusy}
													onClick={() => void handleItemAction(comment, "restore")}
													className="cursor-pointer rounded-lg bg-studio-ink px-3 py-1.5 text-xs font-medium text-white hover:opacity-85 disabled:opacity-50"
												>
													{isBusy ? "Working…" : "Restore"}
												</button>
												<button
													type="button"
													disabled={isBusy}
													onClick={() => void handleTrash(comment)}
													className="cursor-pointer rounded-lg border border-studio-ink/20 px-3 py-1.5 text-xs font-medium hover:bg-blush-tint/60 disabled:opacity-50"
												>
													Move to Trash
												</button>
											</>
										) : (
											<>
												{comment.status === "pending" && (
													<button
														type="button"
														disabled={isBusy}
														onClick={() => void handleItemAction(comment, "approve")}
														className="cursor-pointer rounded-lg bg-studio-ink px-3 py-1.5 text-xs font-medium text-white hover:opacity-85 disabled:opacity-50"
													>
														{isBusy ? "Working…" : "Approve"}
													</button>
												)}
												<button
													type="button"
													disabled={isBusy}
													onClick={() => void handleItemAction(comment, "archive")}
													className="cursor-pointer rounded-lg border border-studio-ink/20 px-3 py-1.5 text-xs font-medium hover:bg-cream-paper disabled:opacity-50"
												>
													Archive
												</button>
												<button
													type="button"
													disabled={isBusy}
													onClick={() => void handleTrash(comment)}
													className="cursor-pointer rounded-lg border border-studio-ink/20 px-3 py-1.5 text-xs font-medium hover:bg-blush-tint/60 disabled:opacity-50"
												>
													Move to Trash
												</button>
											</>
										)}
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
						disabled={loadingMore || bulkBusy}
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
