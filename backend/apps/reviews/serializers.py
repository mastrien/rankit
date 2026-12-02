"""DRF serializers for watched diary entries, reviews, and watchlist responses."""

from typing import Any

from rest_framework import serializers

from apps.accounts.models import RankitUser
from apps.media.models import MediaItem

from .models import Review, WatchedEntry, WatchlistEntry, WatchlistStatus


class MarkAsSeenInputSerializer(serializers.Serializer[dict[str, Any]]):
    """Validate optional quality rating and review text submitted with mark-as-seen."""

    quality = serializers.IntegerField(min_value=1, max_value=7, required=False, allow_null=True)
    text = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class WatchlistInputSerializer(serializers.Serializer[dict[str, Any]]):
    """Validate optional target watchlist status."""

    status = serializers.ChoiceField(
        choices=WatchlistStatus.choices,
        required=False,
        allow_null=True,
    )


class MediaCompactSerializer(serializers.ModelSerializer[MediaItem]):
    """Compact media metadata embedded in diary, review, and watchlist feeds."""

    universal_id = serializers.CharField(read_only=True)

    class Meta:
        model = MediaItem
        fields = ("category", "external_id", "universal_id", "title", "poster_url", "release_year")
        read_only_fields = fields


class ReviewAuthorSerializer(serializers.ModelSerializer[RankitUser]):
    """Compact author identity displayed next to public reviews."""

    class Meta:
        model = RankitUser
        fields = ("username", "display_name", "icon_id")
        read_only_fields = fields


class ReviewEntrySerializer(serializers.ModelSerializer[Review]):
    """Public review serialization with nested author, media, and quality label."""

    author = ReviewAuthorSerializer(source="user", read_only=True)
    media = MediaCompactSerializer(read_only=True)
    quality_label = serializers.CharField(read_only=True)

    class Meta:
        model = Review
        fields = (
            "id",
            "author",
            "media",
            "quality",
            "quality_label",
            "text",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class DiaryEntrySerializer(serializers.ModelSerializer[WatchedEntry]):
    """Diary watched log entry paired with nested MediaItem summary."""

    media = MediaCompactSerializer(read_only=True)

    class Meta:
        model = WatchedEntry
        fields = ("id", "media", "created_at")
        read_only_fields = fields


class WatchlistEntrySerializer(serializers.ModelSerializer[WatchlistEntry]):
    """Watchlist item pairing MediaItem summary with planned/watching state."""

    media = MediaCompactSerializer(read_only=True)

    class Meta:
        model = WatchlistEntry
        fields = ("id", "media", "status", "updated_at")
        read_only_fields = fields
