"""ORM models for watched diary entries, media reviews, and personal watchlists."""

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import TimestampedModel


class ReviewQuality(models.IntegerChoices):
    """Discrete 1-to-7 rating scale matching Rankit's original taxonomy."""

    TERRIBLE = 1, "Péssimo"
    VERY_BAD = 2, "Muito ruim"
    BAD = 3, "Ruim"
    AVERAGE = 4, "Mediano"
    GOOD = 5, "Bom"
    VERY_GOOD = 6, "Muito bom"
    PERFECT = 7, "Perfeito"


class WatchlistStatus(models.TextChoices):
    """Lifecycle states for items queued in a user's watchlist."""

    PLANNED = "planned", "Quero ver"
    WATCHING = "watching", "Consumindo"


class WatchedEntry(TimestampedModel):
    """Records that a user marked a MediaItem as watched/read/played (diary log)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="watched_entries",
    )
    media = models.ForeignKey(
        "media.MediaItem",
        on_delete=models.CASCADE,
        related_name="watched_entries",
    )

    class Meta:
        constraints = (
            models.UniqueConstraint(
                fields=["user", "media"],
                name="unique_user_watched_media",
            ),
        )
        ordering = ("-created_at", "-id")

    def __str__(self) -> str:
        return f"@{self.user.username} watched {self.media.universal_id}"


class Review(TimestampedModel):
    """Optional rating and prose review linked to a user and MediaItem."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="reviews",
    )
    media = models.ForeignKey(
        "media.MediaItem",
        on_delete=models.CASCADE,
        related_name="reviews",
    )
    quality = models.PositiveSmallIntegerField(
        choices=ReviewQuality.choices,
        null=True,
        blank=True,
    )
    text = models.TextField(max_length=2000, blank=True, default="")

    class Meta:
        constraints = (
            models.UniqueConstraint(
                fields=["user", "media"],
                name="unique_user_media_review",
            ),
            models.CheckConstraint(
                condition=Q(quality__isnull=True) | Q(quality__gte=1, quality__lte=7),
                name="review_quality_range",
            ),
        )
        ordering = ("-updated_at", "-id")

    @property
    def quality_label(self) -> str:
        """Return localized label for the numeric ReviewQuality value or empty string."""
        return str(ReviewQuality(self.quality).label) if self.quality is not None else ""

    def __str__(self) -> str:
        return f"Review by @{self.user.username} on {self.media.universal_id}"


class WatchlistEntry(TimestampedModel):
    """Tracks media a user plans to consume or is currently consuming."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="watchlist_entries",
    )
    media = models.ForeignKey(
        "media.MediaItem",
        on_delete=models.CASCADE,
        related_name="watchlist_entries",
    )
    status = models.CharField(
        max_length=16,
        choices=WatchlistStatus.choices,
        default=WatchlistStatus.PLANNED,
    )

    class Meta:
        constraints = (
            models.UniqueConstraint(
                fields=["user", "media"],
                name="unique_user_watchlist_media",
            ),
        )
        ordering = ("-updated_at", "-id")

    def __str__(self) -> str:
        return f"@{self.user.username} [{self.status}] {self.media.universal_id}"
