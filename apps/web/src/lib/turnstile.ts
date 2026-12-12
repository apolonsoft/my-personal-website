const DEFAULT_SITEVERIFY_URL =
	"https://challenges.cloudflare.com/turnstile/v0/siteverify";

interface TurnstileConfig {
	secret: string;
	expectedHostnames: Set<string>;
	siteverifyUrl: string;
}

interface TurnstileVerifyResponse {
	success?: boolean;
	action?: string;
	hostname?: string;
}

export function resolveTurnstileConfig(locals?: App.Locals): TurnstileConfig {
	const env = locals?.runtime?.env;
	const secret = (env?.TURNSTILE_SECRET || import.meta.env.TURNSTILE_SECRET || "").trim();
	const rawHostnames = String(
		env?.TURNSTILE_HOSTNAMES || import.meta.env.TURNSTILE_HOSTNAMES || "",
	);
	const siteverifyUrl = String(
		env?.TURNSTILE_SITEVERIFY_URL ||
			import.meta.env.TURNSTILE_SITEVERIFY_URL ||
			DEFAULT_SITEVERIFY_URL,
	).trim();

	const expectedHostnames = new Set<string>(
		rawHostnames
			.split(",")
			.map((host: string) => host.trim())
			.filter(Boolean),
	);

	return { secret, expectedHostnames, siteverifyUrl };
}

export async function verifyTurnstileToken({
	token,
	remoteIp,
	expectedAction,
	locals,
}: {
	token: unknown;
	remoteIp?: string | null;
	expectedAction: string;
	locals?: App.Locals;
}): Promise<boolean> {
	if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
		return false;
	}

	const { secret, expectedHostnames, siteverifyUrl } = resolveTurnstileConfig(locals);
	if (!secret || expectedHostnames.size === 0 || !siteverifyUrl) {
		return false;
	}

	const formData = new URLSearchParams({
		secret,
		response: token,
		...(remoteIp ? { remoteip: remoteIp } : {}),
	});

	try {
		const response = await fetch(siteverifyUrl, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			signal: AbortSignal.timeout(10_000),
			body: formData,
		});
		if (!response.ok) {
			return false;
		}
		const result = (await response.json()) as TurnstileVerifyResponse;
		return (
			result.success === true &&
			result.action === expectedAction &&
			typeof result.hostname === "string" &&
			expectedHostnames.has(result.hostname)
		);
	} catch {
		return false;
	}
}
