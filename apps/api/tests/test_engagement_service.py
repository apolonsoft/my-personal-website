"""Unit tests for the engagement service module."""

from datetime import date, datetime, timezone

from sqlmodel import Session

from engagement import (
    hash_visitor_id,
    is_bot_user_agent,
    read_engagement,
    record_view,
    set_vote,
)
from models import Post


def _create_published_post(session: Session, slug: str = "test-post") -> Post:
    post = Post(
        slug=slug,
        title="Test Post",
        description="Test description",
        content="# Hello",
        category="Engineering",
        hero_image_url="https://example.com/hero.png",
        image_alt="Hero",
        published=True,
        pub_date=datetime(2026, 12, 1, tzinfo=timezone.utc),
    )
    session.add(post)
    session.commit()
    session.refresh(post)
    return post


def test_hash_visitor_id_is_deterministic_and_secret_keyed() -> None:
    """Visitor hashes are 64-char hex HMACs sensitive to both secret and visitor ID."""
    vid = "11111111-1111-1111-1111-111111111111"
    h1 = hash_visitor_id("secret-a", vid)
    h2 = hash_visitor_id("secret-a", vid)
    h_diff_secret = hash_visitor_id("secret-b", vid)
    h_diff_vid = hash_visitor_id("secret-a", "22222222-2222-2222-2222-222222222222")

    assert len(h1) == 64
    assert int(h1, 16) >= 0
    assert h1 == h2
    assert h1 != h_diff_secret
    assert h1 != h_diff_vid


def test_is_bot_user_agent() -> None:
    """Empty/bot user agents are detected; regular browser user agents are not."""
    assert is_bot_user_agent(None) is True
    assert is_bot_user_agent("") is True
    assert is_bot_user_agent("   ") is True
    assert is_bot_user_agent("Googlebot/2.1 (+http://www.google.com/bot.html)") is True
    assert is_bot_user_agent("facebookexternalhit/1.1") is True
    assert is_bot_user_agent(
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
    ) is False


def test_record_view_dedupes_per_visitor_per_utc_day(session: Session) -> None:
    """Same visitor on the same day counts once; next day or another visitor increments."""
    post = _create_published_post(session)
    assert post.id is not None

    v1 = hash_visitor_id("s", "11111111-1111-1111-1111-111111111111")
    v2 = hash_visitor_id("s", "22222222-2222-2222-2222-222222222222")
    day1 = date(2026, 12, 7)
    day2 = date(2026, 12, 8)

    record_view(session, post.id, v1, day1)
    record_view(session, post.id, v1, day1)
    assert read_engagement(session, post.id, v1).view_count == 1

    record_view(session, post.id, v1, day2)
    assert read_engagement(session, post.id, v1).view_count == 2

    record_view(session, post.id, v2, day1)
    assert read_engagement(session, post.id, v2).view_count == 3


def test_set_vote_transitions_and_non_negative_counts(session: Session) -> None:
    """Like, dislike, clearing, and multi-visitor votes keep counts exact and non-negative."""
    post = _create_published_post(session)
    assert post.id is not None

    v1 = hash_visitor_id("s", "11111111-1111-1111-1111-111111111111")
    v2 = hash_visitor_id("s", "22222222-2222-2222-2222-222222222222")

    set_vote(session, post.id, v1, "like")
    eng = read_engagement(session, post.id, v1)
    assert (eng.like_count, eng.dislike_count, eng.my_vote) == (1, 0, "like")

    set_vote(session, post.id, v1, "dislike")
    eng = read_engagement(session, post.id, v1)
    assert (eng.like_count, eng.dislike_count, eng.my_vote) == (0, 1, "dislike")

    set_vote(session, post.id, v1, None)
    eng = read_engagement(session, post.id, v1)
    assert (eng.like_count, eng.dislike_count, eng.my_vote) == (0, 0, None)

    set_vote(session, post.id, v1, None)
    eng = read_engagement(session, post.id, v1)
    assert (eng.like_count, eng.dislike_count, eng.my_vote) == (0, 0, None)

    set_vote(session, post.id, v1, "like")
    set_vote(session, post.id, v2, "like")
    assert read_engagement(session, post.id, v1).like_count == 2
    assert read_engagement(session, post.id, None).my_vote is None
    assert read_engagement(session, post.id, "other-visitor").my_vote is None
