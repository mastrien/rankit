"""PostgreSQL integration tests for diary logs, reviews, watchlists, and user activity."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import RankitUser
from apps.media.models import MediaItem


def _create_user(username: str, display_name: str) -> RankitUser:
    return RankitUser.objects.create_user(
        username=username,
        email=f"{username}@example.com",
        password="StrongPassword!2026",
        display_name=display_name,
    )


@pytest.mark.integration
@pytest.mark.django_db
def test_watchlist_mark_as_seen_reviews_and_activity_flow(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RANKIT_USE_LOCAL_CATALOG", "true")
    alice = _create_user("alice_rev", "Alice")
    bob = _create_user("bob_rev", "Bob")

    anon = APIClient()
    uncached_res = anon.get("/api/v1/reviews/media/movie/tt0468569/")
    assert uncached_res.status_code == 200
    assert uncached_res.json()["seen"] is False
    assert uncached_res.json()["reviews"] == []
    assert anon.get("/api/v1/reviews/media/invalid/tt0468569/").status_code == 400

    client_alice = APIClient()
    client_alice.force_authenticate(user=alice)

    assert (
        client_alice.post("/api/v1/reviews/media/invalid/tt0468569/watchlist/").status_code == 400
    )
    assert client_alice.post("/api/v1/reviews/media/movie/unknown-id/watchlist/").status_code == 404

    add_wl = client_alice.post("/api/v1/reviews/media/movie/tt0468569/watchlist/")
    assert add_wl.status_code == 200
    assert add_wl.json()["watchlist_status"] == "planned"

    watching_wl = client_alice.post(
        "/api/v1/reviews/media/movie/tt0468569/watchlist/",
        {"status": "watching"},
        format="json",
    )
    assert watching_wl.status_code == 200
    assert watching_wl.json()["watchlist_status"] == "watching"

    remove_wl = client_alice.post(
        "/api/v1/reviews/media/movie/tt0468569/watchlist/",
        {"status": "watching"},
        format="json",
    )
    assert remove_wl.status_code == 200
    assert remove_wl.json()["watchlist_status"] is None

    readd_wl = client_alice.post("/api/v1/reviews/media/movie/tt0468569/watchlist/")
    assert readd_wl.json()["watchlist_status"] == "planned"

    assert (
        client_alice.post(
            "/api/v1/reviews/media/invalid/tt0468569/seen/", {}, format="json"
        ).status_code
        == 400
    )
    assert (
        client_alice.post(
            "/api/v1/reviews/media/movie/missing-99/seen/", {}, format="json"
        ).status_code
        == 404
    )

    seen_res = client_alice.post(
        "/api/v1/reviews/media/movie/tt0468569/seen/",
        {"quality": 7, "text": "Obra-prima."},
        format="json",
    )
    assert seen_res.status_code == 200
    assert seen_res.json()["review"]["quality_label"] == "Perfeito"

    media_row = MediaItem.objects.get(category="movie", external_id="tt0468569")
    assert media_row.views_count == 1

    wl_conflict = client_alice.post("/api/v1/reviews/media/movie/tt0468569/watchlist/")
    assert wl_conflict.status_code == 400

    client_bob = APIClient()
    client_bob.force_authenticate(user=bob)
    bob_seen = client_bob.post(
        "/api/v1/reviews/media/movie/tt0468569/seen/",
        {"quality": 6, "text": "Excelente!"},
        format="json",
    )
    assert bob_seen.status_code == 200

    summary = client_alice.get("/api/v1/reviews/media/movie/tt0468569/").json()
    assert summary["seen"] is True
    assert summary["watchlist_status"] is None
    assert summary["views_count"] == 2
    assert summary["self_review"]["author"]["username"] == "alice_rev"
    assert len(summary["reviews"]) == 2

    assert (
        client_alice.post(
            "/api/v1/reviews/media/game/1942/watchlist/",
            {"status": "planned"},
            format="json",
        ).status_code
        == 200
    )
    activity = client_alice.get("/api/v1/reviews/users/alice_rev/activity/?limit=10")
    assert activity.status_code == 200
    act_data = activity.json()
    assert act_data["watched_count"] == 1
    assert act_data["reviews_count"] == 1
    assert act_data["watchlist_count"] == 1
    assert anon.get("/api/v1/reviews/users/nobody/activity/").status_code == 404
    assert anon.get("/api/v1/reviews/users/alice_rev/activity/?limit=0").status_code == 400

    recent = anon.get("/api/v1/reviews/recent/?limit=5")
    assert recent.status_code == 200
    assert len(recent.json()) == 2
    assert anon.get("/api/v1/reviews/recent/?limit=bad").status_code == 400

    anon_cached = anon.get("/api/v1/reviews/media/movie/tt0468569/")
    assert anon_cached.status_code == 200
    assert anon_cached.json()["seen"] is False
    assert len(anon_cached.json()["reviews"]) == 2

    # Clear review text/rating while keeping watched diary entry
    clear_review = client_alice.post(
        "/api/v1/reviews/media/movie/tt0468569/seen/",
        {"quality": None, "text": ""},
        format="json",
    )
    assert clear_review.status_code == 200
    assert clear_review.json()["review"] is None

    after_clear = client_alice.get("/api/v1/reviews/media/movie/tt0468569/").json()
    assert after_clear["seen"] is True
    assert after_clear["self_review"] is None

    # Remove as seen deletes WatchedEntry and decrements views_count
    assert client_alice.delete("/api/v1/reviews/media/invalid/tt0468569/seen/").status_code == 400
    assert client_alice.delete("/api/v1/reviews/media/movie/missing-99/seen/").status_code == 404
    assert client_alice.delete("/api/v1/reviews/media/movie/tt0468569/seen/").status_code == 204
    assert client_alice.delete("/api/v1/reviews/media/movie/tt0468569/seen/").status_code == 404

    media_row.refresh_from_db()
    assert media_row.views_count == 1
