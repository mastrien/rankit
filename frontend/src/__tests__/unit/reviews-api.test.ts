import { describe, expect, it } from "vitest";
import { ApiClient, type FetchLike } from "@/lib/api-client";
import {
  fetchMediaReviews,
  fetchRecentReviews,
  fetchUserActivity,
  markMediaAsSeen,
  removeMediaAsSeen,
  REVIEW_QUALITY_OPTIONS,
  toggleMediaWatchlist,
} from "@/lib/reviews-api";

class RecordingReviewsFetch {
  public requests: Array<{ url: string; method: string; body: string | null }> = [];

  public call: FetchLike = async (input, init) => {
    const body = typeof init?.body === "string" ? init.body : null;
    this.requests.push({ url: String(input), method: init?.method ?? "GET", body });
    if (init?.method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

describe("reviews-api client", () => {
  it("dispatches media review, seen, watchlist, activity, and recent endpoints", async () => {
    expect(REVIEW_QUALITY_OPTIONS).toHaveLength(7);
    const recorder = new RecordingReviewsFetch();
    const client = new ApiClient("http://localhost:8000", recorder.call);

    await fetchMediaReviews("movie", "tt0468569", client);
    await markMediaAsSeen("movie", "tt0468569", { quality: 7, text: "Perfeito!" }, client);
    await toggleMediaWatchlist("movie", "tt0468569", "planned", client);
    await toggleMediaWatchlist("movie", "tt0468569", undefined, client);
    await removeMediaAsSeen("movie", "tt0468569", client);
    await fetchUserActivity("alice", client, 20);
    await fetchRecentReviews(client, 10);

    expect(recorder.requests.map((item) => `${item.method} ${item.url}`)).toEqual([
      "GET http://localhost:8000/api/v1/reviews/media/movie/tt0468569/",
      "POST http://localhost:8000/api/v1/reviews/media/movie/tt0468569/seen/",
      "POST http://localhost:8000/api/v1/reviews/media/movie/tt0468569/watchlist/",
      "POST http://localhost:8000/api/v1/reviews/media/movie/tt0468569/watchlist/",
      "DELETE http://localhost:8000/api/v1/reviews/media/movie/tt0468569/seen/",
      "GET http://localhost:8000/api/v1/reviews/users/alice/activity/?limit=20",
      "GET http://localhost:8000/api/v1/reviews/recent/?limit=10",
    ]);
  });
});
