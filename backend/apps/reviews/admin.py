"""Django admin registrations for watched entries, reviews, and watchlists."""

from typing import TYPE_CHECKING

from django.contrib import admin

from .models import Review, WatchedEntry, WatchlistEntry

if TYPE_CHECKING:
    _TypedWatchedAdmin = admin.ModelAdmin[WatchedEntry]
    _TypedReviewAdmin = admin.ModelAdmin[Review]
    _TypedWatchlistAdmin = admin.ModelAdmin[WatchlistEntry]
else:
    _TypedWatchedAdmin = admin.ModelAdmin
    _TypedReviewAdmin = admin.ModelAdmin
    _TypedWatchlistAdmin = admin.ModelAdmin


@admin.register(WatchedEntry)
class WatchedEntryAdmin(_TypedWatchedAdmin):
    """Admin configuration for diary watched records."""

    list_display = ("user", "media", "created_at")
    search_fields = ("user__username", "media__title")


@admin.register(Review)
class ReviewAdmin(_TypedReviewAdmin):
    """Admin configuration for user media reviews."""

    list_display = ("user", "media", "quality", "updated_at")
    list_filter = ("quality",)
    search_fields = ("user__username", "media__title", "text")


@admin.register(WatchlistEntry)
class WatchlistEntryAdmin(_TypedWatchlistAdmin):
    """Admin configuration for watchlist queue rows."""

    list_display = ("user", "media", "status", "updated_at")
    list_filter = ("status",)
    search_fields = ("user__username", "media__title")
