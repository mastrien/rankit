"""Django application configuration for Rankit reviews, diary, and watchlist."""

from django.apps import AppConfig


class ReviewsConfig(AppConfig):
    """Register the reviews domain application."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.reviews"
