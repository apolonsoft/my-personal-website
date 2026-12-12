"""Unit tests for the comments service module."""

import asyncio
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from fastapi import HTTPException
import pytest
from sqlmodel import Session
from starlette.requests import Request

from comments import (
    COOLDOWN_SECONDS,
    HOURLY_LIMIT,
    approve_comment,
    check_guest_rate_limit,
    create_author_comment,
    create_guest_comment,
    delete_comment_and_recompute,
    list_admin_comments,
    list_public_comments,
    normalize_author_name,
    normalize_comment_body,
    recompute_comment_count,
    send_moderation_alert,
    to_comment_read,
    update_own_comment,
)
from email_service import EmailMessage, InMemoryEmailSender
from models import Post, PostComment, User


def _make_post(session: Session, *, slug: str = "test-post", comments_enabled: bool = True) -> Post:
    post = Post(
        slug=slug,
        title="Test <Post>",
        description="Summary",
        content="Body",
        category="Engineering",
        hero_image_url="/images/hero.webp",
        pub_date=datetime(2026, 12, 1, tzinfo=timezone.utc),
        comments_enabled=comments_enabled,
    )
    session.add(post)
    session.commit()
    session.refresh(post)
    return post


def _make_admin(session: Session, *, email: str = "admin@example.com") -> User:
    user = User(
        email=email,
        password_hash="hashed",
        full_name="Site Owner",
        is_active=True,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def _make_request() -> Request:
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/posts/test-post/comments",
        "headers": [],
        "env": SimpleNamespace(
            FRONTEND_URL="https://example.com",
            EMAIL_FROM="noreply@example.com",
        ),
    }
    return Request(scope)


def test_normalize_author_name_trims_and_validates_bounds() -> None:
    assert normalize_author_name("  Alice   Smith  ") == "Alice Smith"

    with pytest.raises(HTTPException) as empty_exc:
        normalize_author_name("   \t ")
    assert empty_exc.value.status_code == 422

    with pytest.raises(HTTPException) as long_exc:
        normalize_author_name("a" * 81)
    assert long_exc.value.status_code == 422


def test_normalize_comment_body_normalizes_newlines_and_bounds() -> None:
    raw = "  Line 1\r\n\r\n\r\n\r\nLine 2\rLine 3  "
    assert normalize_comment_body(raw) == "Line 1\n\nLine 2\nLine 3"

    with pytest.raises(HTTPException) as empty_exc:
        normalize_comment_body("  \r\n  ")
    assert empty_exc.value.status_code == 422

    with pytest.raises(HTTPException) as long_exc:
        normalize_comment_body("x" * 2001)
    assert long_exc.value.status_code == 422


def test_rate_limit_enforces_cooldown_and_hourly_cap(session: Session) -> None:
    post = _make_post(session)
    visitor_hash = "v" * 64
    base = datetime(2026, 12, 12, 12, 0, 0, tzinfo=timezone.utc)

    # Cooldown check: comment created 10s ago blocks immediate retry
    recent = PostComment(
        post_id=post.id,
        visitor_hash=visitor_hash,
        author_name="Reader",
        body="First",
        created_at=base - timedelta(seconds=COOLDOWN_SECONDS - 5),
        updated_at=base - timedelta(seconds=COOLDOWN_SECONDS - 5),
    )
    session.add(recent)
    session.commit()

    with pytest.raises(HTTPException) as cooldown_exc:
        check_guest_rate_limit(session, visitor_hash, base)
    assert cooldown_exc.value.status_code == 429

    # Hourly cap check: 10 comments spaced 2 minutes apart in the last hour
    session.delete(recent)
    session.commit()
    for i in range(HOURLY_LIMIT):
        ts = base - timedelta(minutes=2 * (i + 1))
        session.add(
            PostComment(
                post_id=post.id,
                visitor_hash=visitor_hash,
                author_name="Reader",
                body=f"Comment {i}",
                created_at=ts,
                updated_at=ts,
            )
        )
    session.commit()

    with pytest.raises(HTTPException) as hourly_exc:
        check_guest_rate_limit(session, visitor_hash, base)
    assert hourly_exc.value.status_code == 429


def test_list_public_comments_isolates_my_pending_and_paginates(session: Session) -> None:
    post = _make_post(session)
    admin = _make_admin(session)
    alice_hash = "a" * 64
    bob_hash = "b" * 64
    t0 = datetime(2026, 12, 12, 10, 0, 0, tzinfo=timezone.utc)

    # Pending comments for Alice and Bob
    session.add(
        PostComment(
            post_id=post.id,
            visitor_hash=alice_hash,
            author_name="Alice",
            body="Alice pending",
            status="pending",
            created_at=t0 + timedelta(minutes=5),
            updated_at=t0 + timedelta(minutes=5),
        )
    )
    session.add(
        PostComment(
            post_id=post.id,
            visitor_hash=bob_hash,
            author_name="Bob",
            body="Bob pending",
            status="pending",
            created_at=t0 + timedelta(minutes=6),
            updated_at=t0 + timedelta(minutes=6),
        )
    )

    # 3 approved comments (including 1 admin author comment)
    c1 = PostComment(
        post_id=post.id,
        visitor_hash=alice_hash,
        author_name="Alice",
        body="Approved 1",
        status="approved",
        created_at=t0 + timedelta(minutes=1),
        updated_at=t0 + timedelta(minutes=1),
    )
    c2 = PostComment(
        post_id=post.id,
        visitor_hash=bob_hash,
        author_name="Bob",
        body="Approved 2",
        status="approved",
        created_at=t0 + timedelta(minutes=2),
        updated_at=t0 + timedelta(minutes=2),
    )
    session.add_all([c1, c2])
    session.commit()
    create_author_comment(session, post, admin, "Official author note")
    recompute_comment_count(session, post.id)
    session.commit()
    session.refresh(post)

    # Page 1 for Alice (limit=2)
    page1 = list_public_comments(
        session, post, alice_hash, is_admin=False, admin_name=None, limit=2, offset=0
    )
    assert page1.comment_count == 3
    assert [c.body for c in page1.my_pending] == ["Alice pending"]
    assert page1.my_pending[0].is_mine is True
    assert "visitor_hash" not in page1.my_pending[0].model_dump()
    assert len(page1.items) == 2
    assert page1.items[0].body == "Official author note"
    assert page1.items[0].is_author is True
    assert page1.items[0].is_mine is False  # Author comments are never visitor-owned
    assert page1.items[1].body == "Approved 2"
    assert page1.items[1].is_mine is False  # Bob's comment
    assert page1.has_more is True
    assert page1.next_offset == 2

    # Page 2 for Alice (offset=2) omits my_pending
    page2 = list_public_comments(
        session, post, alice_hash, is_admin=False, admin_name=None, limit=2, offset=2
    )
    assert page2.my_pending == []
    assert [c.body for c in page2.items] == ["Approved 1"]
    assert page2.items[0].is_mine is True
    assert page2.has_more is False
    assert page2.next_offset is None


def test_update_own_comment_demotes_approved_and_approve_keeps_edited_at_none(
    session: Session,
) -> None:
    post = _make_post(session)
    alice_hash = "a" * 64
    bob_hash = "b" * 64

    comment = create_guest_comment(session, post, alice_hash, "Alice", "Initial text")
    assert comment.status == "pending"
    assert comment.edited_at is None

    approved = approve_comment(session, comment)
    session.refresh(post)
    assert approved.status == "approved"
    assert approved.edited_at is None
    assert post.comment_count == 1

    # Bob cannot edit Alice's comment
    with pytest.raises(HTTPException) as forbidden_exc:
        update_own_comment(session, post, approved, bob_hash, "Hijack")
    assert forbidden_exc.value.status_code == 403

    # Alice edits her approved comment -> demoted to pending, count drops to 0
    updated, needs_alert = update_own_comment(session, post, approved, alice_hash, "Edited text")
    session.refresh(post)
    assert needs_alert is True
    assert updated.status == "pending"
    assert updated.body == "Edited text"
    assert updated.edited_at is not None
    assert post.comment_count == 0

    # Admin list sees pending item, re-approves, and deletes
    admin_list = list_admin_comments(session, "pending", limit=20, offset=0)
    assert admin_list.pending_count == 1
    assert admin_list.items[0].post_slug == "test-post"

    approve_comment(session, updated)
    session.refresh(post)
    assert post.comment_count == 1

    delete_comment_and_recompute(session, updated)
    session.refresh(post)
    assert post.comment_count == 0


def test_to_comment_read_never_exposes_visitor_hash() -> None:
    now = datetime(2026, 12, 12, 12, 0, 0, tzinfo=timezone.utc)
    comment = PostComment(
        id=7,
        post_id=1,
        visitor_hash="secret-hash",
        author_name="Reader",
        body="Hello",
        is_author=False,
        status="approved",
        created_at=now,
        updated_at=now,
    )
    dto = to_comment_read(comment, "secret-hash")
    assert dto.is_mine is True
    assert "visitor_hash" not in dto.model_dump()


def test_send_moderation_alert_escapes_html_and_swallows_errors(
    session: Session,
    email_sender: InMemoryEmailSender,
) -> None:
    _make_admin(session, email="owner@example.com")
    post = _make_post(session)
    comment = PostComment(
        id=42,
        post_id=post.id,
        visitor_hash="c" * 64,
        author_name='<script>alert("name")</script>',
        body='<img src=x onerror="alert(1)">\nSecond line',
        status="pending",
    )
    req = _make_request()

    asyncio.run(send_moderation_alert(req, session, email_sender, post, comment))
    assert len(email_sender.sent) == 1
    sent: EmailMessage = email_sender.sent[0]
    assert sent.to == "owner@example.com"
    assert "<script>" not in sent.html
    assert "&lt;script&gt;" in sent.html
    assert "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;" in sent.html
    assert "https://example.com/admin" in sent.html

    class BrokenSender:
        async def send(self, message: EmailMessage) -> None:
            raise RuntimeError("SMTP down")

    # Must not raise
    asyncio.run(send_moderation_alert(req, session, BrokenSender(), post, comment))
