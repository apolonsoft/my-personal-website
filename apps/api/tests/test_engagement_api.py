"""Integration tests for the public blog post engagement endpoints."""

from uuid import uuid4

from fastapi.testclient import TestClient

AUTH_HEADERS = {"Authorization": "Bearer test-admin-token"}
BROWSER_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"


def _create_post(client: TestClient, slug: str = "engaged-post", published: bool = True) -> None:
    res = client.post(
        "/api/posts",
        json={
            "slug": slug,
            "title": "Engaged Post",
            "description": "Summary",
            "content": "# Content",
            "category": "Engineering",
            "hero_image_url": "/images/hero.webp",
            "image_alt": "Hero",
            "published": published,
        },
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 201


def test_engagement_returns_404_for_missing_or_draft_posts(client: TestClient) -> None:
    """Unknown slugs and unpublished drafts return 404 on view and vote."""
    _create_post(client, slug="draft-post", published=False)
    vid = str(uuid4())

    for slug in ("missing-post", "draft-post"):
        view_res = client.post(
            f"/api/posts/{slug}/engagement/view",
            headers={"X-Visitor-Id": vid, "User-Agent": BROWSER_UA},
        )
        assert view_res.status_code == 404

        vote_res = client.put(
            f"/api/posts/{slug}/engagement/vote",
            json={"vote": "like"},
            headers={"X-Visitor-Id": vid},
        )
        assert vote_res.status_code == 404


def test_engagement_requires_valid_visitor_id(client: TestClient) -> None:
    """Missing or malformed X-Visitor-Id returns 400."""
    _create_post(client)

    for headers in ({}, {"X-Visitor-Id": "not-a-uuid"}):
        assert (
            client.post("/api/posts/engaged-post/engagement/view", headers=headers).status_code
            == 400
        )
        assert (
            client.put(
                "/api/posts/engaged-post/engagement/vote",
                json={"vote": "like"},
                headers=headers,
            ).status_code
            == 400
        )


def test_view_counting_excludes_bots_and_admins_and_sets_no_store(client: TestClient) -> None:
    """Browser views count once per day; bot UAs and admin sessions do not increment."""
    _create_post(client)
    vid = str(uuid4())
    bot_vid = str(uuid4())
    admin_vid = str(uuid4())

    bot_res = client.post(
        "/api/posts/engaged-post/engagement/view",
        headers={"X-Visitor-Id": bot_vid, "User-Agent": "Googlebot/2.1"},
    )
    assert bot_res.status_code == 200
    assert bot_res.json()["view_count"] == 0
    assert bot_res.headers["cache-control"] == "private, no-store"

    admin_res = client.post(
        "/api/posts/engaged-post/engagement/view",
        headers={"X-Visitor-Id": admin_vid, "User-Agent": BROWSER_UA, **AUTH_HEADERS},
    )
    assert admin_res.status_code == 200
    assert admin_res.json()["view_count"] == 0

    first = client.post(
        "/api/posts/engaged-post/engagement/view",
        headers={"X-Visitor-Id": vid, "User-Agent": BROWSER_UA},
    )
    assert first.status_code == 200
    assert first.headers["cache-control"] == "private, no-store"
    assert first.json() == {
        "view_count": 1,
        "like_count": 0,
        "dislike_count": 0,
        "my_vote": None,
    }

    repeat = client.post(
        "/api/posts/engaged-post/engagement/view",
        headers={"X-Visitor-Id": vid, "User-Agent": BROWSER_UA},
    )
    assert repeat.status_code == 200
    assert repeat.json()["view_count"] == 1


def test_vote_lifecycle_and_post_read_sync(client: TestClient) -> None:
    """Like/dislike/clear transitions update counts and reflect on GET /api/posts/{slug}."""
    _create_post(client)
    vid = str(uuid4())
    headers = {"X-Visitor-Id": vid}

    like_res = client.put(
        "/api/posts/engaged-post/engagement/vote",
        json={"vote": "like"},
        headers=headers,
    )
    assert like_res.status_code == 200
    assert like_res.headers["cache-control"] == "private, no-store"
    assert like_res.json() == {
        "view_count": 0,
        "like_count": 1,
        "dislike_count": 0,
        "my_vote": "like",
    }

    dislike_res = client.put(
        "/api/posts/engaged-post/engagement/vote",
        json={"vote": "dislike"},
        headers=headers,
    )
    assert dislike_res.status_code == 200
    assert dislike_res.json() == {
        "view_count": 0,
        "like_count": 0,
        "dislike_count": 1,
        "my_vote": "dislike",
    }

    post_res = client.get("/api/posts/engaged-post")
    assert post_res.status_code == 200
    assert post_res.json()["like_count"] == 0
    assert post_res.json()["dislike_count"] == 1

    clear_res = client.put(
        "/api/posts/engaged-post/engagement/vote",
        json={"vote": None},
        headers=headers,
    )
    assert clear_res.status_code == 200
    assert clear_res.json() == {
        "view_count": 0,
        "like_count": 0,
        "dislike_count": 0,
        "my_vote": None,
    }

    invalid_res = client.put(
        "/api/posts/engaged-post/engagement/vote",
        json={"vote": "love"},
        headers=headers,
    )
    assert invalid_res.status_code == 422
