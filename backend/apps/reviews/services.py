"""Application services for diary logging, reviews, and watchlist state transitions."""

from typing import Any

from django.db import transaction
from django.db.models import F

from apps.accounts.models import RankitUser
from apps.media.models import MediaItem
from apps.media.services import MediaCatalogService, parse_media_category
from apps.profiles.services import ProfileNotFoundError

from .models import Review, WatchedEntry, WatchlistEntry, WatchlistStatus


class ReviewConflictError(Exception):
    """Raised when watchlist state conflicts with an already-watched entry."""


class WatchedEntryNotFoundError(Exception):
    """Raised when attempting to remove a non-existent watched diary entry."""


class MediaInteractionService:
    """Manage watched logs, optional reviews, watchlists, and feed aggregations.

    Example:
        service = MediaInteractionService()
        entry, review = service.mark_as_seen(user, "movie", "tt0468569", quality=7, text="Ótimo!")
    """

    def __init__(self, catalog_service: MediaCatalogService | None = None) -> None:
        self._catalog = catalog_service or MediaCatalogService()

    def mark_as_seen(
        self,
        actor: RankitUser,
        category_raw: str,
        external_id: str,
        quality: int | None = None,
        text: str = "",
    ) -> tuple[WatchedEntry, Review | None]:
        """Mark media as seen in actor's diary and upsert or clear optional review."""
        media = self._catalog.get_or_fetch_media(category_raw=category_raw, external_id=external_id)
        cleaned_text = text.strip()
        with transaction.atomic():
            entry, created = WatchedEntry.objects.get_or_create(user=actor, media=media)
            if created:
                MediaItem.objects.filter(pk=media.pk).update(views_count=F("views_count") + 1)
                WatchlistEntry.objects.filter(user=actor, media=media).delete()

            if quality is not None or cleaned_text:
                review, _ = Review.objects.update_or_create(
                    user=actor,
                    media=media,
                    defaults={"quality": quality, "text": cleaned_text},
                )
            else:
                Review.objects.filter(user=actor, media=media).delete()
                review = None
        return entry, review

    def remove_as_seen(self, actor: RankitUser, category_raw: str, external_id: str) -> None:
        """Delete actor's watched diary record and linked review, decrementing views_count."""
        category = parse_media_category(category_raw)
        media = MediaItem.objects.filter(
            category=category.value,
            external_id=external_id.strip(),
        ).first()
        if media is None:
            raise WatchedEntryNotFoundError(
                f"Obra ({category.value}, {external_id!r}) não consta como vista."
            )
        with transaction.atomic():
            deleted_count, _ = WatchedEntry.objects.filter(user=actor, media=media).delete()
            if deleted_count == 0:
                raise WatchedEntryNotFoundError(
                    f"Registro de visto inexistente para @{actor.username} em {media.universal_id}."
                )
            Review.objects.filter(user=actor, media=media).delete()
            MediaItem.objects.filter(pk=media.pk, views_count__gt=0).update(
                views_count=F("views_count") - 1
            )

    def toggle_watchlist(
        self,
        actor: RankitUser,
        category_raw: str,
        external_id: str,
        desired_status: str | None = None,
    ) -> WatchlistEntry | None:
        """Add, transition status, or remove media from actor's watchlist."""
        media = self._catalog.get_or_fetch_media(category_raw=category_raw, external_id=external_id)
        with transaction.atomic():
            if WatchedEntry.objects.filter(user=actor, media=media).exists():
                raise ReviewConflictError(
                    f"Obra {media.universal_id} já foi vista; "
                    "remova dos vistos antes de mover para a lista."
                )
            existing = WatchlistEntry.objects.filter(user=actor, media=media).first()
            if existing is None:
                return WatchlistEntry.objects.create(
                    user=actor,
                    media=media,
                    status=desired_status or WatchlistStatus.PLANNED,
                )
            if desired_status is not None and desired_status != existing.status:
                existing.status = desired_status
                existing.save(update_fields=["status", "updated_at"])
                return existing
            existing.delete()
            return None

    def get_media_reviews(
        self,
        category_raw: str,
        external_id: str,
        viewer: RankitUser | None,
    ) -> dict[str, Any]:
        """Return viewer interaction state and community reviews for a cached MediaItem."""
        category = parse_media_category(category_raw)
        media = MediaItem.objects.filter(
            category=category.value,
            external_id=external_id.strip(),
        ).first()
        if media is None:
            return {
                "seen": False,
                "watchlist_status": None,
                "views_count": 0,
                "self_review": None,
                "reviews": [],
            }

        reviews = list(Review.objects.filter(media=media).select_related("user", "media"))
        seen = False
        watchlist_status: str | None = None
        self_review: Review | None = None
        if viewer is not None:
            seen = WatchedEntry.objects.filter(user=viewer, media=media).exists()
            watchlist_row = WatchlistEntry.objects.filter(user=viewer, media=media).first()
            watchlist_status = watchlist_row.status if watchlist_row is not None else None
            self_review = next((item for item in reviews if item.user_id == viewer.pk), None)

        return {
            "seen": seen,
            "watchlist_status": watchlist_status,
            "views_count": media.views_count,
            "self_review": self_review,
            "reviews": reviews,
        }

    def get_user_activity(self, username: str, limit: int = 30) -> dict[str, Any]:
        """Fetch diary, reviews, and watchlist activity plus total counts for username."""
        user = RankitUser.objects.filter(username__iexact=username.strip().lower()).first()
        if user is None:
            raise ProfileNotFoundError(
                f"Perfil {username!r} não encontrado (esperado username existente)."
            )
        diary_qs = WatchedEntry.objects.filter(user=user).select_related("media")
        reviews_qs = Review.objects.filter(user=user).select_related("user", "media")
        watchlist_qs = WatchlistEntry.objects.filter(user=user).select_related("media")
        return {
            "watched_count": diary_qs.count(),
            "reviews_count": reviews_qs.count(),
            "watchlist_count": watchlist_qs.count(),
            "diary": list(diary_qs[:limit]),
            "reviews": list(reviews_qs[:limit]),
            "watchlist": list(watchlist_qs[:limit]),
        }

    def list_recent_reviews(self, limit: int = 15) -> list[Review]:
        """Return latest community reviews for Home feed."""
        return list(Review.objects.select_related("user", "media")[:limit])
