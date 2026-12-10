"""Engagement service for blog post views, likes, and dislikes."""

from datetime import date
import hashlib
import hmac
import re
from typing import Optional

from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlmodel import Session

from models import EngagementRead, Post, PostView, PostVote, VoteValue, utcnow

VISITOR_ID_PATTERN = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.I,
)
_BOT_PATTERN = re.compile(
    r"bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit",
    re.I,
)


def hash_visitor_id(secret: str, visitor_id: str) -> str:
    """Return a keyed SHA-256 hex digest for an anonymous visitor ID."""
    return hmac.new(
        secret.encode("utf-8"),
        f"visitor:{visitor_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def is_bot_user_agent(user_agent: Optional[str]) -> bool:
    """Return True when the User-Agent is missing or matches a known bot pattern."""
    if not user_agent or not user_agent.strip():
        return True
    return bool(_BOT_PATTERN.search(user_agent))


def recompute_counts(session: Session, post_id: int) -> None:
    """Recompute denormalized view/like/dislike counters from source rows."""
    views_sq = (
        select(func.count(PostView.id))
        .where(PostView.post_id == post_id)
        .scalar_subquery()
    )
    likes_sq = (
        select(func.count(PostVote.id))
        .where(PostVote.post_id == post_id, PostVote.value == 1)
        .scalar_subquery()
    )
    dislikes_sq = (
        select(func.count(PostVote.id))
        .where(PostVote.post_id == post_id, PostVote.value == -1)
        .scalar_subquery()
    )
    session.execute(
        update(Post)
        .where(Post.id == post_id)
        .values(view_count=views_sq, like_count=likes_sq, dislike_count=dislikes_sq)
    )


def record_view(
    session: Session,
    post_id: int,
    visitor_hash: str,
    today: date,
) -> None:
    """Idempotently record one view per visitor per UTC day and update post counts."""
    stmt = (
        sqlite_insert(PostView)
        .values(
            post_id=post_id,
            visitor_hash=visitor_hash,
            view_date=today.isoformat(),
            created_at=utcnow(),
        )
        .on_conflict_do_nothing(
            index_elements=["post_id", "visitor_hash", "view_date"],
        )
    )
    session.execute(stmt)
    recompute_counts(session, post_id)
    session.commit()


def set_vote(
    session: Session,
    post_id: int,
    visitor_hash: str,
    vote: Optional[VoteValue],
) -> None:
    """Upsert or delete a visitor's vote and update post counts."""
    if vote is None:
        session.execute(
            delete(PostVote).where(
                PostVote.post_id == post_id,
                PostVote.visitor_hash == visitor_hash,
            )
        )
    else:
        value = 1 if vote == "like" else -1
        now = utcnow()
        stmt = (
            sqlite_insert(PostVote)
            .values(
                post_id=post_id,
                visitor_hash=visitor_hash,
                value=value,
                created_at=now,
                updated_at=now,
            )
            .on_conflict_do_update(
                index_elements=["post_id", "visitor_hash"],
                set_={"value": value, "updated_at": now},
            )
        )
        session.execute(stmt)

    recompute_counts(session, post_id)
    session.commit()


def read_engagement(
    session: Session,
    post_id: int,
    visitor_hash: Optional[str],
) -> EngagementRead:
    """Return current engagement counts and the caller's vote for a post."""
    row = session.execute(
        select(Post.view_count, Post.like_count, Post.dislike_count).where(
            Post.id == post_id
        )
    ).one()

    my_vote: Optional[VoteValue] = None
    if visitor_hash is not None:
        vote_val = session.execute(
            select(PostVote.value).where(
                PostVote.post_id == post_id,
                PostVote.visitor_hash == visitor_hash,
            )
        ).scalar_one_or_none()
        if vote_val == 1:
            my_vote = "like"
        elif vote_val == -1:
            my_vote = "dislike"

    return EngagementRead(
        view_count=row.view_count,
        like_count=row.like_count,
        dislike_count=row.dislike_count,
        my_vote=my_vote,
    )
