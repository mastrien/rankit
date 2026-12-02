"""HTTP views for media reviews, watched diary logs, watchlists, and recent feed."""

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RankitUser
from apps.media.http_client import HttpTransportError
from apps.media.services import InvalidMediaCategoryError, MediaNotFoundError
from apps.profiles.services import ProfileNotFoundError

from .serializers import (
    DiaryEntrySerializer,
    MarkAsSeenInputSerializer,
    ReviewEntrySerializer,
    WatchlistEntrySerializer,
    WatchlistInputSerializer,
)
from .services import (
    MediaInteractionService,
    ReviewConflictError,
    WatchedEntryNotFoundError,
)


def _viewer_or_none(request: Request) -> RankitUser | None:
    return request.user if isinstance(request.user, RankitUser) else None


def _parse_bounded_limit(request: Request, default: int, max_value: int) -> int:
    raw = request.query_params.get("limit")
    if raw is None:
        return default
    try:
        parsed = int(raw)
    except ValueError as exc:
        raise ValidationError(
            {"limit": f"Parâmetro 'limit' inválido ({raw!r}; esperado inteiro)."}
        ) from exc
    if parsed < 1 or parsed > max_value:
        raise ValidationError(
            {"limit": f"Parâmetro 'limit' fora do intervalo ({parsed}; entre 1 e {max_value})."}
        )
    return parsed


class RecentReviewsView(APIView):
    """Expose latest community reviews across all media categories."""

    authentication_classes = ()
    permission_classes = (AllowAny,)
    interaction_service: MediaInteractionService | None = None

    def _service(self) -> MediaInteractionService:
        return self.interaction_service or MediaInteractionService()

    def get(self, request: Request) -> Response:
        """Return bounded list of recent reviews ordered newest first."""
        limit = _parse_bounded_limit(request, default=15, max_value=50)
        reviews = self._service().list_recent_reviews(limit=limit)
        return Response(ReviewEntrySerializer(reviews, many=True).data, status=status.HTTP_200_OK)


class MediaReviewsView(APIView):
    """Return community reviews plus viewer seen/watchlist status for a media entry."""

    permission_classes = (AllowAny,)
    interaction_service: MediaInteractionService | None = None

    def _service(self) -> MediaInteractionService:
        return self.interaction_service or MediaInteractionService()

    def get(self, request: Request, category: str, external_id: str) -> Response:
        """Fetch interaction state and ordered reviews for (category, external_id)."""
        try:
            summary = self._service().get_media_reviews(
                category_raw=category,
                external_id=external_id,
                viewer=_viewer_or_none(request),
            )
        except InvalidMediaCategoryError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        self_review = summary["self_review"]
        return Response(
            {
                "seen": summary["seen"],
                "watchlist_status": summary["watchlist_status"],
                "views_count": summary["views_count"],
                "self_review": (
                    ReviewEntrySerializer(self_review).data if self_review is not None else None
                ),
                "reviews": ReviewEntrySerializer(summary["reviews"], many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class MarkAsSeenView(APIView):
    """Mark media as seen with optional rating/review, or remove from seen/diary."""

    permission_classes = (IsAuthenticated,)
    interaction_service: MediaInteractionService | None = None

    def _service(self) -> MediaInteractionService:
        return self.interaction_service or MediaInteractionService()

    def post(self, request: Request, category: str, external_id: str) -> Response:
        """Create or update watched diary entry and optional review."""
        actor = _viewer_or_none(request)
        if actor is None:
            return Response(status=status.HTTP_401_UNAUTHORIZED)

        serializer = MarkAsSeenInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data
        try:
            entry, review = self._service().mark_as_seen(
                actor=actor,
                category_raw=category,
                external_id=external_id,
                quality=payload.get("quality"),
                text=payload.get("text", ""),
            )
        except InvalidMediaCategoryError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except MediaNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except HttpTransportError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "diary_entry": DiaryEntrySerializer(entry).data,
                "review": ReviewEntrySerializer(review).data if review is not None else None,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request: Request, category: str, external_id: str) -> Response:
        """Remove watched diary entry and linked review."""
        actor = _viewer_or_none(request)
        if actor is None:
            return Response(status=status.HTTP_401_UNAUTHORIZED)

        try:
            self._service().remove_as_seen(
                actor=actor,
                category_raw=category,
                external_id=external_id,
            )
        except InvalidMediaCategoryError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except WatchedEntryNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class WatchlistToggleView(APIView):
    """Toggle or transition watchlist status for a media entry."""

    permission_classes = (IsAuthenticated,)
    interaction_service: MediaInteractionService | None = None

    def _service(self) -> MediaInteractionService:
        return self.interaction_service or MediaInteractionService()

    def post(self, request: Request, category: str, external_id: str) -> Response:
        """Add, update status (planned/watching), or remove media from actor's watchlist."""
        actor = _viewer_or_none(request)
        if actor is None:
            return Response(status=status.HTTP_401_UNAUTHORIZED)

        serializer = WatchlistInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            entry = self._service().toggle_watchlist(
                actor=actor,
                category_raw=category,
                external_id=external_id,
                desired_status=serializer.validated_data.get("status"),
            )
        except (InvalidMediaCategoryError, ReviewConflictError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except MediaNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except HttpTransportError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "watchlist_status": entry.status if entry is not None else None,
                "entry": WatchlistEntrySerializer(entry).data if entry is not None else None,
            },
            status=status.HTTP_200_OK,
        )


class UserActivityView(APIView):
    """Expose a user's diary, reviews, and watchlist activity tabs."""

    authentication_classes = ()
    permission_classes = (AllowAny,)
    interaction_service: MediaInteractionService | None = None

    def _service(self) -> MediaInteractionService:
        return self.interaction_service or MediaInteractionService()

    def get(self, request: Request, username: str) -> Response:
        """Return activity lists and total counts for username."""
        limit = _parse_bounded_limit(request, default=30, max_value=100)
        try:
            activity = self._service().get_user_activity(username=username, limit=limit)
        except ProfileNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)

        return Response(
            {
                "watched_count": activity["watched_count"],
                "reviews_count": activity["reviews_count"],
                "watchlist_count": activity["watchlist_count"],
                "diary": DiaryEntrySerializer(activity["diary"], many=True).data,
                "reviews": ReviewEntrySerializer(activity["reviews"], many=True).data,
                "watchlist": WatchlistEntrySerializer(activity["watchlist"], many=True).data,
            },
            status=status.HTTP_200_OK,
        )
