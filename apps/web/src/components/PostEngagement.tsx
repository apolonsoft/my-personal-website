import { useEffect, useState } from "react";
import type { ApiEngagement } from "../lib/api";
import {
	applyVote,
	formatCount,
	formatCountLabel,
	fromApi,
	nextVote,
	type EngagementState,
} from "../lib/engagement";

interface PostEngagementProps {
	slug: string;
}

function ThumbIcon({ direction }: { direction: "up" | "down" }) {
	return (
		<svg
			aria-hidden="true"
			width="14"
			height="14"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={direction === "down" ? "rotate-180" : undefined}
		>
			<path d="M7 10v12" />
			<path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
		</svg>
	);
}

export default function PostEngagement({ slug }: PostEngagementProps) {
	const [state, setState] = useState<EngagementState | null>(null);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [votingDisabled, setVotingDisabled] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		let ignore = false;

		fetch(`/api/engagement/${encodeURIComponent(slug)}`, {
			method: "POST",
			credentials: "same-origin",
			signal: controller.signal,
		})
			.then((res) => (res.ok ? (res.json() as Promise<ApiEngagement>) : null))
			.then((data) => {
				if (!ignore && data) {
					setState(fromApi(data));
				}
			})
			.catch(() => {
				// Keep article unobstructed if engagement fails to load.
			});

		return () => {
			ignore = true;
			controller.abort();
		};
	}, [slug]);

	async function handleVote(clicked: "like" | "dislike") {
		if (!state || pending || votingDisabled) {
			return;
		}

		const prev = state;
		const next = nextVote(state.myVote, clicked);
		setPending(true);
		setError(null);
		setState(applyVote(state, next));

		try {
			const res = await fetch(`/api/engagement/${encodeURIComponent(slug)}`, {
				method: "PUT",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ vote: next }),
			});
			if (res.ok) {
				const data = (await res.json()) as ApiEngagement;
				setState(fromApi(data));
				return;
			}
			setState(prev);
			if (res.status === 400) {
				setVotingDisabled(true);
				setError("Enable cookies to vote.");
			} else {
				setError("Couldn't save your vote. Try again.");
			}
		} catch {
			setState(prev);
			setError("Couldn't save your vote. Try again.");
		} finally {
			setPending(false);
		}
	}

	if (state === null) {
		return (
			<span className="invisible text-sm" aria-hidden="true">
				· 0 views
			</span>
		);
	}

	const buttonBase =
		"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
	const activeClass = "bg-studio-ink text-white";
	const idleClass = "border border-studio-ink/25 text-studio-ink/80 hover:bg-studio-ink/5";

	return (
		<div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-studio-ink/70">
			<span aria-hidden="true">·</span>
			<span aria-label={formatCountLabel(state.views, "view")}>
				{formatCount(state.views)} {state.views === 1 ? "view" : "views"}
			</span>
			<button
				type="button"
				aria-pressed={state.myVote === "like"}
				aria-label={`Like (${formatCountLabel(state.likes, "like")})`}
				disabled={pending || votingDisabled}
				onClick={() => handleVote("like")}
				className={`${buttonBase} ${state.myVote === "like" ? activeClass : idleClass}`}
			>
				<ThumbIcon direction="up" />
				<span>{formatCount(state.likes)}</span>
			</button>
			<button
				type="button"
				aria-pressed={state.myVote === "dislike"}
				aria-label={`Dislike (${formatCountLabel(state.dislikes, "dislike")})`}
				disabled={pending || votingDisabled}
				onClick={() => handleVote("dislike")}
				className={`${buttonBase} ${state.myVote === "dislike" ? activeClass : idleClass}`}
			>
				<ThumbIcon direction="down" />
				<span>{formatCount(state.dislikes)}</span>
			</button>
			{error && (
				<span role="status" className="text-xs text-studio-ink/70">
					{error}
				</span>
			)}
		</div>
	);
}
