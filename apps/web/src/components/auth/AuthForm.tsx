import { useState, type FormEvent } from "react";

export type AuthMode = "onboarding" | "login" | "forgot-password" | "reset-password";

interface AuthFormProps {
	mode: AuthMode;
	initialToken?: string;
}

const INPUT_CLASS =
	"mt-1.5 w-full rounded-lg border border-studio-ink/25 bg-white px-3.5 py-2.5 text-base text-studio-ink placeholder:text-studio-ink/40 focus:border-studio-ink focus:outline-none";

const LABEL_CLASS = "block text-sm font-medium text-studio-ink";

const TITLES: Record<AuthMode, { heading: string; lead: string; submit: string }> = {
	onboarding: {
		heading: "Initial admin setup.",
		lead: "Create the default administrator account to manage posts, images, and your profile.",
		submit: "Create admin account",
	},
	login: {
		heading: "Sign in.",
		lead: "Access your blog dashboard and profile settings.",
		submit: "Sign in",
	},
	"forgot-password": {
		heading: "Forgot password.",
		lead: "Enter your account email and we will send a single-use reset link.",
		submit: "Send reset link",
	},
	"reset-password": {
		heading: "Reset password.",
		lead: "Choose a new password (at least 8 characters).",
		submit: "Update password",
	},
};

export default function AuthForm({ mode, initialToken = "" }: AuthFormProps) {
	const [fullName, setFullName] = useState("");
	const [headline, setHeadline] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [token, setToken] = useState(initialToken);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState<string | null>(null);

	const copy = TITLES[mode];

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError(null);
		setSuccess(null);

		if (mode === "reset-password") {
			if (password !== confirmPassword) {
				setError("Passwords do not match.");
				return;
			}
			if (!token.trim()) {
				setError("Reset token is missing. Open the link from your email.");
				return;
			}
		}

		setSubmitting(true);
		try {
			let endpoint = "/api/session/login";
			let payload: Record<string, string> = { email, password };

			if (mode === "onboarding") {
				endpoint = "/api/session/onboarding";
				payload = {
					full_name: fullName,
					email,
					password,
					headline,
				};
			} else if (mode === "forgot-password") {
				endpoint = "/api/session/forgot-password";
				payload = { email };
			} else if (mode === "reset-password") {
				endpoint = "/api/session/reset-password";
				payload = { token: token.trim(), new_password: password };
			}

			const res = await fetch(endpoint, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});

			const data = (await res.json().catch(() => ({}))) as {
				detail?: string | Array<{ msg?: string }>;
				message?: string;
			};

			if (!res.ok) {
				const detail = Array.isArray(data.detail)
					? data.detail.map((d) => d.msg).filter(Boolean).join(", ")
					: data.detail;
				setError(detail || "Request failed. Please check your details and try again.");
				return;
			}

			if (mode === "login" || mode === "onboarding") {
				window.location.href = "/admin";
				return;
			}

			setSuccess(
				data.message ||
					(mode === "forgot-password"
						? "If an account with that email exists, a password reset link has been sent."
						: "Password updated. You can now sign in."),
			);
			if (mode === "reset-password") {
				setPassword("");
				setConfirmPassword("");
			}
		} catch {
			setError("Network error while contacting the server.");
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<div className="mx-auto max-w-md py-12 sm:py-20">
			<h1 className="text-4xl font-bold tracking-[-0.04em] sm:text-5xl">
				{copy.heading}
			</h1>
			<p className="lead mt-4">{copy.lead}</p>

			<form
				onSubmit={handleSubmit}
				className="mt-8 space-y-5 rounded-xl border border-studio-ink/15 bg-white p-6 sm:p-8"
			>
				{error && (
					<div
						role="alert"
						className="rounded-lg border border-studio-ink/20 bg-blush-tint/60 px-4 py-3 text-sm font-medium text-studio-ink"
					>
						{error}
					</div>
				)}
				{success && (
					<div
						role="status"
						className="rounded-lg border border-studio-ink/20 bg-mint-wash/60 px-4 py-3 text-sm font-medium text-studio-ink"
					>
						{success}
					</div>
				)}

				{mode === "onboarding" && (
					<>
						<div>
							<label className={LABEL_CLASS} htmlFor="auth-full-name">
								Full name
							</label>
							<input
								id="auth-full-name"
								type="text"
								required
								value={fullName}
								onChange={(e) => setFullName(e.target.value)}
								placeholder="Ahmad"
								className={INPUT_CLASS}
							/>
						</div>
						<div>
							<label className={LABEL_CLASS} htmlFor="auth-headline">
								Headline <span className="text-studio-ink/50">(optional)</span>
							</label>
							<input
								id="auth-headline"
								type="text"
								value={headline}
								onChange={(e) => setHeadline(e.target.value)}
								placeholder="Developers & Designers"
								className={INPUT_CLASS}
							/>
						</div>
					</>
				)}

				{(mode === "onboarding" || mode === "login" || mode === "forgot-password") && (
					<div>
						<label className={LABEL_CLASS} htmlFor="auth-email">
							Email address
						</label>
						<input
							id="auth-email"
							type="email"
							required
							autoComplete="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="you@apolonsoft.dev"
							className={INPUT_CLASS}
						/>
					</div>
				)}

				{mode === "reset-password" && !initialToken && (
					<div>
						<label className={LABEL_CLASS} htmlFor="auth-token">
							Reset token
						</label>
						<input
							id="auth-token"
							type="text"
							required
							value={token}
							onChange={(e) => setToken(e.target.value)}
							placeholder="Paste token from email"
							className={INPUT_CLASS}
						/>
					</div>
				)}

				{(mode === "onboarding" || mode === "login" || mode === "reset-password") && (
					<div>
						<div className="flex items-center justify-between">
							<label className={LABEL_CLASS} htmlFor="auth-password">
								{mode === "reset-password" ? "New password" : "Password"}
							</label>
							{mode === "login" && (
								<a href="/forgot-password" className="text-link text-sm font-medium">
									Forgot password?
								</a>
							)}
						</div>
						<input
							id="auth-password"
							type="password"
							required
							minLength={mode === "login" ? 1 : 8}
							autoComplete={mode === "login" ? "current-password" : "new-password"}
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							className={INPUT_CLASS}
						/>
					</div>
				)}

				{mode === "reset-password" && (
					<div>
						<label className={LABEL_CLASS} htmlFor="auth-confirm-password">
							Confirm new password
						</label>
						<input
							id="auth-confirm-password"
							type="password"
							required
							minLength={8}
							autoComplete="new-password"
							value={confirmPassword}
							onChange={(e) => setConfirmPassword(e.target.value)}
							className={INPUT_CLASS}
						/>
					</div>
				)}

				<button
					type="submit"
					disabled={submitting}
					className="w-full cursor-pointer rounded-lg bg-studio-ink px-5 py-3 text-base font-medium text-white transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
				>
					{submitting ? "Please wait…" : copy.submit}
				</button>

				{(mode === "forgot-password" || mode === "reset-password") && (
					<div className="pt-1 text-center text-sm">
						<a href="/login" className="text-link font-medium">
							Back to sign in
						</a>
					</div>
				)}
			</form>
		</div>
	);
}
