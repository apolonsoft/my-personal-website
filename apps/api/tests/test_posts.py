"""Integration tests for the Blog Posts CRUD endpoints."""

from datetime import datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlmodel import Session, select

from models import PostComment, PostView, PostVote

AUTH_HEADERS = {"Authorization": "Bearer test-admin-token"}


def _sample_post_payload(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "slug": "first-post",
        "title": "First Post",
        "description": "A short summary of the first post.",
        "content": "# Hello\n\nThis is markdown content.",
        "category": "Engineering",
        "hero_image_url": "/images/structure.webp",
        "image_alt": "Minimal architectural structure",
        "published": True,
        "pub_date": "2026-10-01T12:00:00Z",
    }
    base.update(overrides)
    return base


def test_create_post_requires_auth(client: TestClient) -> None:
    """Unauthenticated POST /api/posts returns 401."""
    res = client.post("/api/posts", json=_sample_post_payload())
    assert res.status_code == 401


def test_create_get_update_delete_post_lifecycle(client: TestClient) -> None:
    """Full CRUD lifecycle works for an authenticated admin."""
    # Create
    create_res = client.post("/api/posts", json=_sample_post_payload(), headers=AUTH_HEADERS)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["slug"] == "first-post"
    assert created["title"] == "First Post"
    assert created["updated_date"] is None

    # Duplicate slug -> 409
    dup_res = client.post("/api/posts", json=_sample_post_payload(), headers=AUTH_HEADERS)
    assert dup_res.status_code == 409

    # Get by slug
    get_res = client.get("/api/posts/first-post")
    assert get_res.status_code == 200
    assert get_res.json()["id"] == created["id"]

    # Partial update
    patch_res = client.patch(
        "/api/posts/first-post",
        json={"title": "Updated First Post"},
        headers=AUTH_HEADERS,
    )
    assert patch_res.status_code == 200
    patched = patch_res.json()
    assert patched["title"] == "Updated First Post"
    assert patched["updated_date"] is not None

    # Delete
    del_res = client.delete("/api/posts/first-post", headers=AUTH_HEADERS)
    assert del_res.status_code == 204

    # Confirm deleted -> 404
    missing_res = client.get("/api/posts/first-post")
    assert missing_res.status_code == 404


def test_list_posts_ordering_filtering_and_draft_visibility(client: TestClient) -> None:
    """Listing sorts newest-first, filters by category, and hides drafts publicly."""
    client.post(
        "/api/posts",
        json=_sample_post_payload(
            slug="older-design",
            title="Older Design",
            category="Design",
            pub_date="2026-09-01T12:00:00Z",
        ),
        headers=AUTH_HEADERS,
    )
    client.post(
        "/api/posts",
        json=_sample_post_payload(
            slug="newer-eng",
            title="Newer Engineering",
            category="Engineering",
            pub_date="2026-10-15T12:00:00Z",
        ),
        headers=AUTH_HEADERS,
    )
    client.post(
        "/api/posts",
        json=_sample_post_payload(
            slug="secret-draft",
            title="Secret Draft",
            category="Design",
            published=False,
            pub_date="2026-11-01T12:00:00Z",
        ),
        headers=AUTH_HEADERS,
    )

    # Public list excludes drafts and sorts newest-first
    public_res = client.get("/api/posts")
    assert public_res.status_code == 200
    public_slugs = [p["slug"] for p in public_res.json()]
    assert public_slugs == ["newer-eng", "older-design"]

    # Category filter
    design_res = client.get("/api/posts", params={"category": "Design"})
    assert design_res.status_code == 200
    assert [p["slug"] for p in design_res.json()] == ["older-design"]

    # Draft hidden from public GET /api/posts/{slug}
    assert client.get("/api/posts/secret-draft").status_code == 404
    # Draft visible to admin
    assert client.get("/api/posts/secret-draft", headers=AUTH_HEADERS).status_code == 200

    # include_drafts=true requires auth
    assert client.get("/api/posts", params={"include_drafts": "true"}).status_code == 401
    admin_res = client.get(
        "/api/posts",
        params={"include_drafts": "true"},
        headers=AUTH_HEADERS,
    )
    assert admin_res.status_code == 200
    assert [p["slug"] for p in admin_res.json()] == [
        "secret-draft",
        "newer-eng",
        "older-design",
    ]


def test_list_posts_include_content_false_and_cache_headers(client: TestClient) -> None:
    """include_content=false omits Markdown content and public vs draft endpoints set Cache-Control."""
    client.post(
        "/api/posts",
        json=_sample_post_payload(slug="published-post", title="Published Post", published=True),
        headers=AUTH_HEADERS,
    )
    client.post(
        "/api/posts",
        json=_sample_post_payload(slug="draft-post", title="Draft Post", published=False),
        headers=AUTH_HEADERS,
    )

    # Default list includes content and sets public SWR cache header
    full_res = client.get("/api/posts")
    assert full_res.status_code == 200
    assert full_res.headers["cache-control"] == "public, max-age=0, s-maxage=300, stale-while-revalidate=3600"
    assert full_res.json()[0]["content"] == "# Hello\n\nThis is markdown content."

    # include_content=false omits content while preserving metadata
    summary_res = client.get("/api/posts", params={"include_content": "false", "limit": 1})
    assert summary_res.status_code == 200
    assert summary_res.headers["cache-control"] == "public, max-age=0, s-maxage=300, stale-while-revalidate=3600"
    items = summary_res.json()
    assert len(items) == 1
    assert items[0]["slug"] == "published-post"
    assert items[0]["title"] == "Published Post"
    assert items[0]["content"] == ""

    # Admin draft listing uses private no-store
    admin_list = client.get("/api/posts", params={"include_drafts": "true"}, headers=AUTH_HEADERS)
    assert admin_list.status_code == 200
    assert admin_list.headers["cache-control"] == "private, no-store"

    # Single post public vs draft cache headers
    pub_detail = client.get("/api/posts/published-post")
    assert pub_detail.status_code == 200
    assert pub_detail.headers["cache-control"] == "public, max-age=0, s-maxage=300, stale-while-revalidate=3600"

    draft_detail = client.get("/api/posts/draft-post", headers=AUTH_HEADERS)
    assert draft_detail.status_code == 200
    assert draft_detail.headers["cache-control"] == "private, no-store"


def test_post_engagement_counters_default_to_zero(client: TestClient) -> None:
    """Newly created posts expose zero engagement counters on detail and summary list."""
    create_res = client.post(
        "/api/posts",
        json=_sample_post_payload(slug="counter-post", title="Counter Post"),
        headers=AUTH_HEADERS,
    )
    assert create_res.status_code == 201

    detail = client.get("/api/posts/counter-post")
    assert detail.status_code == 200
    detail_body = detail.json()
    assert detail_body["view_count"] == 0
    assert detail_body["like_count"] == 0
    assert detail_body["dislike_count"] == 0

    summary = client.get("/api/posts", params={"include_content": "false"})
    assert summary.status_code == 200
    item = summary.json()[0]
    assert item["view_count"] == 0
    assert item["like_count"] == 0
    assert item["dislike_count"] == 0


def test_delete_post_removes_engagement_rows_with_fk_enabled(
    client: TestClient,
    session: Session,
) -> None:
    """Deleting a post removes its post_views and post_votes even under FK enforcement."""
    session.execute(text("PRAGMA foreign_keys=ON"))

    create_res = client.post(
        "/api/posts",
        json=_sample_post_payload(slug="delete-me", title="Delete Me"),
        headers=AUTH_HEADERS,
    )
    assert create_res.status_code == 201
    post_id = create_res.json()["id"]

    vid = str(uuid4())
    ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
    assert (
        client.post(
            "/api/posts/delete-me/engagement/view",
            headers={"X-Visitor-Id": vid, "User-Agent": ua},
        ).status_code
        == 200
    )
    assert (
        client.put(
            "/api/posts/delete-me/engagement/vote",
            json={"vote": "like"},
            headers={"X-Visitor-Id": vid},
        ).status_code
        == 200
    )

    delete_res = client.delete("/api/posts/delete-me", headers=AUTH_HEADERS)
    assert delete_res.status_code == 204
    assert session.exec(select(PostView).where(PostView.post_id == post_id)).all() == []
    assert session.exec(select(PostVote).where(PostVote.post_id == post_id)).all() == []


def test_post_default_comment_fields_on_detail_and_list(client: TestClient) -> None:
    """New posts expose comment_count=0 and comments_enabled=True on detail and list routes."""
    create_res = client.post(
        "/api/posts",
        json=_sample_post_payload(slug="comment-defaults"),
        headers=AUTH_HEADERS,
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["comment_count"] == 0
    assert created["comments_enabled"] is True

    detail_res = client.get("/api/posts/comment-defaults")
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["comment_count"] == 0
    assert detail["comments_enabled"] is True

    list_res = client.get("/api/posts", params={"include_content": "false"})
    assert list_res.status_code == 200
    items = list_res.json()
    assert len(items) == 1
    assert items[0]["slug"] == "comment-defaults"
    assert items[0]["comment_count"] == 0
    assert items[0]["comments_enabled"] is True


def test_create_and_patch_post_comments_enabled(client: TestClient) -> None:
    """Creating with comments_enabled=False persists and PATCH can toggle it."""
    create_res = client.post(
        "/api/posts",
        json=_sample_post_payload(slug="closed-comments", comments_enabled=False),
        headers=AUTH_HEADERS,
    )
    assert create_res.status_code == 201
    assert create_res.json()["comments_enabled"] is False

    patch_res = client.patch(
        "/api/posts/closed-comments",
        json={"comments_enabled": True},
        headers=AUTH_HEADERS,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["comments_enabled"] is True


def test_delete_post_cascades_post_comments(client: TestClient, session: Session) -> None:
    """Deleting a post removes associated PostComment rows in the same transaction."""
    create_res = client.post(
        "/api/posts",
        json=_sample_post_payload(slug="delete-with-comments"),
        headers=AUTH_HEADERS,
    )
    assert create_res.status_code == 201
    post_id = create_res.json()["id"]

    comment = PostComment(
        post_id=post_id,
        visitor_hash="a" * 64,
        author_name="Reader",
        body="Hello!",
        status="approved",
    )
    archived_comment = PostComment(
        post_id=post_id,
        visitor_hash="b" * 64,
        author_name="Archived Reader",
        body="Archived!",
        status="approved",
        archived_at=datetime(2026, 12, 1, tzinfo=timezone.utc),
    )
    trashed_comment = PostComment(
        post_id=post_id,
        visitor_hash="c" * 64,
        author_name="Trashed Reader",
        body="Trashed!",
        status="pending",
        deleted_at=datetime(2026, 12, 2, tzinfo=timezone.utc),
        deleted_by="admin",
    )
    session.add_all([comment, archived_comment, trashed_comment])
    session.commit()

    delete_res = client.delete("/api/posts/delete-with-comments", headers=AUTH_HEADERS)
    assert delete_res.status_code == 204
    assert session.exec(select(PostComment).where(PostComment.post_id == post_id)).all() == []
