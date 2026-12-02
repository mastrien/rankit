"""URL routing for Rankit reviews, diary logs, watchlists, and user activity."""

from django.urls import path

from .views import (
    MarkAsSeenView,
    MediaReviewsView,
    RecentReviewsView,
    UserActivityView,
    WatchlistToggleView,
)

urlpatterns = [
    path("recent/", RecentReviewsView.as_view(), name="reviews-recent"),
    path(
        "users/<str:username>/activity/", UserActivityView.as_view(), name="reviews-user-activity"
    ),
    path(
        "media/<str:category>/<str:external_id>/",
        MediaReviewsView.as_view(),
        name="reviews-media-detail",
    ),
    path(
        "media/<str:category>/<str:external_id>/seen/",
        MarkAsSeenView.as_view(),
        name="reviews-media-seen",
    ),
    path(
        "media/<str:category>/<str:external_id>/watchlist/",
        WatchlistToggleView.as_view(),
        name="reviews-media-watchlist",
    ),
]
