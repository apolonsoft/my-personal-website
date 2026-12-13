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

    # Admin soft-delete moves to Trash (not hard-deleted) and is restorable
    trash_res = client.get("/api/comments?status=trash", headers=ADMIN_HEADERS)
    assert trash_res.status_code == 200
    assert trash_res.json()["trash_count"] == 1
    assert [i["id"] for i in trash_res.json()["items"]] == [c2["id"]]
    assert trash_res.json()["items"][0]["deleted_by"] == "admin"

    restore_res = client.post(f"/api/comments/{c2['id']}/restore", headers=ADMIN_HEADERS)
    assert restore_res.status_code == 200
    assert restore_res.json()["deleted_at"] is None
    assert restore_res.json()["status"] == "approved"
    assert restore_res.json()["post_comment_count"] == 1
    assert client.get("/api/posts/mod-post").json()["comment_count"] == 1


def test_visitor_soft_delete_hides_from_public_preserves_rate_limit_and_restores(
    client: TestClient,
    session: Session,
) -> None:
    _seed_admin(session)
    _seed_post(session, slug="visitor-trash-post")
    vid = str(uuid4())

    c = client.post(
        "/api/posts/visitor-trash-post/comments",
        json={"author_name": "Alice", "body": "To trash"},
        headers={"X-Visitor-Id": vid},
    ).json()
    client.post(f"/api/comments/{c['id']}/approve", headers=ADMIN_HEADERS)

    del_res = client.delete(
        f"/api/posts/visitor-trash-post/comments/{c['id']}",
        headers={"X-Visitor-Id": vid},
    )
    assert del_res.status_code == 204

    # Hidden from public list & comment_count is 0
    pub = client.get("/api/posts/visitor-trash-post/comments", headers={"X-Visitor-Id": vid}).json()
    assert pub["comment_count"] == 0
    assert pub["items"] == []
    assert pub["my_pending"] == []

    # Repeat PATCH / DELETE returns 404
    assert (
        client.patch(
            f"/api/posts/visitor-trash-post/comments/{c['id']}",
            json={"body": "Nope"},
            headers={"X-Visitor-Id": vid},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/posts/visitor-trash-post/comments/{c['id']}",
            headers={"X-Visitor-Id": vid},
        ).status_code
        == 404
    )

    # Rate limit still enforces 30s cooldown
    assert (
        client.post(
            "/api/posts/visitor-trash-post/comments",
            json={"author_name": "Alice", "body": "Spam retry"},
            headers={"X-Visitor-Id": vid},
        ).status_code
        == 429
    )

    # Trash shows deleted_by == "visitor" and admin can restore
    trash = client.get("/api/comments?status=trash", headers=ADMIN_HEADERS).json()
    assert trash["items"][0]["deleted_by"] == "visitor"
    restored = client.post(f"/api/comments/{c['id']}/restore", headers=ADMIN_HEADERS)
    assert restored.status_code == 200
    assert restored.json()["status"] == "approved"
    assert restored.json()["post_comment_count"] == 1


def test_admin_archive_restore_permanent_delete_and_empty_trash(
    client: TestClient,
    session: Session,
) -> None:
    _seed_admin(session)
    _seed_post(session, slug="archive-trash-post")
    vid1, vid2 = str(uuid4()), str(uuid4())

    c_pend = client.post(
        "/api/posts/archive-trash-post/comments",
        json={"author_name": "P", "body": "Pending"},
        headers={"X-Visitor-Id": vid1},
    ).json()
    c_app = client.post(
        "/api/posts/archive-trash-post/comments",
        json={"author_name": "A", "body": "Approved"},
        headers={"X-Visitor-Id": vid2},
    ).json()
    client.post(f"/api/comments/{c_app['id']}/approve", headers=ADMIN_HEADERS)

    # Archive approved -> count drops to 0
    arch_res = client.post(f"/api/comments/{c_app['id']}/archive", headers=ADMIN_HEADERS)
    assert arch_res.status_code == 200
    assert arch_res.json()["archived_at"] is not None
    assert arch_res.json()["post_comment_count"] == 0

    # Archive pending -> approving archived comment returns 409
    client.post(f"/api/comments/{c_pend['id']}/archive", headers=ADMIN_HEADERS)
    assert client.post(f"/api/comments/{c_pend['id']}/approve", headers=ADMIN_HEADERS).status_code == 409

    # Restore pending -> stays pending; restore approved -> stays approved
    assert client.post(f"/api/comments/{c_pend['id']}/restore", headers=ADMIN_HEADERS).json()["status"] == "pending"
    restored_app = client.post(f"/api/comments/{c_app['id']}/restore", headers=ADMIN_HEADERS).json()
    assert restored_app["status"] == "approved"
    assert restored_app["post_comment_count"] == 1

    # Permanent delete on active comment -> 400
    assert client.delete(f"/api/comments/{c_pend['id']}/permanent", headers=ADMIN_HEADERS).status_code == 400

    # Soft delete both -> permanent delete one -> empty trash for the other
    client.delete(f"/api/comments/{c_pend['id']}", headers=ADMIN_HEADERS)
    client.delete(f"/api/comments/{c_app['id']}", headers=ADMIN_HEADERS)
    assert client.delete(f"/api/comments/{c_pend['id']}/permanent", headers=ADMIN_HEADERS).status_code == 204
    assert session.get(PostComment, c_pend["id"]) is None

    purge_res = client.delete("/api/comments/trash", headers=ADMIN_HEADERS)
    assert purge_res.status_code == 200
    assert purge_res.headers["cache-control"] == "private, no-store"
    assert purge_res.json() == {"deleted_count": 1}
    assert session.get(PostComment, c_app["id"]) is None


def test_admin_bulk_comments_endpoint(client: TestClient, session: Session) -> None:
    _seed_admin(session)
    _seed_post(session, slug="bulk-post")
    vid1, vid2 = str(uuid4()), str(uuid4())

    c1 = client.post(
        "/api/posts/bulk-post/comments",
        json={"author_name": "One", "body": "First"},
        headers={"X-Visitor-Id": vid1},
    ).json()
    c2 = client.post(
        "/api/posts/bulk-post/comments",
        json={"author_name": "Two", "body": "Second"},
        headers={"X-Visitor-Id": vid2},
    ).json()

    assert client.post("/api/comments/bulk", json={"ids": [c1["id"]], "action": "approve"}).status_code == 401
    assert (
        client.post(
            "/api/comments/bulk", json={"ids": [], "action": "approve"}, headers=ADMIN_HEADERS
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/comments/bulk", json={"ids": [c1["id"]], "action": "invalid"}, headers=ADMIN_HEADERS
        ).status_code
        == 422
    )

    ids = [c1["id"], c2["id"]]
    for action, expected_count in [
        ("approve", 2),
        ("archive", 0),
        ("restore", 2),
        ("trash", 0),
    ]:
        res = client.post("/api/comments/bulk", json={"ids": ids, "action": action}, headers=ADMIN_HEADERS)
        assert res.status_code == 200
        assert res.headers["cache-control"] == "private, no-store"
        body = res.json()
        assert body["updated_count"] == 2
        assert body["affected_posts"][0]["post_slug"] == "bulk-post"
        assert body["affected_posts"][0]["comment_count"] == expected_count

    perm_res = client.post(
        "/api/comments/bulk",
        json={"ids": ids, "action": "permanent_delete"},
        headers=ADMIN_HEADERS,
    )
    assert perm_res.status_code == 200
    assert perm_res.json()["updated_count"] == 2
    assert session.get(PostComment, c1["id"]) is None
    assert session.get(PostComment, c2["id"]) is None


def test_automatic_archive_and_trash_purge_sweeps_on_list_reads(
    client: TestClient,
    session: Session,
    monkeypatch,
) -> None:
    _seed_admin(session)
    post = _seed_post(session, slug="sweep-post")
    now = datetime.now(timezone.utc)

    old_comment = PostComment(
        post_id=post.id,
        visitor_hash="1" * 64,
        author_name="Old",
        body="Stale comment",
        status="approved",
        created_at=now - timedelta(days=95),
        updated_at=now - timedelta(days=95),
    )
    expired_trash = PostComment(
        post_id=post.id,
        visitor_hash="2" * 64,
        author_name="Expired",
        body="Expired trash",
        status="pending",
        deleted_at=now - timedelta(days=35),
        deleted_by="admin",
    )
    session.add_all([old_comment, expired_trash])
    post.comment_count = 1
    session.add(post)
    session.commit()
    session.refresh(old_comment)
    session.refresh(expired_trash)

    monkeypatch.setenv("COMMENT_ARCHIVE_AFTER_DAYS", "90")
    monkeypatch.setenv("COMMENT_TRASH_RETENTION_DAYS", "30")

    # Public GET triggers auto-archive sweep and refreshes post.comment_count
    pub_res = client.get("/api/posts/sweep-post/comments")
    assert pub_res.status_code == 200
    assert pub_res.json()["comment_count"] == 0
    assert pub_res.json()["items"] == []

    # Admin GET triggers trash purge sweep
    admin_res = client.get("/api/comments?status=trash", headers=ADMIN_HEADERS)
    assert admin_res.status_code == 200
    assert admin_res.json()["trash_count"] == 0
    assert admin_res.json()["archived_count"] == 1
    expired_id = expired_trash.id
    session.expire_all()
    assert session.get(PostComment, expired_id) is None
