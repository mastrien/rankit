import { ApiClient } from "@/lib/api-client";
import type { MediaCategoryId } from "@/lib/media-api";

export type ReviewQualityValue = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type WatchlistStatus = "planned" | "watching";

export const REVIEW_QUALITY_OPTIONS: ReadonlyArray<{
  readonly value: ReviewQualityValue;
  readonly label: string;
}> = [
  { value: 1, label: "Péssimo" },
  { value: 2, label: "Muito ruim" },
  { value: 3, label: "Ruim" },
  { value: 4, label: "Mediano" },
  { value: 5, label: "Bom" },
  { value: 6, label: "Muito bom" },
  { value: 7, label: "Perfeito" },
];

export interface MediaCompact {
  readonly category: MediaCategoryId;
  readonly external_id: string;
  readonly universal_id: string;
  readonly title: string;
  readonly poster_url: string;
  readonly release_year: string;
}

export interface ReviewAuthor {
  readonly username: string;
  readonly display_name: string;
  readonly icon_id: number;
}

export interface ReviewEntry {
  readonly id: number;
  readonly author: ReviewAuthor;
  readonly media: MediaCompact;
  readonly quality: number | null;
  readonly quality_label: string;
  readonly text: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface DiaryEntry {
  readonly id: number;
  readonly media: MediaCompact;
  readonly created_at: string;
}

export interface WatchlistItem {
  readonly id: number;
  readonly media: MediaCompact;
  readonly status: WatchlistStatus;
  readonly updated_at: string;
}

export interface MediaReviewsSummary {
  readonly seen: boolean;
  readonly watchlist_status: WatchlistStatus | null;
  readonly views_count: number;
  readonly self_review: ReviewEntry | null;
  readonly reviews: readonly ReviewEntry[];
}

export interface UserActivityResponse {
  readonly watched_count: number;
  readonly reviews_count: number;
  readonly watchlist_count: number;
  readonly diary: readonly DiaryEntry[];
  readonly reviews: readonly ReviewEntry[];
  readonly watchlist: readonly WatchlistItem[];
}

export interface WatchlistToggleResponse {
  readonly watchlist_status: WatchlistStatus | null;
  readonly entry: WatchlistItem | null;
}

/** Retrieve viewer status and public reviews for a cataloged media entry. */
export async function fetchMediaReviews(
  category: string,
  externalId: string,
  client: ApiClient = new ApiClient(),
): Promise<MediaReviewsSummary> {
  return client.request<MediaReviewsSummary>(
    `/api/v1/reviews/media/${encodeURIComponent(category)}/${encodeURIComponent(externalId)}/`,
    { method: "GET" },
  );
}

/** Mark media as seen in viewer's diary with optional rating and prose review. */
export async function markMediaAsSeen(
  category: string,
  externalId: string,
  payload: { readonly quality?: number | null; readonly text?: string },
  client: ApiClient = new ApiClient(),
): Promise<{ readonly diary_entry: DiaryEntry; readonly review: ReviewEntry | null }> {
  return client.request<{ readonly diary_entry: DiaryEntry; readonly review: ReviewEntry | null }>(
    `/api/v1/reviews/media/${encodeURIComponent(category)}/${encodeURIComponent(externalId)}/seen/`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

/** Remove media from viewer's seen diary and delete linked review. */
export async function removeMediaAsSeen(
  category: string,
  externalId: string,
  client: ApiClient = new ApiClient(),
): Promise<void> {
  await client.request<null>(
    `/api/v1/reviews/media/${encodeURIComponent(category)}/${encodeURIComponent(externalId)}/seen/`,
    { method: "DELETE" },
  );
}

/** Add, transition, or remove media in viewer's watchlist. */
export async function toggleMediaWatchlist(
  category: string,
  externalId: string,
  status?: WatchlistStatus | null,
  client: ApiClient = new ApiClient(),
): Promise<WatchlistToggleResponse> {
  return client.request<WatchlistToggleResponse>(
    `/api/v1/reviews/media/${encodeURIComponent(category)}/${encodeURIComponent(externalId)}/watchlist/`,
    { method: "POST", body: JSON.stringify(status ? { status } : {}) },
  );
}

/** Fetch user's diary, reviews, and watchlist tabs for public profile view. */
export async function fetchUserActivity(
  username: string,
  client: ApiClient = new ApiClient(),
  limit = 30,
): Promise<UserActivityResponse> {
  return client.request<UserActivityResponse>(
    `/api/v1/reviews/users/${encodeURIComponent(username)}/activity/?limit=${limit}`,
    { method: "GET" },
  );
}

/** Fetch latest community reviews for Home feed. */
export async function fetchRecentReviews(
  client: ApiClient = new ApiClient(),
  limit = 15,
): Promise<ReviewEntry[]> {
  return client.request<ReviewEntry[]>(`/api/v1/reviews/recent/?limit=${limit}`, {
    method: "GET",
  });
}
