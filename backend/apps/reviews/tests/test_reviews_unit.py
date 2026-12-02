"""Unit tests for review models, limit parsing, view guards, and 502 error paths."""

from types import SimpleNamespace

import pytest
from django.contrib.auth.models import AnonymousUser
from rest_framework.exceptions import ValidationError
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from apps.accounts.models import RankitUser
from apps.media.http_client import HttpTransportError
from apps.media.models import MediaCategory, MediaItem
from apps.reviews.models import Review, ReviewQuality, WatchedEntry, WatchlistEntry, WatchlistStatus
from apps.reviews.views import (
    MarkAsSeenView,
    WatchlistToggleView,
    _parse_bounded_limit,
)


class FailingInteractionService:
    """Fake interaction service raising HttpTransportError on upstream provider failure."""

    def mark_as_seen(self, **kwargs: object) -> tuple[WatchedEntry, Review | None]:
        raise HttpTransportError("provider timeout")

    def toggle_watchlist(self, **kwargs: object) -> WatchlistEntry | None:
        raise HttpTransportError("provider timeout")


@pytest.mark.unit
def test_review_models_str_and_quality_label() -> None:
    user = RankitUser(username="alice", display_name="Alice", email="a@example.com")
    media = MediaItem(category=MediaCategory.MOVIE, external_id="tt0468569", title="Batman")

    watched = WatchedEntry(user=user, media=media)
    assert str(watched) == "@alice watched movie_tt0468569"

    scored_review = Review(user=user, media=media, quality=ReviewQuality.PERFECT, text="Ótimo")
    assert scored_review.quality_label == "Perfeito"
    assert str(scored_review) == "Review by @alice on movie_tt0468569"

    blank_review = Review(user=user, media=media, quality=None, text="Sem nota")
    assert blank_review.quality_label == ""

    watchlist = WatchlistEntry(user=user, media=media, status=WatchlistStatus.WATCHING)
    assert str(watchlist) == "@alice [watching] movie_tt0468569"


@pytest.mark.unit
def test_parse_bounded_limit_validates_defaults_integers_and_ranges() -> None:
    factory = APIRequestFactory()
    assert _parse_bounded_limit(Request(factory.get("/")), default=15, max_value=50) == 15
    assert _parse_bounded_limit(Request(factory.get("/?limit=10")), default=15, max_value=50) == 10

    with pytest.raises(ValidationError):
        _parse_bounded_limit(Request(factory.get("/?limit=abc")), default=15, max_value=50)
    with pytest.raises(ValidationError):
        _parse_bounded_limit(Request(factory.get("/?limit=0")), default=15, max_value=50)


@pytest.mark.unit
def test_review_views_anonymous_guards_and_upstream_502_mapping() -> None:
    anon_request = SimpleNamespace(user=AnonymousUser(), data={})
    assert MarkAsSeenView().post(anon_request, "movie", "tt0468569").status_code == 401  # type: ignore[arg-type]
    assert MarkAsSeenView().delete(anon_request, "movie", "tt0468569").status_code == 401  # type: ignore[arg-type]
    assert WatchlistToggleView().post(anon_request, "movie", "tt0468569").status_code == 401  # type: ignore[arg-type]

    user = RankitUser(id=1, username="alice", display_name="Alice", email="a@example.com")
    failing_service = FailingInteractionService()

    seen_req = SimpleNamespace(user=user, data={"quality": 7, "text": "Ótimo"})
    seen_res = MarkAsSeenView(interaction_service=failing_service).post(
        seen_req,  # type: ignore[arg-type]
        "movie",
        "tt0468569",
    )
    assert seen_res.status_code == 502

    wl_req = SimpleNamespace(user=user, data={"status": "planned"})
    wl_res = WatchlistToggleView(interaction_service=failing_service).post(
        wl_req,  # type: ignore[arg-type]
        "movie",
        "tt0468569",
    )
    assert wl_res.status_code == 502
