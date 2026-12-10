"""Public blog post engagement (views, likes, dislikes) API router."""

from typing import Annotated, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import Session, select

from auth import is_admin_authenticated
from config import get_settings
from database import get_session
from engagement import (
    VISITOR_ID_PATTERN,
    hash_visitor_id,
    is_bot_user_agent,
    read_engagement,
    record_view,
    set_vote,
)
from models import EngagementRead, Post, VoteRequest, utcnow

router = APIRouter(prefix="/api/posts/{slug}/engagement", tags=["engagement"])
_optional_bearer = HTTPBearer(auto_error=False)
PRIVATE_NO_STORE = "private, no-store"


def _get_published_post(session: Session, slug: str) -> Post:
    """Fetch a published post by slug or raise 404."""
    post = session.exec(select(Post).where(Post.slug == slug)).first()
    if post is None or not post.published or post.id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )
    return post


def _visitor_hash(request: Request, x_visitor_id: Optional[str]) -> str:
    """Validate X-Visitor-Id UUID header and return its keyed HMAC hash."""
    if not x_visitor_id or not VISITOR_ID_PATTERN.match(x_visitor_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing or invalid visitor id.",
        )
    secret = get_settings(request).jwt_secret
    return hash_visitor_id(secret, x_visitor_id.lower())


@router.post("/view", response_model=EngagementRead)
async def track_post_view(
    slug: str,
    request: Request,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    credentials: Annotated[Optional[HTTPAuthorizationCredentials], Depends(_optional_bearer)],
    x_visitor_id: Annotated[Optional[str], Header()] = None,
) -> EngagementRead:
    """Record a daily unique view (excluding bots and admins) and return live engagement."""
    post = _get_published_post(session, slug)
    visitor_hash = _visitor_hash(request, x_visitor_id)
    assert post.id is not None

    user_agent = request.headers.get("user-agent")
    if not is_bot_user_agent(user_agent) and not is_admin_authenticated(request, credentials):
        record_view(session, post.id, visitor_hash, utcnow().date())

    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return read_engagement(session, post.id, visitor_hash)


@router.put("/vote", response_model=EngagementRead)
async def vote_post(
    slug: str,
    payload: VoteRequest,
    request: Request,
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    x_visitor_id: Annotated[Optional[str], Header()] = None,
) -> EngagementRead:
    """Set or clear the caller's like/dislike vote and return live engagement."""
    post = _get_published_post(session, slug)
    visitor_hash = _visitor_hash(request, x_visitor_id)
    assert post.id is not None

    set_vote(session, post.id, visitor_hash, payload.vote)
    response.headers["Cache-Control"] = PRIVATE_NO_STORE
    return read_engagement(session, post.id, visitor_hash)
