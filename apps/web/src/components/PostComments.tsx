import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { ApiComment, ApiCommentList } from "../lib/api";
import { formatCountLabel } from "../lib/engagement";

interface PostCommentsProps {
	slug: string;
	initialCommentsEnabled?: boolean;
	turnstileSiteKey?: string;
}

declare global {
	interface Window {
		turnstile?: {
			render: (
				container: HTMLElement | string,
				options: {
					sitekey: string;
					action?: string;
					callback?: (token: string) => void;
					"expired-callback"?: () => void;
					"error-callback"?: () => void;
				},
			) => string;
			reset: (widgetId?: string) => void;
			remove?: (widgetId: string) => void;
		};
	}
}

const TURNSTILE_SCRIPT_SRC =
	"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const PAGE_SIZE = 20;

const INPUT_CLASS =
	"mt-1.5 w-full rounded-lg border border-studio-ink/25 bg-white px-3.5 py-2 text-sm text-studio-ink placeholder:text-studio-ink/40 focus:border-studio-ink focus:outline-none";

function formatCommentDate(iso: string): string {
	return new Date(iso).toLocaleDateString("en-US", {
		year: "numeric",
		month: "short",
		day: "numeric",
	});
}

async function readErrorDetail(res: Response, fallback: string): Promise<string> {
	try {
		const data = (await res.json()) as { detail?: unknown };
		if (typeof data.detail === "string" && data.detail.trim()) {
			return data.detail;
		}
	} catch {
		// Ignore non-JSON errors.
	}
	return fallback;
}

export default function PostComments({
	slug,
	initialCommentsEnabled = true,
	turnstileSiteKey = "",
}: PostCommentsProps) {
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [commentsEnabled, setCommentsEnabled] = useState(initialCommentsEnabled);
	const [commentCount, setCommentCount] = useState(0);
	const [isAdmin, setIsAdmin] = useState(false);
	const [adminName, setAdminName] = useState<string | null>(null);
	const [myPending, setMyPending] = useState<ApiComment[]>([]);
	const [items, setItems] = useState<ApiComment[]>([]);
	const [hasMore, setHasMore] = useState(false);
	const [nextOffset, setNextOffset] = useState<number | null>(null);
	const [loadingMore, setLoadingMore] = useState(false);

	// Form state
	const [authorName, setAuthorName] = useState("");
	const [body, setBody] = useState("");
	const [website, setWebsite] = useState("");
	const [turnstileToken, setTurnstileToken] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

	// Inline edit state
	const [editingId, setEditingId] = useState<number | null>(null);
	const [editBody, setEditBody] = useState("");
	const [mutatingId, setMutatingId] = useState<number | null>(null);
	const [mutationError, setMutationError] = useState<string | null>(null);

	const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
	const widgetIdRef = useRef<string | null>(null);

	const loadInitial = useCallback(async () => {
		setLoading(true);
		setLoadError(null);
		try {
			const res = await fetch(
				`/api/comments/${encodeURIComponent(slug)}?limit=${PAGE_SIZE}&offset=0`,
				{ credentials: "same-origin" },
			);
			if (!res.ok) {
				setLoadError("Could not load comments right now.");
				return;
			}
			const data = (await res.json()) as ApiCommentList;
			setCommentsEnabled(data.comments_enabled);
			setCommentCount(data.comment_count);
			setIsAdmin(data.is_admin);
			setAdminName(data.admin_name);
			setMyPending(data.my_pending);
			setItems(data.items);
			setHasMore(data.has_more);
			setNextOffset(data.next_offset);
		} catch {
			setLoadError("Could not load comments right now.");
		} finally {
			setLoading(false);
		}
	}, [slug]);

	useEffect(() => {
		void loadInitial();
	}, [loadInitial]);

	useEffect(() => {
		if (loading || isAdmin || !commentsEnabled || !turnstileSiteKey) {
			return;
		}
		const container = turnstileContainerRef.current;
		if (!container) {
			return;
		}

		let cancelled = false;

		function renderWidget() {
			if (cancelled || !container || widgetIdRef.current || !window.turnstile) {
				return;
			}
			widgetIdRef.current = window.turnstile.render(container, {
				sitekey: turnstileSiteKey,
				action: "comment",
				callback: (token: string) => setTurnstileToken(token),
				"expired-callback": () => setTurnstileToken(""),
				"error-callback": () => setTurnstileToken(""),
			});
		}

		if (window.turnstile) {
			renderWidget();
		} else {
			let script = document.querySelector<HTMLScriptElement>(
				`script[src="${TURNSTILE_SCRIPT_SRC}"]`,
			);
			if (!script) {
				script = document.createElement("script");
				script.src = TURNSTILE_SCRIPT_SRC;
				script.async = true;
				script.defer = true;
				document.head.appendChild(script);
			}
			script.addEventListener("load", renderWidget);
			return () => {
				cancelled = true;
				script?.removeEventListener("load", renderWidget);
				if (widgetIdRef.current && window.turnstile?.remove) {
					window.turnstile.remove(widgetIdRef.current);
				}
				widgetIdRef.current = null;
			};
		}

		return () => {
			cancelled = true;
			if (widgetIdRef.current && window.turnstile?.remove) {
				window.turnstile.remove(widgetIdRef.current);
			}
			widgetIdRef.current = null;
		};
	}, [loading, isAdmin, commentsEnabled, turnstileSiteKey]);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (submitting) {
			return;
		}

		setSubmitting(true);
		setSubmitError(null);
		setSubmitSuccess(null);

		try {
			const payload = isAdmin
				? { body, as_admin: true }
				: {
						author_name: authorName,
						body,
						website,
						"cf-turnstile-response": turnstileToken,
					};

			const res = await fetch(`/api/comments/${encodeURIComponent(slug)}`, {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});

			if (!res.ok) {
				const detail = await readErrorDetail(res, "Could not post your comment.");
				setSubmitError(detail);
				if (res.status === 403 && detail.toLowerCase().includes("closed")) {
					setCommentsEnabled(false);
				}
				return;
			}

			const created = (await res.json()) as ApiComment;
			setBody("");
			if (created.status === "approved") {
				setItems((prev) => [created, ...prev]);
				setCommentCount((prev) => prev + 1);
				setSubmitSuccess("Your author comment is published.");
			} else {
				setMyPending((prev) => [created, ...prev]);
				setSubmitSuccess("Comment submitted and awaiting moderation.");
			}
		} catch {
			setSubmitError("Network error while submitting your comment. Please try again.");
		} finally {
			if (!isAdmin && widgetIdRef.current) {
				window.turnstile?.reset(widgetIdRef.current);
			}
			setTurnstileToken("");
			setSubmitting(false);
		}
	}

	async function handleSaveEdit(comment: ApiComment) {
		if (mutatingId !== null) {
			return;
		}
		setMutatingId(comment.id);
		setMutationError(null);
		try {
			const res = await fetch(
				`/api/comments/${encodeURIComponent(slug)}/${comment.id}`,
				{
					method: "PATCH",
					credentials: "same-origin",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ body: editBody }),
				},
			);
			if (!res.ok) {
				setMutationError(await readErrorDetail(res, "Could not update comment."));
				return;
			}
			const updated = (await res.json()) as ApiComment;
			const wasApproved = items.some((item) => item.id === comment.id);
			if (updated.status === "pending") {
				if (wasApproved) {
					setItems((prev) => prev.filter((item) => item.id !== comment.id));
					setCommentCount((prev) => Math.max(0, prev - 1));
					setMyPending((prev) => [updated, ...prev]);
				} else {
					setMyPending((prev) =>
						prev.map((item) => (item.id === comment.id ? updated : item)),
					);
				}
			} else {
				setItems((prev) =>
					prev.map((item) => (item.id === comment.id ? updated : item)),
				);
			}
			setEditingId(null);
			setEditBody("");
		} catch {
			setMutationError("Could not update comment.");
		} finally {
			setMutatingId(null);
		}
	}

	async function handleDelete(comment: ApiComment) {
		if (mutatingId !== null || !window.confirm("Delete this comment?")) {
			return;
		}
		setMutatingId(comment.id);
		setMutationError(null);
		try {
			const res = await fetch(
				`/api/comments/${encodeURIComponent(slug)}/${comment.id}`,
				{
					method: "DELETE",
					credentials: "same-origin",
				},
			);
			if (!res.ok) {
				setMutationError(await readErrorDetail(res, "Could not delete comment."));
				return;
			}
			const wasApproved = items.some((item) => item.id === comment.id);
			setMyPending((prev) => prev.filter((item) => item.id !== comment.id));
			if (wasApproved) {
				setItems((prev) => prev.filter((item) => item.id !== comment.id));
				setCommentCount((prev) => Math.max(0, prev - 1));
			}
			if (editingId === comment.id) {
				setEditingId(null);
				setEditBody("");
			}
		} catch {
			setMutationError("Could not delete comment.");
		} finally {
			setMutatingId(null);
		}
	}

	async function handleLoadMore() {
		if (loadingMore || nextOffset === null) {
			return;
		}
		setLoadingMore(true);
		try {
			const res = await fetch(
				`/api/comments/${encodeURIComponent(slug)}?limit=${PAGE_SIZE}&offset=${nextOffset}`,
				{ credentials: "same-origin" },
			);
			if (!res.ok) {
				return;
			}
			const data = (await res.json()) as ApiCommentList;
			setItems((prev) => {
				const seen = new Set(prev.map((item) => item.id));
				return [...prev, ...data.items.filter((item) => !seen.has(item.id))];
			});
			setHasMore(data.has_more);
			setNextOffset(data.next_offset);
		} finally {
			setLoadingMore(false);
		}
	}

	const allVisible = [...myPending, ...items];

	return (
		<div id="comments">
			<div className="flex items-baseline justify-between gap-4">
				<h2 className="text-2xl font-bold tracking-tight text-studio-ink">Comments</h2>
				{!loading && !loadError && (
					<span className="text-sm text-studio-ink/60">
						{formatCountLabel(commentCount, "comment")}
					</span>
				)}
			</div>

			{loading && (
				<p className="mt-4 text-sm text-studio-ink/60">Loading comments…</p>
			)}

			{!loading && loadError && (
				<div className="mt-4 flex items-center gap-3 rounded-lg border border-studio-ink/15 bg-studio-ink/[0.02] px-4 py-3 text-sm text-studio-ink/80">
					<span>{loadError}</span>
					<button
						type="button"
						onClick={() => void loadInitial()}
						className="font-medium underline hover:opacity-75"
					>
						Retry
					</button>
				</div>
			)}

			{!loading && !loadError && (
				<>
					{isAdmin || commentsEnabled ? (
						<form onSubmit={handleSubmit} className="mt-6 space-y-4">
							{isAdmin ? (
								<p className="text-sm text-studio-ink/75">
									Commenting as{" "}
									<span className="font-semibold text-studio-ink">
										Author ({adminName ?? "Author"})
									</span>
								</p>
							) : (
								<>
									<div>
										<label
											htmlFor="comment-author-name"
											className="block text-sm font-medium text-studio-ink"
										>
											Display name
										</label>
										<input
											id="comment-author-name"
											type="text"
											required
											maxLength={80}
											value={authorName}
											onChange={(e) => setAuthorName(e.target.value)}
											placeholder="Your name"
											className={INPUT_CLASS}
										/>
									</div>

									<div
										className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden"
										aria-hidden="true"
									>
										<label htmlFor="comment-website">Website</label>
										<input
											id="comment-website"
											name="website"
											type="text"
											tabIndex={-1}
											autoComplete="off"
											value={website}
											onChange={(e) => setWebsite(e.target.value)}
										/>
									</div>
								</>
							)}

							<div>
								<label
									htmlFor="comment-body"
									className="block text-sm font-medium text-studio-ink"
								>
									Comment
								</label>
								<textarea
									id="comment-body"
									required
									rows={4}
									maxLength={2000}
									value={body}
									onChange={(e) => setBody(e.target.value)}
									placeholder="Share your thoughts (plain text)…"
									className={INPUT_CLASS}
								/>
							</div>

							{!isAdmin && turnstileSiteKey && (
								<div ref={turnstileContainerRef} className="min-h-[65px]" />
							)}

							{submitError && (
								<p role="alert" className="text-sm text-red-700">
									{submitError}
								</p>
							)}
							{submitSuccess && (
								<p role="status" className="text-sm text-emerald-800">
									{submitSuccess}
								</p>
							)}

							<button
								type="submit"
								disabled={submitting}
								className="rounded-lg bg-studio-ink px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
							>
								{submitting ? "Posting…" : "Post comment"}
							</button>
						</form>
					) : (
						<p className="mt-4 rounded-lg border border-studio-ink/15 bg-studio-ink/[0.02] px-4 py-3 text-sm text-studio-ink/70">
							Comments are closed on this post.
						</p>
					)}

					{mutationError && (
						<p role="alert" className="mt-4 text-sm text-red-700">
							{mutationError}
						</p>
					)}

					{allVisible.length === 0 ? (
						<p className="mt-8 text-sm text-studio-ink/60">
							No comments yet.
						</p>
					) : (
						<ul className="mt-8 space-y-5">
							{allVisible.map((comment) => {
								const isEditing = editingId === comment.id;
								const isPending = comment.status === "pending";
								const isBusy = mutatingId === comment.id;

								return (
									<li
										key={comment.id}
										className="rounded-xl border border-studio-ink/15 bg-white/70 p-4"
									>
										<div className="flex flex-wrap items-center justify-between gap-2">
											<div className="flex flex-wrap items-center gap-2 text-sm">
												<span className="font-semibold text-studio-ink">
													{comment.author_name}
												</span>
												{comment.is_author && (
													<span className="rounded-full bg-studio-ink px-2 py-0.5 text-[11px] font-medium text-white">
														Author
													</span>
												)}
												{isPending && (
													<span className="rounded-full border border-amber-700/30 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
														Pending approval
													</span>
												)}
												<span className="text-xs text-studio-ink/55">
													{formatCommentDate(comment.created_at)}
												</span>
												{comment.edited_at !== null && (
													<span className="text-xs text-studio-ink/50">
														(edited)
													</span>
												)}
											</div>

											{comment.is_mine && !isEditing && (
												<div className="flex items-center gap-3 text-xs">
													{commentsEnabled && (
														<button
															type="button"
															disabled={isBusy}
															onClick={() => {
																setEditingId(comment.id);
																setEditBody(comment.body);
																setMutationError(null);
															}}
															className="font-medium text-studio-ink/70 hover:text-studio-ink"
														>
															Edit
														</button>
													)}
													<button
														type="button"
														disabled={isBusy}
														onClick={() => void handleDelete(comment)}
														className="font-medium text-red-700/80 hover:text-red-700"
													>
														Delete
													</button>
												</div>
											)}
										</div>

										{isEditing ? (
											<div className="mt-3 space-y-2.5">
												<textarea
													rows={3}
													maxLength={2000}
													value={editBody}
													onChange={(e) => setEditBody(e.target.value)}
													className={INPUT_CLASS}
												/>
												<div className="flex items-center gap-2">
													<button
														type="button"
														disabled={isBusy || !editBody.trim()}
														onClick={() => void handleSaveEdit(comment)}
														className="rounded-lg bg-studio-ink px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-85 disabled:opacity-50"
													>
														{isBusy ? "Saving…" : "Save"}
													</button>
													<button
														type="button"
														disabled={isBusy}
														onClick={() => {
															setEditingId(null);
															setEditBody("");
														}}
														className="rounded-lg border border-studio-ink/20 px-3.5 py-1.5 text-xs font-medium text-studio-ink/80 hover:bg-studio-ink/5"
													>
														Cancel
													</button>
												</div>
											</div>
										) : (
											<p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-studio-ink/90">
												{comment.body}
											</p>
										)}
									</li>
								);
							})}
						</ul>
					)}

					{hasMore && nextOffset !== null && (
						<div className="mt-6">
							<button
								type="button"
								disabled={loadingMore}
								onClick={() => void handleLoadMore()}
								className="rounded-lg border border-studio-ink/25 px-4 py-2 text-sm font-medium text-studio-ink transition-colors hover:bg-studio-ink/5 disabled:opacity-50"
							>
								{loadingMore ? "Loading…" : "Load more"}
							</button>
						</div>
					)}
				</>
			)}
		</div>
	);
}
