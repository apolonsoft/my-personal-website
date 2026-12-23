import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { ApiPost, ImageUploadResult } from "../../lib/api";
import { formatCountLabel } from "../../lib/engagement";
import type { MermaidRenderError } from "../../lib/mermaid-client";
import type { RenderedPost } from "../../lib/render-post-markdown";

interface PostEditorModalProps {
	post: ApiPost | null;
	onClose: () => void;
	onSaved: (saved: ApiPost) => void;
}

const INPUT_CLASS =
	"mt-1.5 w-full rounded-lg border border-studio-ink/25 bg-white px-3.5 py-2 text-sm text-studio-ink placeholder:text-studio-ink/40 focus:border-studio-ink focus:outline-none";

function slugify(value: string): string {
	return value
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

export default function PostEditorModal({ post, onClose, onSaved }: PostEditorModalProps) {
	const isEditing = post !== null;
	const [title, setTitle] = useState(post?.title ?? "");
	const [slug, setSlug] = useState(post?.slug ?? "");
	const [slugEdited, setSlugEdited] = useState(isEditing);
	const [category, setCategory] = useState(post?.category ?? "Engineering");
	const [description, setDescription] = useState(post?.description ?? "");
	const [heroImageKey, setHeroImageKey] = useState<string | null>(
		post?.hero_image_key ?? null,
	);
	const [heroImageUrl, setHeroImageUrl] = useState(post?.hero_image_url ?? "");
	const [imageAlt, setImageAlt] = useState(post?.image_alt ?? "");
	const [content, setContent] = useState(post?.content ?? "");
	const [published, setPublished] = useState(post?.published ?? true);
	const [commentsEnabled, setCommentsEnabled] = useState(post?.comments_enabled ?? true);
	const [tab, setTab] = useState<"write" | "preview">("write");
	const [preview, setPreview] = useState<RenderedPost | null>(null);
	const [previewLoading, setPreviewLoading] = useState(false);
	const [previewError, setPreviewError] = useState<string | null>(null);
	const [mermaidErrors, setMermaidErrors] = useState<MermaidRenderError[]>([]);
	const previewContainerRef = useRef<HTMLDivElement | null>(null);
	const [uploading, setUploading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (tab !== "preview") {
			setPreview(null);
			setPreviewError(null);
			setPreviewLoading(false);
			setMermaidErrors([]);
			return;
		}

		const controller = new AbortController();
		let active = true;
		setPreview(null);
		setPreviewError(null);
		setPreviewLoading(true);
		setMermaidErrors([]);

		(async () => {
			try {
				const res = await fetch("/api/cms/preview", {
					method: "POST",
					credentials: "same-origin",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ content }),
					signal: controller.signal,
				});
				const data = (await res.json().catch(() => ({}))) as Partial<RenderedPost> & {
					detail?: string;
				};
				if (!active || controller.signal.aborted) return;

				if (!res.ok || typeof data.html !== "string" || !Array.isArray(data.warnings)) {
					setPreviewError(
						data.detail ||
							(res.status === 401
								? "Session expired. Please sign in again."
								: "Failed to load preview."),
					);
					return;
				}
				setPreview({ html: data.html, warnings: data.warnings });
			} catch {
				if (!active || controller.signal.aborted) return;
				setPreviewError("Network error while loading preview.");
			} finally {
				if (active && !controller.signal.aborted) {
					setPreviewLoading(false);
				}
			}
		})();

		return () => {
			active = false;
			controller.abort();
		};
	}, [tab, content]);

	useEffect(() => {
		if (import.meta.env.SSR || tab !== "preview" || !preview || !previewContainerRef.current) {
			setMermaidErrors([]);
			return;
		}

		const controller = new AbortController();
		let active = true;
		setMermaidErrors([]);

		void import("../../lib/mermaid-client")
			.then(({ renderMermaidDiagrams }) => {
				if (!active || controller.signal.aborted || !previewContainerRef.current) {
					return [];
				}
				// Cloudflare Workers types augment Element.append, colliding with DOM ParentNode
				return renderMermaidDiagrams(
					previewContainerRef.current as unknown as ParentNode,
					{ signal: controller.signal },
				);
			})
			.then((errors) => {
				if (active && !controller.signal.aborted) {
					setMermaidErrors(errors);
				}
			});

		return () => {
			active = false;
			controller.abort();
		};
	}, [tab, preview]);

	function handleTitleChange(value: string) {
		setTitle(value);
		if (!slugEdited) {
			setSlug(slugify(value));
		}
	}

	async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (!file) return;
		setError(null);
		setUploading(true);
		try {
			const formData = new FormData();
			formData.append("file", file);
			formData.append("alt_text", imageAlt || title || file.name);
			const res = await fetch("/api/cms/images", {
				method: "POST",
				body: formData,
			});
			const data = (await res.json().catch(() => ({}))) as Partial<ImageUploadResult> & {
				detail?: string;
			};
			if (!res.ok || !data.object_key || !data.url) {
				setError(data.detail || "Image upload failed.");
				return;
			}
			setHeroImageKey(data.object_key);
			setHeroImageUrl(data.url);
		} catch {
			setError("Network error while uploading image.");
		} finally {
			setUploading(false);
		}
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError(null);

		if (!heroImageKey && !heroImageUrl.trim()) {
			setError("Please upload a hero image or provide an image URL.");
			return;
		}

		setSaving(true);
		try {
			const payload: Record<string, unknown> = {
				slug: slug.trim(),
				title: title.trim(),
				category: category.trim(),
				description: description.trim(),
				content,
				published,
				comments_enabled: commentsEnabled,
				image_alt: imageAlt.trim(),
				hero_image_key: heroImageKey,
				hero_image_url: heroImageUrl.trim() || undefined,
			};

			const url = isEditing
				? `/api/cms/posts/${encodeURIComponent(post.slug)}`
				: "/api/cms/posts";
			const method = isEditing ? "PATCH" : "POST";

			const res = await fetch(url, {
				method,
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = (await res.json().catch(() => ({}))) as ApiPost & {
				detail?: string | Array<{ msg?: string }>;
			};
			if (!res.ok) {
				const detail = Array.isArray(data.detail)
					? data.detail.map((d) => d.msg).filter(Boolean).join(", ")
					: data.detail;
				setError(detail || "Failed to save post.");
				return;
			}
			onSaved(data);
		} catch {
			setError("Network error while saving post.");
		} finally {
			setSaving(false);
		}
	}

	return (
		<div
			className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-studio-ink/45 p-4 sm:p-8"
			role="dialog"
			aria-modal="true"
			aria-labelledby="post-editor-title"
		>
			<div className="w-full max-w-3xl rounded-2xl border border-studio-ink/15 bg-cream-paper p-6 shadow-xl sm:p-8">
				<div className="flex items-center justify-between gap-4 border-b border-studio-ink/15 pb-4">
					<div>
						<h2 id="post-editor-title" className="text-2xl font-bold tracking-tight">
							{isEditing ? "Edit post" : "New post"}
						</h2>
						{isEditing && post && (
							<p className="mt-1 text-sm text-studio-ink/70" aria-label="Engagement">
								{formatCountLabel(post.view_count ?? 0, "view")} ·{" "}
								{formatCountLabel(post.like_count ?? 0, "like")} ·{" "}
								{formatCountLabel(post.dislike_count ?? 0, "dislike")} ·{" "}
								{formatCountLabel(post.comment_count ?? 0, "comment")}
							</p>
						)}
					</div>
					<button
						type="button"
						onClick={onClose}
						className="cursor-pointer rounded-lg border border-studio-ink/20 px-3 py-1.5 text-sm font-medium hover:bg-white"
					>
						Close
					</button>
				</div>

				<form onSubmit={handleSubmit} className="mt-6 space-y-5">
					{error && (
						<div
							role="alert"
							className="rounded-lg border border-studio-ink/20 bg-blush-tint/60 px-4 py-3 text-sm font-medium"
						>
							{error}
						</div>
					)}

					<div className="grid gap-4 sm:grid-cols-2">
						<div>
							<label className="block text-sm font-medium" htmlFor="post-title">
								Title
							</label>
							<input
								id="post-title"
								type="text"
								required
								value={title}
								onChange={(e) => handleTitleChange(e.target.value)}
								className={INPUT_CLASS}
							/>
						</div>
						<div>
							<label className="block text-sm font-medium" htmlFor="post-slug">
								Slug
							</label>
							<input
								id="post-slug"
								type="text"
								required
								pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
								value={slug}
								onChange={(e) => {
									setSlugEdited(true);
									setSlug(e.target.value);
								}}
								className={INPUT_CLASS}
							/>
						</div>
					</div>

					<div className="grid gap-4 sm:grid-cols-2">
						<div>
							<label className="block text-sm font-medium" htmlFor="post-category">
								Category
							</label>
							<input
								id="post-category"
								type="text"
								required
								value={category}
								onChange={(e) => setCategory(e.target.value)}
								className={INPUT_CLASS}
							/>
						</div>
						<div className="flex flex-wrap items-end gap-x-6 gap-y-2 pb-2">
							<label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium">
								<input
									type="checkbox"
									checked={published}
									onChange={(e) => setPublished(e.target.checked)}
									className="h-4 w-4 accent-studio-ink"
								/>
								Published (visible on blog)
							</label>
							<label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium">
								<input
									type="checkbox"
									checked={commentsEnabled}
									onChange={(e) => setCommentsEnabled(e.target.checked)}
									className="h-4 w-4 accent-studio-ink"
								/>
								Allow reader comments
							</label>
						</div>
					</div>

					<div>
						<label className="block text-sm font-medium" htmlFor="post-description">
							Description
						</label>
						<input
							id="post-description"
							type="text"
							required
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							className={INPUT_CLASS}
						/>
					</div>

					<div className="rounded-xl border border-studio-ink/15 bg-white p-4">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<span className="text-sm font-medium">Hero image (Cloudflare R2)</span>
							<label className="cursor-pointer rounded-lg border border-studio-ink/25 bg-cream-paper px-3 py-1.5 text-xs font-medium hover:bg-powder-blue/40">
								{uploading ? "Uploading…" : "Upload image"}
								<input
									type="file"
									accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
									onChange={handleImageUpload}
									disabled={uploading}
									className="hidden"
								/>
							</label>
						</div>

						<div className="mt-3 grid gap-3 sm:grid-cols-2">
							<div>
								<label className="block text-xs text-studio-ink/70" htmlFor="post-image-url">
									Image URL
								</label>
								<input
									id="post-image-url"
									type="text"
									value={heroImageUrl}
									onChange={(e) => {
										setHeroImageUrl(e.target.value);
										setHeroImageKey(null);
									}}
									placeholder="/api/images/..."
									className={INPUT_CLASS}
								/>
							</div>
							<div>
								<label className="block text-xs text-studio-ink/70" htmlFor="post-image-alt">
									Image alt text
								</label>
								<input
									id="post-image-alt"
									type="text"
									value={imageAlt}
									onChange={(e) => setImageAlt(e.target.value)}
									className={INPUT_CLASS}
								/>
							</div>
						</div>

						{heroImageUrl && (
							<img
								src={heroImageUrl}
								alt={imageAlt || title}
								className="mt-3 aspect-[2.5/1] w-full rounded-lg object-cover"
							/>
						)}
					</div>

					<div>
						<div className="flex items-center justify-between">
							<span className="text-sm font-medium">Content (Markdown)</span>
							<div className="inline-flex rounded-lg border border-studio-ink/20 bg-white p-0.5 text-xs font-medium">
								<button
									type="button"
									onClick={() => setTab("write")}
									className={`cursor-pointer rounded-md px-3 py-1 ${
										tab === "write" ? "bg-studio-ink text-white" : "text-studio-ink"
									}`}
								>
									Write
								</button>
								<button
									type="button"
									onClick={() => setTab("preview")}
									className={`cursor-pointer rounded-md px-3 py-1 ${
										tab === "preview" ? "bg-studio-ink text-white" : "text-studio-ink"
									}`}
								>
									Preview
								</button>
							</div>
						</div>

						{tab === "write" ? (
							<textarea
								required
								rows={12}
								value={content}
								onChange={(e) => setContent(e.target.value)}
								placeholder="Write your article in Markdown..."
								className={`${INPUT_CLASS} font-mono`}
							/>
						) : (
							<div className="mt-1.5 space-y-3">
								{preview && preview.warnings.length > 0 && (
									<div
										role="status"
										aria-live="polite"
										className="rounded-lg border border-studio-ink/20 bg-powder-blue/30 px-4 py-3 text-sm text-studio-ink"
									>
										<p className="font-medium">Code block warnings:</p>
										<ul className="mt-1 list-disc space-y-0.5 pl-5">
											{preview.warnings.map((warning) => (
												<li key={warning.block}>
													Code block {warning.block}:{" "}
													{warning.language === null
														? "missing language tag (rendered as plain text)."
														: `unrecognized language tag "${warning.language}" (rendered as plain text).`}
												</li>
											))}
										</ul>
									</div>
								)}
								{mermaidErrors.length > 0 && (
									<div
										role="status"
										aria-live="polite"
										className="rounded-lg border border-studio-ink/20 bg-powder-blue/30 px-4 py-3 text-sm text-studio-ink"
									>
										<p className="font-medium">Mermaid diagram warnings:</p>
										<ul className="mt-1 list-disc space-y-0.5 pl-5">
											{mermaidErrors.map((err) => (
												<li key={err.diagram}>
													Diagram {err.diagram}: {err.message} (rendered as raw code fallback).
												</li>
											))}
										</ul>
									</div>
								)}
								{previewLoading ? (
									<div
										role="status"
										className="flex min-h-[16rem] items-center justify-center rounded-lg border border-studio-ink/25 bg-white p-5 text-sm text-studio-ink/70"
									>
										Rendering preview…
									</div>
								) : previewError ? (
									<div
										role="alert"
										className="min-h-[16rem] rounded-lg border border-blush-tint bg-blush-tint/40 p-5 text-sm text-studio-ink"
									>
										<p className="font-medium">{previewError}</p>
										<p className="mt-1 text-studio-ink/80">
											Return to Write and reopen Preview to retry. Your draft text is preserved.
										</p>
									</div>
								) : (
									<div
										ref={previewContainerRef}
										className="article-body min-h-[16rem] rounded-lg border border-studio-ink/25 bg-white p-5"
										dangerouslySetInnerHTML={{
											__html: preview?.html || "<p><em>Nothing to preview yet.</em></p>",
										}}
									/>
								)}
							</div>
						)}
					</div>

					<div className="flex justify-end gap-3 pt-2">
						<button
							type="button"
							onClick={onClose}
							className="cursor-pointer rounded-lg border border-studio-ink/25 bg-white px-4 py-2.5 text-sm font-medium hover:bg-studio-ink/5"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={saving || uploading}
							className="cursor-pointer rounded-lg bg-studio-ink px-5 py-2.5 text-sm font-medium text-white hover:opacity-85 disabled:opacity-50"
						>
							{saving ? "Saving…" : isEditing ? "Save changes" : "Publish post"}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
