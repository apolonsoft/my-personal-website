import type { ApiEngagement, ApiVote } from "./api";

export interface EngagementStats {
	views: number;
	likes: number;
	dislikes: number;
	comments?: number;
}

export interface EngagementState extends EngagementStats {
	myVote: ApiVote;
}

const compactFormatter = new Intl.NumberFormat("en", {
	notation: "compact",
	maximumFractionDigits: 1,
});

export function formatCount(count: number): string {
	return compactFormatter.format(count);
}

export function formatCountLabel(count: number, singular: string): string {
	return `${count.toLocaleString("en")} ${count === 1 ? singular : `${singular}s`}`;
}

export function fromApi(engagement: ApiEngagement): EngagementState {
	return {
		views: engagement.view_count,
		likes: engagement.like_count,
		dislikes: engagement.dislike_count,
		myVote: engagement.my_vote,
	};
}

export function nextVote(current: ApiVote, clicked: "like" | "dislike"): ApiVote {
	return current === clicked ? null : clicked;
}

export function applyVote(state: EngagementState, next: ApiVote): EngagementState {
	let likes = state.likes;
	let dislikes = state.dislikes;

	if (state.myVote === "like") {
		likes = Math.max(0, likes - 1);
	} else if (state.myVote === "dislike") {
		dislikes = Math.max(0, dislikes - 1);
	}

	if (next === "like") {
		likes += 1;
	} else if (next === "dislike") {
		dislikes += 1;
	}

	return {
		views: state.views,
		likes,
		dislikes,
		myVote: next,
	};
}
