import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CreditsPage from "@/app/credits/page";
import NotFound from "@/app/not-found";
import { RecentReviewsFeed } from "@/components/home/RecentReviewsFeed";
import { ApiClient } from "@/lib/api-client";

const POPULATED_REVIEWS = [
  {
    id: 1,
    author: { username: "alice", display_name: "Alice", icon_id: 2 },
    media: {
      category: "movie",
      external_id: "tt0468569",
      universal_id: "movie_tt0468569",
      title: "Batman: O Cavaleiro das Trevas",
      poster_url: "/assets/banners/0.png",
      release_year: "2008",
    },
    quality: 7,
    quality_label: "Perfeito",
    text: "Excelente direção.",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
  },
  {
    id: 2,
    author: { username: "bob", display_name: "Bob", icon_id: 0 },
    media: {
      category: "book",
      external_id: "dune-1",
      universal_id: "book_dune-1",
      title: "Duna",
      poster_url: "",
      release_year: "1965",
    },
    quality: null,
    quality_label: "",
    text: "",
    created_at: "2026-12-01T09:00:00Z",
    updated_at: "2026-12-01T09:00:00Z",
  },
];

describe("Home feed, Credits, and 404 polish", () => {
  it("renders populated community recent reviews feed with author links and limit=15", async () => {
    let requestedUrl = "";
    const client = new ApiClient("http://localhost:8000", async (input) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify(POPULATED_REVIEWS), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(<RecentReviewsFeed apiClient={client} />);

    expect(
      await screen.findByRole("link", { name: "Batman: O Cavaleiro das Trevas" }),
    ).toHaveAttribute("href", "/media/movie/tt0468569");
    expect(requestedUrl).toContain("/api/v1/reviews/recent/?limit=15");
    expect(screen.getByRole("link", { name: /Alice/i })).toHaveAttribute("href", "/profile/alice");
    const aliceAvatarSrc = screen.getByRole("img", { name: "Alice" }).getAttribute("src") ?? "";
    expect(decodeURIComponent(aliceAvatarSrc)).toContain("/assets/icons/2.png");
    expect(screen.getByText("Perfeito")).toBeInTheDocument();
    expect(screen.getByText("Excelente direção.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Duna" })).toHaveAttribute(
      "href",
      "/media/book/dune-1",
    );
  });

  it("renders empty state when backend returns no reviews", async () => {
    const emptyClient = new ApiClient("http://localhost:8000", async () => {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(<RecentReviewsFeed apiClient={emptyClient} />);
    expect(await screen.findByText(/Ainda não há avaliações publicadas/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears stale items and renders alert when recent feed request fails", async () => {
    const okClient = new ApiClient("http://localhost:8000", async () => {
      return new Response(JSON.stringify(POPULATED_REVIEWS), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const failingClient = new ApiClient(
      "http://localhost:8000",
      async () => new Response(null, { status: 500 }),
    );

    const { rerender } = render(<RecentReviewsFeed apiClient={okClient} />);
    expect(
      await screen.findByRole("link", { name: "Batman: O Cavaleiro das Trevas" }),
    ).toBeInTheDocument();

    rerender(<RecentReviewsFeed apiClient={failingClient} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as avaliações recentes.",
    );
    expect(screen.queryByText("Batman: O Cavaleiro das Trevas")).not.toBeInTheDocument();
  });

  it("renders CreditsPage and custom NotFound page", () => {
    const { unmount } = render(<CreditsPage />);
    expect(screen.getByRole("heading", { name: "Créditos e atribuições" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "TMDB" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "IGDB" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Google Books" })).toBeInTheDocument();
    unmount();

    render(<NotFound />);
    expect(screen.getByRole("heading", { name: "Página não encontrada" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/");
  });
});
