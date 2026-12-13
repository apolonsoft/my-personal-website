"""Public per-post comments and admin moderation API router."""

from typing import Annotated, Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import Session, select

from auth import is_admin_authenticated, require_admin
from comments import (
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
    apply_bulk_comment_action,
    approve_comment,
    archive_comment,
    archive_stale_comments,
    create_author_comment,
    create_guest_comment,
    empty_trash,
    list_admin_comments,
    list_public_comments,
    permanently_delete_comment,
    purge_expired_trash,
    restore_comment,
    send_moderation_alert,
    soft_delete_comment,
    to_admin_comment_read,
    to_comment_read,
    update_own_comment,
)
from config import get_settings
from database import get_session
from email_service import EmailSender, get_email_sender
from engagement import VISITOR_ID_PATTERN, hash_visitor_id
from models import (
    AdminCommentListResponse,
    AdminCommentRead,
    BulkCommentActionRequest,
    BulkCommentActionResponse,
    CommentCreate,
    CommentListResponse,
    CommentRead,
    CommentUpdate,
    Post,
    PostComment,
    TrashPurgeResponse,
    User,
    utcnow,
)
from security import decode_access_token

router = APIRouter(tags=["comments"])
_optional_bearer = HTTPBearer(auto_error=False)
PRIVATE_NO_STORE = "private, no-store"


def _get_published_post(session: Session, slug: str) -> Post:
    """Fetch a published post by slug or raise 404."""
    post = session.exec(select(Post).where(Post.slug == slug)).first()
    if post is None or not post.published or post.id is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


def _optional_visitor_hash(request: Request, x_visitor_id: Optional[str]) -> Optional[str]:
    """Validate optional X-Visitor-Id UUID header and return its keyed HMAC hash."""
    if x_visitor_id is None:
        return None
    if not VISITOR_ID_PATTERN.match(x_visitor_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing or invalid visitor id.",
        )
    secret = get_settings(request).jwt_secret
    return hash_visitor_id(secret, x_visitor_id.lower())


def _require_visitor_hash(request: Request, x_visitor_id: Optional[str]) -> str:
    """Require a valid X-Visitor-Id UUID header and return its keyed HMAC hash."""
    visitor_hash = _optional_visitor_hash(request, x_visitor_id)
    if visitor_hash is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing or invalid visitor id.",
        )
    return visitor_hash


def _resolve_admin_user(
    request: Request,
    session: Session,
    credentials: Optional[HTTPAuthorizationCredentials],
) -> Optional[User]:
    """Resolve the active admin User from a Bearer JWT or primary active admin fallback."""
    if credentials is not None and credentials.scheme.lower() == "bearer":
        secret = get_settings(request).jwt_secret
        if secret:
            payload = decode_access_token(credentials.credentials, secret)
            sub = payload.get("sub") if payload is not None else None
            if sub is not None:
                try:
                    user = session.get(User, int(sub))
                except (TypeError, ValueError):
                    user = None
                if user is not None and user.is_active:
                    return user
    return session.exec(
        select(User)
        .where(User.is_active == True)  # noqa: E712
        .order_by(User.id.asc())
        .limit(1)
    ).first()


def _get_post_comment(session: Session, post: Post, comment_id: int) -> PostComment:
    """Fetch a comment belonging to `post` or raise 404."""
    assert post.id is not None
    comment = session.get(PostComment, comment_id)
    if comment is None or comment.post_id != post.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    return comment


def _get_comment_with_post(session: Session, comment_id: int) -> tuple[PostComment, Post]:
    """Fetch a comment and its parent post or raise 404."""
    comment = session.get(PostComment, comment_id)
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    post = session.get(Post, comment.post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return comment, post


@router.get("/api/posts/{slug}/comments", response_model=CommentListResponse)
async def get_post_comments(
    slug: str,
    request: Request,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    credentials: Annotated[Optional[HTTPAuthorizationCredentials], Depends(_optional_bearer)],
    x_visitor_id: Annotated[Optional[str], Header()] = None,
    limit: int = Query(default=DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE),
    offset: int = Query(default=0, ge=0),
) -> CommentListResponse:
    """List approved comments for a published post plus the caller's own pending comments."""
    post = _get_published_post(session, slug)
    if archive_stale_comments(session, utcnow(), get_settings(request).comment_archive_after_days) > 0:
        session.refresh(post)
    visitor_hash = _optional_visitor_hash(request, x_visitor_id)
    is_admin = is_admin_authenticated(request, credentials)
    admin_name: Optional[str] = None
    if is_admin:
        admin_user = _resolve_admin_user(request, session, credentials)
        admin_name = admin_user.full_name if admin_user is not None else "Author"

    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return list_public_comments(
        session,
        post,
        visitor_hash,
        is_admin=is_admin,
        admin_name=admin_name,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/api/posts/{slug}/comments",
    response_model=CommentRead,
    status_code=status.HTTP_201_CREATED,
)
async def post_comment(
    slug: str,
    payload: CommentCreate,
    request: Request,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    email_sender: Annotated[EmailSender, Depends(get_email_sender)],
    credentials: Annotated[Optional[HTTPAuthorizationCredentials], Depends(_optional_bearer)],
    x_visitor_id: Annotated[Optional[str], Header()] = None,
    x_comment_as: Annotated[Optional[str], Header()] = None,
) -> CommentRead:
    """Create a pending guest comment or an immediately approved admin author comment."""
    post = _get_published_post(session, slug)
    response.headers["Cache-Control"] = PRIVATE_NO_STORE

    if x_comment_as == "admin":
        if not is_admin_authenticated(request, credentials):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Unauthorized",
                headers={"WWW-Authenticate": "Bearer"},
            )
        admin_user = _resolve_admin_user(request, session, credentials)
        if admin_user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Unauthorized",
                headers={"WWW-Authenticate": "Bearer"},
            )
        comment = create_author_comment(session, post, admin_user, payload.body)
        return to_comment_read(comment, None)

    if payload.website.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid comment submission.",
        )

    visitor_hash = _require_visitor_hash(request, x_visitor_id)
    comment = create_guest_comment(session, post, visitor_hash, payload.author_name, payload.body)
    await send_moderation_alert(request, session, email_sender, post, comment)
    return to_comment_read(comment, visitor_hash)


@router.patch("/api/posts/{slug}/comments/{comment_id}", response_model=CommentRead)
async def edit_own_comment(
    slug: str,
    comment_id: int,
    payload: CommentUpdate,
    request: Request,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    email_sender: Annotated[EmailSender, Depends(get_email_sender)],
    x_visitor_id: Annotated[Optional[str], Header()] = None,
) -> CommentRead:
    """Edit a visitor's own comment (demoting approved comments back to pending)."""
    post = _get_published_post(session, slug)
    visitor_hash = _require_visitor_hash(request, x_visitor_id)
    comment = _get_post_comment(session, post, comment_id)
    if comment.deleted_at is not None or comment.archived_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")

    updated, needs_alert = update_own_comment(session, post, comment, visitor_hash, payload.body)
    if needs_alert:
        await send_moderation_alert(request, session, email_sender, post, updated)
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return to_comment_read(updated, visitor_hash)


@router.delete(
    "/api/posts/{slug}/comments/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_own_comment(
    slug: str,
    comment_id: int,
    request: Request,
    session: Annotated[Session, Depends(get_session)],
    x_visitor_id: Annotated[Optional[str], Header()] = None,
) -> Response:
    """Delete a visitor's own comment (allowed even when comments are closed)."""
    post = _get_published_post(session, slug)
    visitor_hash = _require_visitor_hash(request, x_visitor_id)
    comment = _get_post_comment(session, post, comment_id)
    if comment.deleted_at is not None or comment.archived_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")

    if comment.is_author or comment.visitor_hash != visitor_hash:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own comments.",
        )

    soft_delete_comment(session, comment, "visitor")
    return Response(
        status_code=status.HTTP_204_NO_CONTENT,
        headers={"Cache-Control": PRIVATE_NO_STORE},
    )


@router.get("/api/comments", response_model=AdminCommentListResponse)
async def admin_list_comments(
    request: Request,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
    status_filter: Annotated[
        Literal["pending", "approved", "archived", "trash", "all"], Query(alias="status")
    ] = "pending",
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> AdminCommentListResponse:
    """List comments for the admin moderation queue after running retention sweeps."""
    settings = get_settings(request)
    now = utcnow()
    archive_stale_comments(session, now, settings.comment_archive_after_days)
    purge_expired_trash(session, now, settings.comment_trash_retention_days)
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return list_admin_comments(session, status_filter, limit=limit, offset=offset)


@router.post("/api/comments/bulk", response_model=BulkCommentActionResponse)
async def admin_bulk_comments(
    payload: BulkCommentActionRequest,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
) -> BulkCommentActionResponse:
    """Apply a bulk moderation or lifecycle action to selected comment IDs."""
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return apply_bulk_comment_action(session, payload.ids, payload.action)


@router.delete("/api/comments/trash", response_model=TrashPurgeResponse)
async def admin_empty_trash(
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
) -> TrashPurgeResponse:
    """Permanently delete all comments currently in Trash."""
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return TrashPurgeResponse(deleted_count=empty_trash(session))


@router.post("/api/comments/{comment_id}/approve", response_model=AdminCommentRead)
async def admin_approve_comment(
    comment_id: int,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
) -> AdminCommentRead:
    """Approve an active pending comment and recompute its post's comment_count."""
    comment, post = _get_comment_with_post(session, comment_id)
    approved = approve_comment(session, comment)
    session.refresh(post)
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return to_admin_comment_read(
        approved, post.slug, post.title, post_comment_count=post.comment_count
    )


@router.post("/api/comments/{comment_id}/archive", response_model=AdminCommentRead)
async def admin_archive_comment(
    comment_id: int,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
) -> AdminCommentRead:
    """Archive a non-trashed comment and recompute its post's comment_count."""
    comment, post = _get_comment_with_post(session, comment_id)
    archived = archive_comment(session, comment)
    session.refresh(post)
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return to_admin_comment_read(
        archived, post.slug, post.title, post_comment_count=post.comment_count
    )


@router.post("/api/comments/{comment_id}/restore", response_model=AdminCommentRead)
async def admin_restore_comment(
    comment_id: int,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
) -> AdminCommentRead:
    """Restore an archived or trashed comment to its prior moderation status."""
    comment, post = _get_comment_with_post(session, comment_id)
    restored = restore_comment(session, comment)
    session.refresh(post)
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return to_admin_comment_read(
        restored, post.slug, post.title, post_comment_count=post.comment_count
    )


@router.delete("/api/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_comment(
    comment_id: int,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
) -> Response:
    """Move any non-trashed comment to Trash and recompute comment_count."""
    comment = session.get(PostComment, comment_id)
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")

    soft_delete_comment(session, comment, "admin")
    return Response(
        status_code=status.HTTP_204_NO_CONTENT,
        headers={"Cache-Control": PRIVATE_NO_STORE},
    )


@router.delete("/api/comments/{comment_id}/permanent", status_code=status.HTTP_204_NO_CONTENT)
async def admin_permanently_delete_comment(
    comment_id: int,
    session: Annotated[Session, Depends(get_session)],
    _admin: Annotated[None, Depends(require_admin)],
) -> Response:
    """Permanently delete a trashed comment from D1."""
    comment = session.get(PostComment, comment_id)
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")

    permanently_delete_comment(session, comment)
    return Response(
        status_code=status.HTTP_204_NO_CONTENT,
        headers={"Cache-Control": PRIVATE_NO_STORE},
    )
