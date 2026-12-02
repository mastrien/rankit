"""Root URL configuration for Rankit backend."""

from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/profiles/", include("apps.profiles.urls")),
    path("api/v1/media/", include("apps.media.urls")),
    path("api/v1/reviews/", include("apps.reviews.urls")),
]
