import { useState, type ChangeEvent, type FormEvent } from "react";
import type { AdminProfile, ImageUploadResult } from "../../lib/api";

interface ProfileEditorProps {
	initialProfile: AdminProfile;
	onUpdated: (profile: AdminProfile) => void;
}

const INPUT_CLASS =
	"mt-1.5 w-full rounded-lg border border-studio-ink/25 bg-white px-3.5 py-2 text-sm text-studio-ink placeholder:text-studio-ink/40 focus:border-studio-ink focus:outline-none";

export default function ProfileEditor({ initialProfile, onUpdated }: ProfileEditorProps) {
	const [fullName, setFullName] = useState(initialProfile.full_name);
	const [email, setEmail] = useState(initialProfile.email);
	const [headline, setHeadline] = useState(initialProfile.headline);
	const [bio, setBio] = useState(initialProfile.bio);
	const [avatarKey, setAvatarKey] = useState<string | null>(initialProfile.avatar_key);
	const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatar_url);
	const [github, setGithub] = useState(initialProfile.social_links.github ?? "");
	const [twitter, setTwitter] = useState(initialProfile.social_links.twitter ?? "");
	const [linkedin, setLinkedin] = useState(initialProfile.social_links.linkedin ?? "");
	const [website, setWebsite] = useState(initialProfile.social_links.website ?? "");
	const [uploading, setUploading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState<string | null>(null);

	async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (!file) return;
		setError(null);
		setSuccess(null);
		setUploading(true);
		try {
			const formData = new FormData();
			formData.append("file", file);
			formData.append("alt_text", `${fullName} avatar`);
			const res = await fetch("/api/cms/images", {
				method: "POST",
				body: formData,
			});
			const data = (await res.json().catch(() => ({}))) as Partial<ImageUploadResult> & {
				detail?: string;
			};
			if (!res.ok || !data.object_key || !data.url) {
				setError(data.detail || "Avatar upload failed.");
				return;
			}
			setAvatarKey(data.object_key);
			setAvatarUrl(data.url);
		} catch {
			setError("Network error while uploading avatar.");
		} finally {
			setUploading(false);
		}
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError(null);
		setSuccess(null);
		setSaving(true);

		const socialLinks: Record<string, string> = {};
		if (github.trim()) socialLinks.github = github.trim();
		if (twitter.trim()) socialLinks.twitter = twitter.trim();
		if (linkedin.trim()) socialLinks.linkedin = linkedin.trim();
		if (website.trim()) socialLinks.website = website.trim();

		try {
			const res = await fetch("/api/cms/profile", {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					full_name: fullName.trim(),
					email: email.trim(),
					headline: headline.trim(),
					bio: bio.trim(),
					avatar_key: avatarKey,
					avatar_url: avatarUrl.trim(),
					social_links: socialLinks,
				}),
			});
			const data = (await res.json().catch(() => ({}))) as AdminProfile & {
				detail?: string;
			};
			if (!res.ok) {
				setError(data.detail || "Failed to update profile.");
				return;
			}
			onUpdated(data);
			setSuccess("Profile saved.");
		} catch {
			setError("Network error while saving profile.");
		} finally {
			setSaving(false);
		}
	}

	return (
		<form
			onSubmit={handleSubmit}
			className="space-y-6 rounded-xl border border-studio-ink/15 bg-white p-6 sm:p-8"
		>
			{error && (
				<div
					role="alert"
					className="rounded-lg border border-studio-ink/20 bg-blush-tint/60 px-4 py-3 text-sm font-medium"
				>
					{error}
				</div>
			)}
			{success && (
				<div
					role="status"
					className="rounded-lg border border-studio-ink/20 bg-mint-wash/60 px-4 py-3 text-sm font-medium"
				>
					{success}
				</div>
			)}

			<div className="flex flex-wrap items-center gap-5">
				{avatarUrl ? (
					<img
						src={avatarUrl}
						alt={fullName}
						className="h-18 w-18 rounded-full border border-studio-ink/15 object-cover"
					/>
				) : (
					<div className="flex h-18 w-18 items-center justify-center rounded-full border border-studio-ink/15 bg-powder-blue text-xl font-bold">
						{fullName.slice(0, 1).toUpperCase()}
					</div>
				)}
				<div>
					<label className="cursor-pointer rounded-lg border border-studio-ink/25 bg-cream-paper px-3.5 py-2 text-sm font-medium hover:bg-powder-blue/40">
						{uploading ? "Uploading…" : "Upload avatar"}
						<input
							type="file"
							accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
							onChange={handleAvatarUpload}
							disabled={uploading}
							className="hidden"
						/>
					</label>
					<p className="mt-1.5 text-xs text-studio-ink/60">
						Stored in Cloudflare R2 (JPG, PNG, WebP, AVIF, GIF up to 10 MB).
					</p>
				</div>
			</div>

			<div className="grid gap-4 sm:grid-cols-2">
				<div>
					<label className="block text-sm font-medium" htmlFor="profile-name">
						Full name
					</label>
					<input
						id="profile-name"
						type="text"
						required
						value={fullName}
						onChange={(e) => setFullName(e.target.value)}
						className={INPUT_CLASS}
					/>
				</div>
				<div>
					<label className="block text-sm font-medium" htmlFor="profile-email">
						Email
					</label>
					<input
						id="profile-email"
						type="email"
						required
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						className={INPUT_CLASS}
					/>
				</div>
			</div>

			<div>
				<label className="block text-sm font-medium" htmlFor="profile-headline">
					Headline
				</label>
				<input
					id="profile-headline"
					type="text"
					value={headline}
					onChange={(e) => setHeadline(e.target.value)}
					className={INPUT_CLASS}
				/>
			</div>

			<div>
				<label className="block text-sm font-medium" htmlFor="profile-bio">
					Bio
				</label>
				<textarea
					id="profile-bio"
					rows={4}
					value={bio}
					onChange={(e) => setBio(e.target.value)}
					className={INPUT_CLASS}
				/>
			</div>

			<div className="grid gap-4 sm:grid-cols-2">
				<div>
					<label className="block text-sm font-medium" htmlFor="social-github">
						GitHub URL
					</label>
					<input
						id="social-github"
						type="url"
						value={github}
						onChange={(e) => setGithub(e.target.value)}
						placeholder="https://github.com/..."
						className={INPUT_CLASS}
					/>
				</div>
				<div>
					<label className="block text-sm font-medium" htmlFor="social-website">
						Website URL
					</label>
					<input
						id="social-website"
						type="url"
						value={website}
						onChange={(e) => setWebsite(e.target.value)}
						placeholder="https://www.apolonsoft.dev"
						className={INPUT_CLASS}
					/>
				</div>
				<div>
					<label className="block text-sm font-medium" htmlFor="social-twitter">
						X / Twitter URL
					</label>
					<input
						id="social-twitter"
						type="url"
						value={twitter}
						onChange={(e) => setTwitter(e.target.value)}
						className={INPUT_CLASS}
					/>
				</div>
				<div>
					<label className="block text-sm font-medium" htmlFor="social-linkedin">
						LinkedIn URL
					</label>
					<input
						id="social-linkedin"
						type="url"
						value={linkedin}
						onChange={(e) => setLinkedin(e.target.value)}
						className={INPUT_CLASS}
					/>
				</div>
			</div>

			<div className="flex justify-end">
				<button
					type="submit"
					disabled={saving || uploading}
					className="cursor-pointer rounded-lg bg-studio-ink px-5 py-2.5 text-sm font-medium text-white hover:opacity-85 disabled:opacity-50"
				>
					{saving ? "Saving…" : "Save profile"}
				</button>
			</div>
		</form>
	);
}
