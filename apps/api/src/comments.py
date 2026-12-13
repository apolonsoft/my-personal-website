"""Comments service for blog post moderation, rate limiting, and notifications."""

from datetime import datetime, timedelta, timezone
import html
import logging
import re
from typing import Any, Literal, Optional

from fastapi import HTTPException, Request, status
from sqlalchemy import delete, func, update
from sqlmodel import Session, col, select

from config import get_settings
from email_service import EmailMessage, EmailSender
from models import (
    AdminCommentListResponse,
    AdminCommentRead,
    AffectedPostCommentCount,
    BulkCommentActionResponse,
    CommentBulkAction,
    CommentDeletedBy,
    CommentListResponse,
    CommentRead,
    Post,
    PostComment,
    User,
    utcnow,
)

logger = logging.getLogger("comments")

COOLDOWN_SECONDS = 30
HOURLY_LIMIT = 10
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 50
AUTHOR_NAME_MAX = 80
BODY_MAX = 2000

_WHITESPACE_RUN = re.compile(r"[ \t]+")
_EXCESS_NEWLINES = re.compile(r"\n{3,}")


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def normalize_author_name(raw: str) -> str:
    """Trim and collapse horizontal whitespace in a display name, validating 1..80 chars."""
    cleaned = _WHITESPACE_RUN.sub(" ", raw.strip())
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Display name is required.",
        )
    if len(cleaned) > AUTHOR_NAME_MAX:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Display name must be at most {AUTHOR_NAME_MAX} characters.",
        )
    return cleaned


def normalize_comment_body(raw: str) -> str:
    """Normalize line breaks, collapse 3+ newlines to 2, trim, and validate 1..2000 chars."""
    normalized = raw.replace("\r\n", "\n").replace("\r", "\n")
    normalized = _EXCESS_NEWLINES.sub("\n\n", normalized).strip()
    if not normalized:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Comment body is required.",
        )
    if len(normalized) > BODY_MAX:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Comment body must be at most {BODY_MAX} characters.",
        )
    return normalized


def _active_comment_clauses() -> tuple[Any, ...]:
    """Return SQLAlchemy filter clauses matching active (non-trashed, non-archived) comments."""
    return (
        col(PostComment.deleted_at).is_(None),
        col(PostComment.archived_at).is_(None),
    )


def recompute_comment_count(session: Session, post_id: int) -> int:
    """Atomically recompute posts.comment_count from active approved post_comments rows."""
    approved_sq = (
        select(func.count(PostComment.id))
        .where(
            PostComment.post_id == post_id,
            PostComment.status == "approved",
            *_active_comment_clauses(),
        )
        .scalar_subquery()
    )
    session.execute(
        update(Post).where(Post.id == post_id).values(comment_count=approved_sq)
    )
    count = session.exec(select(Post.comment_count).where(Post.id == post_id)).one()
    return int(count)


def check_guest_rate_limit(session: Session, visitor_hash: str, now: datetime) -> None:
    """Enforce per-visitor 30s cooldown and 10 comments/hour limit."""
    now_utc = _as_utc(now)
    latest = session.exec(
        select(PostComment.created_at)
        .where(PostComment.visitor_hash == visitor_hash)
        .order_by(PostComment.created_at.desc())
        .limit(1)
    ).first()
    if latest is not None and (now_utc - _as_utc(latest)).total_seconds() < COOLDOWN_SECONDS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Please wait before posting another comment.",
        )

    cutoff = now_utc - timedelta(hours=1)
    hourly_count = session.exec(
        select(func.count(PostComment.id)).where(
            PostComment.visitor_hash == visitor_hash,
            PostComment.created_at >= cutoff,
        )
    ).one()
    if int(hourly_count) >= HOURLY_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Hourly comment limit reached. Please try again later.",
        )


def to_comment_read(comment: PostComment, visitor_hash: Optional[str]) -> CommentRead:
    """Convert a PostComment row to public CommentRead without exposing visitor_hash."""
    assert comment.id is not None
    is_mine = bool(
        not comment.is_author
        and visitor_hash is not None
        and comment.visitor_hash == visitor_hash
    )
    return CommentRead(
        id=comment.id,
        post_id=comment.post_id,
        author_name=comment.author_name,
        body=comment.body,
        is_author=comment.is_author,
        status=comment.status,  # type: ignore[arg-type]
        is_mine=is_mine,
        created_at=comment.created_at,
        updated_at=comment.updated_at,
        edited_at=comment.edited_at,
    )


def to_admin_comment_read(
    comment: PostComment,
    post_slug: str,
    post_title: str,
    *,
    post_comment_count: int = 0,
) -> AdminCommentRead:
    """Convert a PostComment row and post metadata to AdminCommentRead."""
    assert comment.id is not None
    return AdminCommentRead(
        id=comment.id,
        post_id=comment.post_id,
        post_slug=post_slug,
        post_title=post_title,
        author_name=comment.author_name,
        body=comment.body,
        is_author=comment.is_author,
        status=comment.status,  # type: ignore[arg-type]
        created_at=comment.created_at,
        updated_at=comment.updated_at,
        edited_at=comment.edited_at,
        post_comment_count=post_comment_count,
        archived_at=comment.archived_at,
        deleted_at=comment.deleted_at,
        deleted_by=comment.deleted_by,  # type: ignore[arg-type]
    )


def list_public_comments(
    session: Session,
    post: Post,
    visitor_hash: Optional[str],
    *,
    is_admin: bool,
    admin_name: Optional[str],
    limit: int = DEFAULT_PAGE_SIZE,
    offset: int = 0,
) -> CommentListResponse:
    """List approved comments (newest first) plus the caller's own pending comments on page 1."""
    assert post.id is not None
    my_pending: list[CommentRead] = []
    if offset == 0 and visitor_hash is not None:
        pending_rows = session.exec(
            select(PostComment)
            .where(
                PostComment.post_id == post.id,
                PostComment.status == "pending",
                PostComment.visitor_hash == visitor_hash,
                PostComment.is_author == False,  # noqa: E712
                *_active_comment_clauses(),
            )
            .order_by(PostComment.created_at.desc(), PostComment.id.desc())
        ).all()
        my_pending = [to_comment_read(row, visitor_hash) for row in pending_rows]

    approved_rows = session.exec(
        select(PostComment)
        .where(
            PostComment.post_id == post.id,
            PostComment.status == "approved",
            *_active_comment_clauses(),
        )
        .order_by(PostComment.created_at.desc(), PostComment.id.desc())
        .offset(offset)
        .limit(limit + 1)
    ).all()
    has_more = len(approved_rows) > limit
    page_rows = approved_rows[:limit]
    return CommentListResponse(
        comments_enabled=post.comments_enabled,
        comment_count=post.comment_count,
        is_admin=is_admin,
        admin_name=admin_name,
        my_pending=my_pending,
        items=[to_comment_read(row, visitor_hash) for row in page_rows],
        has_more=has_more,
        next_offset=(offset + limit) if has_more else None,
    )


def create_guest_comment(
    session: Session,
    post: Post,
    visitor_hash: str,
    author_name: str,
    body: str,
) -> PostComment:
    """Create a pending guest comment after checking comments_enabled and rate limits."""
    assert post.id is not None
    if not post.comments_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Comments are closed on this post.",
        )
    now = utcnow()
    check_guest_rate_limit(session, visitor_hash, now)
    comment = PostComment(
        post_id=post.id,
        visitor_hash=visitor_hash,
        author_name=normalize_author_name(author_name),
        body=normalize_comment_body(body),
        is_author=False,
        status="pending",
        created_at=now,
        updated_at=now,
    )
    session.add(comment)
    session.commit()
    session.refresh(comment)
    return comment


def create_author_comment(
    session: Session,
    post: Post,
    admin_user: User,
    body: str,
) -> PostComment:
    """Create an immediately approved verified author comment and update comment_count."""
    assert post.id is not None
    now = utcnow()
    author_name = (admin_user.full_name.strip() or "Author")[:AUTHOR_NAME_MAX]
    comment = PostComment(
        post_id=post.id,
        visitor_hash=None,
        author_name=author_name,
        body=normalize_comment_body(body),
        is_author=True,
        status="approved",
        created_at=now,
        updated_at=now,
    )
    session.add(comment)
    session.flush()
    recompute_comment_count(session, post.id)
    session.commit()
    session.refresh(comment)
    return comment


def update_own_comment(
    session: Session,
    post: Post,
    comment: PostComment,
    visitor_hash: str,
    body: str,
) -> tuple[PostComment, bool]:
    """Edit a visitor's own comment, demoting approved comments back to pending."""
    if not post.comments_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Comments are closed on this post.",
        )
    if comment.is_author or comment.visitor_hash != visitor_hash:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own comments.",
        )

    now = utcnow()
    was_approved = comment.status == "approved"
    comment.body = normalize_comment_body(body)
    comment.updated_at = now
    comment.edited_at = now
    if was_approved:
        comment.status = "pending"

    session.add(comment)
    session.flush()
    if was_approved:
        recompute_comment_count(session, comment.post_id)
    session.commit()
    session.refresh(comment)
    return comment, True


def delete_comment_and_recompute(session: Session, comment: PostComment) -> None:
    """Delete a comment and recompute its post's approved comment_count."""
    post_id = comment.post_id
    session.delete(comment)
    session.flush()
    recompute_comment_count(session, post_id)
    session.commit()


def list_admin_comments(
    session: Session,
    status_filter: Literal["pending", "approved", "archived", "trash", "all"] = "pending",
    limit: int = DEFAULT_PAGE_SIZE,
    offset: int = 0,
) -> AdminCommentListResponse:
    """List comments with associated post metadata for the admin moderation queue."""
    pending_count = int(
        session.exec(
            select(func.count(PostComment.id)).where(
                PostComment.status == "pending",
                *_active_comment_clauses(),
            )
        ).one()
    )
    archived_count = int(
        session.exec(
            select(func.count(PostComment.id)).where(
                col(PostComment.deleted_at).is_(None),
                col(PostComment.archived_at).is_not(None),
            )
        ).one()
    )
    trash_count = int(
        session.exec(
            select(func.count(PostComment.id)).where(
                col(PostComment.deleted_at).is_not(None),
            )
        ).one()
    )

    statement = select(PostComment, Post.slug, Post.title, Post.comment_count).join(
        Post, PostComment.post_id == Post.id
    )
    if status_filter == "pending":
        statement = statement.where(PostComment.status == "pending", *_active_comment_clauses())
    elif status_filter == "approved":
        statement = statement.where(PostComment.status == "approved", *_active_comment_clauses())
    elif status_filter == "archived":
        statement = statement.where(
            col(PostComment.deleted_at).is_(None),
            col(PostComment.archived_at).is_not(None),
        )
    elif status_filter == "trash":
        statement = statement.where(col(PostComment.deleted_at).is_not(None))
    else:  # "all": active + archived, keeping Trash isolated
        statement = statement.where(col(PostComment.deleted_at).is_(None))

    rows = session.exec(
        statement.order_by(PostComment.created_at.desc(), PostComment.id.desc())
        .offset(offset)
        .limit(limit + 1)
    ).all()
    has_more = len(rows) > limit
    items = [
        to_admin_comment_read(
            comment, post_slug, post_title, post_comment_count=int(post_comment_count)
        )
        for comment, post_slug, post_title, post_comment_count in rows[:limit]
    ]
    return AdminCommentListResponse(
        pending_count=pending_count,
        archived_count=archived_count,
        trash_count=trash_count,
        items=items,
        has_more=has_more,
        next_offset=(offset + limit) if has_more else None,
    )


def approve_comment(session: Session, comment: PostComment) -> PostComment:
    """Approve an active pending comment (preserving edited_at) and recompute comment_count."""
    if comment.deleted_at is not None or comment.archived_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Restore comment before approving.",
        )
    comment.status = "approved"
    comment.updated_at = utcnow()
    session.add(comment)
    session.flush()
    recompute_comment_count(session, comment.post_id)
    session.commit()
    session.refresh(comment)
    return comment


def soft_delete_comment(
    session: Session, comment: PostComment, deleted_by: CommentDeletedBy
) -> PostComment:
    """Move a comment to Trash, clear archived_at, and recompute comment_count."""
    if comment.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Comment is already in Trash.",
        )
    now = utcnow()
    comment.deleted_at = now
    comment.deleted_by = deleted_by
    comment.archived_at = None
    comment.updated_at = now
    session.add(comment)
    session.flush()
    recompute_comment_count(session, comment.post_id)
    session.commit()
    session.refresh(comment)
    return comment


def archive_comment(session: Session, comment: PostComment) -> PostComment:
    """Archive a non-trashed comment and recompute comment_count."""
    if comment.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Restore comment from Trash before archiving.",
        )
    if comment.archived_at is not None:
        return comment
    now = utcnow()
    comment.archived_at = now
    comment.updated_at = now
    session.add(comment)
    session.flush()
    recompute_comment_count(session, comment.post_id)
    session.commit()
    session.refresh(comment)
    return comment


def restore_comment(session: Session, comment: PostComment) -> PostComment:
    """Restore an archived or trashed comment to its prior moderation status."""
    now = utcnow()
    comment.deleted_at = None
    comment.deleted_by = None
    comment.archived_at = None
    comment.updated_at = now
    session.add(comment)
    session.flush()
    recompute_comment_count(session, comment.post_id)
    session.commit()
    session.refresh(comment)
    return comment


def permanently_delete_comment(session: Session, comment: PostComment) -> None:
    """Permanently delete a comment that is already in Trash."""
    if comment.deleted_at is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only trashed comments can be permanently deleted.",
        )
    session.delete(comment)
    session.commit()


def empty_trash(session: Session) -> int:
    """Permanently delete all trashed comments and return the deleted count."""
    result = session.execute(
        delete(PostComment).where(col(PostComment.deleted_at).is_not(None))
    )
    session.commit()
    return int(result.rowcount or 0)


def apply_bulk_comment_action(
    session: Session,
    comment_ids: list[int],
    action: CommentBulkAction,
) -> BulkCommentActionResponse:
    """Apply a moderation or lifecycle action to selected comments in one transaction."""
    unique_ids = list(dict.fromkeys(comment_ids))
    if not unique_ids:
        return BulkCommentActionResponse(updated_count=0, affected_posts=[])

    rows = session.exec(
        select(PostComment).where(col(PostComment.id).in_(unique_ids))
    ).all()
    if not rows:
        return BulkCommentActionResponse(updated_count=0, affected_posts=[])

    now = utcnow()
    updated_count = 0
    affected_post_ids: set[int] = set()

    for comment in rows:
        if action == "approve":
            if (
                comment.deleted_at is None
                and comment.archived_at is None
                and comment.status != "approved"
            ):
                comment.status = "approved"
                comment.updated_at = now
                session.add(comment)
                updated_count += 1
                affected_post_ids.add(comment.post_id)
        elif action == "archive":
            if comment.deleted_at is None and comment.archived_at is None:
                comment.archived_at = now
                comment.updated_at = now
                session.add(comment)
                updated_count += 1
                affected_post_ids.add(comment.post_id)
        elif action == "trash":
            if comment.deleted_at is None:
                comment.deleted_at = now
                comment.deleted_by = "admin"
                comment.archived_at = None
                comment.updated_at = now
                session.add(comment)
                updated_count += 1
                affected_post_ids.add(comment.post_id)
        elif action == "restore":
            if comment.deleted_at is not None or comment.archived_at is not None:
                comment.deleted_at = None
                comment.deleted_by = None
                comment.archived_at = None
                comment.updated_at = now
                session.add(comment)
                updated_count += 1
                affected_post_ids.add(comment.post_id)
        elif action == "permanent_delete":
            if comment.deleted_at is not None:
                session.delete(comment)
                updated_count += 1
                affected_post_ids.add(comment.post_id)

    affected_posts: list[AffectedPostCommentCount] = []
    if updated_count > 0:
        session.flush()
        posts = session.exec(
            select(Post).where(col(Post.id).in_(sorted(affected_post_ids))).order_by(col(Post.id))
        ).all()
        for post in posts:
            if post.id is not None:
                count = recompute_comment_count(session, post.id)
                affected_posts.append(
                    AffectedPostCommentCount(
                        post_id=post.id,
                        post_slug=post.slug,
                        comment_count=count,
                    )
                )
        session.commit()

    return BulkCommentActionResponse(updated_count=updated_count, affected_posts=affected_posts)


def archive_stale_comments(session: Session, now: datetime, archive_after_days: int) -> int:
    """Auto-archive active comments older than archive_after_days and recompute counts."""
    if archive_after_days <= 0:
        return 0
    now_utc = _as_utc(now)
    cutoff = now_utc - timedelta(days=archive_after_days)
    affected_post_ids = session.exec(
        select(PostComment.post_id)
        .where(
            *_active_comment_clauses(),
            PostComment.created_at <= cutoff,
        )
        .distinct()
    ).all()
    if not affected_post_ids:
        return 0

    result = session.execute(
        update(PostComment)
        .where(
            *_active_comment_clauses(),
            PostComment.created_at <= cutoff,
        )
        .values(archived_at=now_utc, updated_at=now_utc)
    )
    session.flush()
    for post_id in affected_post_ids:
        recompute_comment_count(session, post_id)
    session.commit()
    return int(result.rowcount or 0)


def purge_expired_trash(session: Session, now: datetime, retention_days: int) -> int:
    """Permanently delete trashed comments older than retention_days."""
    if retention_days <= 0:
        return 0
    cutoff = _as_utc(now) - timedelta(days=retention_days)
    result = session.execute(
        delete(PostComment).where(
            col(PostComment.deleted_at).is_not(None),
            col(PostComment.deleted_at) <= cutoff,
        )
    )
    purged = int(result.rowcount or 0)
    if purged > 0:
        session.commit()
    return purged


async def send_moderation_alert(
    request: Request,
    session: Session,
    email_sender: EmailSender,
    post: Post,
    comment: PostComment,
) -> None:
    """Send a non-blocking HTML-escaped moderation alert email to the primary active admin."""
    settings = get_settings(request)
    admin_email = session.exec(
        select(User.email)
        .where(User.is_active == True)  # noqa: E712
        .order_by(User.id.asc())
        .limit(1)
    ).first()
    recipient = admin_email or settings.email_from

    admin_url = f"{settings.frontend_url.rstrip('/')}/admin"
    snippet = comment.body if len(comment.body) <= 280 else f"{comment.body[:277]}..."

    text_body = (
        f"New comment awaiting moderation on \"{post.title}\"\n\n"
        f"Author: {comment.author_name}\n"
        f"Comment:\n{snippet}\n\n"
        f"Review in Studio Admin: {admin_url}\n"
    )
    html_body = (
        f"<p>New comment awaiting moderation on <strong>{html.escape(post.title)}</strong></p>"
        f"<p><strong>Author:</strong> {html.escape(comment.author_name)}</p>"
        f"<blockquote>{html.escape(snippet).replace(chr(10), '<br>')}</blockquote>"
        f"<p><a href=\"{html.escape(admin_url)}\">Review in Studio Admin</a></p>"
    )
    message = EmailMessage(
        to=recipient,
        subject=f"New comment awaiting moderation: {post.title}",
        text=text_body,
        html=html_body,
    )
    try:
        await email_sender.send(message)
    except Exception:
        logger.warning("Failed to send comment moderation alert email", exc_info=True)
