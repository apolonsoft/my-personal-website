"""Integration tests for the public and admin comments API endpoints."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlmodel import Session

from email_service import InMemoryEmailSender
from models import Post, PostComment, User

ADMIN_HEADERS = {"Authorization": "Bearer test-admin-token"}


def _seed_post(
    session: Session,
    *,
    slug: str = "hello-world",
    published: bool = True,
    comments_enabled: bool = True,
) -> Post:
    post = Post(
        slug=slug,
        title="Hello <World>",
        description="Summary",
        content="Article body",
        category="Engineering",
        hero_image_url="/images/hero.webp",
        published=published,
        comments_enabled=comments_enabled,
        pub_date=datetime(2026, 12, 1, tzinfo=timezone.utc),
    )
    session.add(post)
    session.commit()
    session.refresh(post)
    return post


def _seed_admin(session: Session) -> User:
    user = User(
        email="owner@example.com",
        password_hash="hashed",
        full_name="Ahmad Owner",
        is_active=True,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def test_comments_endpoints_validate_post_visitor_honeypot_and_admin_header(
    client: TestClient,
    session: Session,
) -> None:
    _seed_post(session, slug="live-post", published=True)
    _seed_post(session, slug="draft-post", published=False)
    vid = str(uuid4())

    # Unknown and draft posts -> 404
    assert client.get("/api/posts/missing/comments").status_code == 404
    assert client.get("/api/posts/draft-post/comments").status_code == 404

    # Invalid X-Visitor-Id on GET -> 400
    bad_get = client.get("/api/posts/live-post/comments", headers={"X-Visitor-Id": "not-a-uuid"})
    assert bad_get.status_code == 400

    # Missing/bad X-Visitor-Id on guest POST -> 400
    assert (
        client.post(
            "/api/posts/live-post/comments",
            json={"author_name": "Alice", "body": "Hi"},
        ).status_code
        == 400
    )

    # Non-empty honeypot -> 400
    honeypot_res = client.post(
        "/api/posts/live-post/comments",
        json={"author_name": "Bot", "body": "Buy now", "website": "https://spam.test"},
        headers={"X-Visitor-Id": vid},
    )
    assert honeypot_res.status_code == 400

    # X-Comment-As: admin without valid token -> 401
    bad_admin = client.post(
        "/api/posts/live-post/comments",
        json={"body": "Fake admin"},
        headers={"X-Comment-As": "admin", "Authorization": "Bearer wrong-token"},
    )
    assert bad_admin.status_code == 401


def test_guest_comment_lifecycle_moderation_and_email_alert(
    client: TestClient,
    session: Session,
    email_sender: InMemoryEmailSender,
) -> None:
    _seed_admin(session)
    _seed_post(session, slug="lifecycle-post")
    alice_vid = str(uuid4())
    bob_vid = str(uuid4())

    # Guest submits comment -> pending + email alert + private, no-store
    create_res = client.post(
        "/api/posts/lifecycle-post/comments",
        json={"author_name": "Alice <script>", "body": "Nice post!\n\nLine 2"},
        headers={"X-Visitor-Id": alice_vid},
    )
    assert create_res.status_code == 201
    assert create_res.headers["cache-control"] == "private, no-store"
    created = create_res.json()
    assert created["status"] == "pending"
    assert created["is_mine"] is True
    assert created["is_author"] is False
    assert "visitor_hash" not in created

    assert len(email_sender.sent) == 1
    assert email_sender.sent[0].to == "owner@example.com"
    assert "<script>" not in email_sender.sent[0].html

    # Alice sees her pending comment; Bob does not; comment_count is still 0
    alice_list = client.get(
        "/api/posts/lifecycle-post/comments",
        headers={"X-Visitor-Id": alice_vid},
    )
    assert alice_list.status_code == 200
    assert alice_list.headers["cache-control"] == "private, no-store"
    assert alice_list.json()["comment_count"] == 0
    assert [c["id"] for c in alice_list.json()["my_pending"]] == [created["id"]]
    assert alice_list.json()["items"] == []

    bob_list = client.get(
        "/api/posts/lifecycle-post/comments",
        headers={"X-Visitor-Id": bob_vid},
    )
    assert bob_list.status_code == 200
    assert bob_list.json()["my_pending"] == []
    assert bob_list.json()["items"] == []

    # Admin approves comment -> comment_count increments to 1
    approve_res = client.post(
        f"/api/comments/{created['id']}/approve",
        headers=ADMIN_HEADERS,
    )
    assert approve_res.status_code == 200
    assert approve_res.headers["cache-control"] == "private, no-store"
    assert approve_res.json()["status"] == "approved"
    assert approve_res.json()["edited_at"] is None

    # Bob now sees the approved comment
    bob_after = client.get(
        "/api/posts/lifecycle-post/comments",
        headers={"X-Visitor-Id": bob_vid},
    )
    assert bob_after.json()["comment_count"] == 1
    assert [c["id"] for c in bob_after.json()["items"]] == [created["id"]]
    assert bob_after.json()["items"][0]["is_mine"] is False


def test_guest_rate_limit_cooldown_and_hourly_cap(
    client: TestClient,
    session: Session,
) -> None:
    post = _seed_post(session, slug="rate-limit-post")
    vid = str(uuid4())

    first = client.post(
        "/api/posts/rate-limit-post/comments",
        json={"author_name": "Alice", "body": "First"},
        headers={"X-Visitor-Id": vid},
    )
    assert first.status_code == 201

    # Immediate second post hits 30s cooldown -> 429
    second = client.post(
        "/api/posts/rate-limit-post/comments",
        json={"author_name": "Alice", "body": "Too fast"},
        headers={"X-Visitor-Id": vid},
    )
    assert second.status_code == 429

    # Backdate existing comment and seed 9 more within the last hour -> 10 total -> 429
    row = session.get(PostComment, first.json()["id"])
    assert row is not None
    vhash = row.visitor_hash
    now = datetime.now(timezone.utc)
    row.created_at = now - timedelta(minutes=50)
    session.add(row)
    for i in range(9):
        ts = now - timedelta(minutes=45 - i * 4)
        session.add(
            PostComment(
                post_id=post.id,
                visitor_hash=vhash,
                author_name="Alice",
                body=f"Seeded {i}",
                created_at=ts,
                updated_at=ts,
            )
        )
    session.commit()

    eleventh = client.post(
        "/api/posts/rate-limit-post/comments",
        json={"author_name": "Alice", "body": "Over hourly cap"},
        headers={"X-Visitor-Id": vid},
    )
    assert eleventh.status_code == 429


def test_visitor_patch_demotes_approved_and_closed_post_allows_delete_and_admin_post(
    client: TestClient,
    session: Session,
    email_sender: InMemoryEmailSender,
) -> None:
    _seed_admin(session)
    _seed_post(session, slug="edit-delete-post")
    alice_vid = str(uuid4())
    bob_vid = str(uuid4())

    # Alice posts & admin approves
    c_res = client.post(
        "/api/posts/edit-delete-post/comments",
        json={"author_name": "Alice", "body": "Original"},
        headers={"X-Visitor-Id": alice_vid},
    )
    cid = c_res.json()["id"]
    client.post(f"/api/comments/{cid}/approve", headers=ADMIN_HEADERS)

    # Bob cannot PATCH or DELETE Alice's comment
    assert (
        client.patch(
            f"/api/posts/edit-delete-post/comments/{cid}",
            json={"body": "Hacked"},
            headers={"X-Visitor-Id": bob_vid},
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/posts/edit-delete-post/comments/{cid}",
            headers={"X-Visitor-Id": bob_vid},
        ).status_code
        == 403
    )

    # Alice edits approved comment -> demoted to pending + alert email sent
    email_sender.sent.clear()
    patch_res = client.patch(
        f"/api/posts/edit-delete-post/comments/{cid}",
        json={"body": "Edited body"},
        headers={"X-Visitor-Id": alice_vid},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "pending"
    assert patch_res.json()["edited_at"] is not None
    assert len(email_sender.sent) == 1

    # Admin posts an official author comment (auto-approved, no email alert)
    email_sender.sent.clear()
    author_res = client.post(
        "/api/posts/edit-delete-post/comments",
        json={"body": "Author reply"},
        headers={"X-Comment-As": "admin", **ADMIN_HEADERS},
    )
    assert author_res.status_code == 201
    author_comment = author_res.json()
    assert author_comment["is_author"] is True
    assert author_comment["author_name"] == "Ahmad Owner"
    assert author_comment["status"] == "approved"
    assert email_sender.sent == []

    # Close comments on post
    assert (
        client.patch(
            "/api/posts/edit-delete-post",
            json={"comments_enabled": False},
            headers=ADMIN_HEADERS,
        ).status_code
        == 200
    )

    # Closed post blocks guest POST & PATCH (403)
    assert (
        client.post(
            "/api/posts/edit-delete-post/comments",
            json={"author_name": "Bob", "body": "Blocked"},
            headers={"X-Visitor-Id": bob_vid},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/posts/edit-delete-post/comments/{cid}",
            json={"body": "Blocked edit"},
            headers={"X-Visitor-Id": alice_vid},
        ).status_code
        == 403
    )

    # Closed post still allows GET, admin POST, and visitor own DELETE
    assert client.get("/api/posts/edit-delete-post/comments").status_code == 200
    assert (
        client.post(
            "/api/posts/edit-delete-post/comments",
            json={"body": "Admin still allowed"},
            headers={"X-Comment-As": "admin", **ADMIN_HEADERS},
        ).status_code
        == 201
    )
    # Visitor cannot delete author comment (403)
    assert (
        client.delete(
            f"/api/posts/edit-delete-post/comments/{author_comment['id']}",
            headers={"X-Visitor-Id": alice_vid},
        ).status_code
        == 403
    )
    # Visitor CAN delete their own comment even when closed (204)
    del_res = client.delete(
        f"/api/posts/edit-delete-post/comments/{cid}",
        headers={"X-Visitor-Id": alice_vid},
    )
    assert del_res.status_code == 204
    assert del_res.headers["cache-control"] == "private, no-store"


def test_admin_moderation_queue_filters_and_delete(
    client: TestClient,
    session: Session,
) -> None:
    _seed_admin(session)
    _seed_post(session, slug="mod-post")
    vid1 = str(uuid4())
    vid2 = str(uuid4())

    c1 = client.post(
        "/api/posts/mod-post/comments",
        json={"author_name": "One", "body": "Pending one"},
        headers={"X-Visitor-Id": vid1},
    ).json()
    c2 = client.post(
        "/api/posts/mod-post/comments",
        json={"author_name": "Two", "body": "Approved two"},
        headers={"X-Visitor-Id": vid2},
    ).json()
    client.post(f"/api/comments/{c2['id']}/approve", headers=ADMIN_HEADERS)

    # Unauthenticated admin queue -> 401
    assert client.get("/api/comments").status_code == 401

    pending_res = client.get("/api/comments?status=pending", headers=ADMIN_HEADERS)
    assert pending_res.status_code == 200
    assert pending_res.headers["cache-control"] == "private, no-store"
    assert pending_res.json()["pending_count"] == 1
    assert [i["id"] for i in pending_res.json()["items"]] == [c1["id"]]

    approved_res = client.get("/api/comments?status=approved", headers=ADMIN_HEADERS)
    assert [i["id"] for i in approved_res.json()["items"]] == [c2["id"]]

    all_res = client.get("/api/comments?status=all", headers=ADMIN_HEADERS)
    assert len(all_res.json()["items"]) == 2

    del_res = client.delete(f"/api/comments/{c2['id']}", headers=ADMIN_HEADERS)
    assert del_res.status_code == 204
    assert del_res.headers["cache-control"] == "private, no-store"
    assert client.get("/api/posts/mod-post").json()["comment_count"] == 0
