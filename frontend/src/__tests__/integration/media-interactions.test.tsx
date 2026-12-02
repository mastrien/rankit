import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { MediaInteractionsPanel } from "@/components/media/MediaInteractionsPanel";
import { ApiClient, type FetchLike } from "@/lib/api-client";

class FakeInteractionsFetch {
  public seen = false;
  public watchlistStatus: "planned" | "watching" | null = null;
  public viewsCount = 0;
  public failNextMutation = false;
  public failSummary = false;

  public call: FetchLike = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";

    if (this.failSummary && method === "GET") {
      return new Response(null, { status: 500 });
    }

    if (this.failNextMutation && method !== "GET") {
      this.failNextMutation = false;
      return new Response(JSON.stringify({ detail: "Erro simulado" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.endsWith("/watchlist/") && method === "POST") {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as { status?: "planned" | "watching" };
      const target = parsed.status ?? "planned";
      this.watchlistStatus = this.watchlistStatus === target ? null : target;
      return new Response(JSON.stringify({ watchlist_status: this.watchlistStatus, entry: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.endsWith("/seen/") && method === "POST") {
      this.seen = true;
      this.watchlistStatus = null;
      this.viewsCount = 1;
      return new Response(JSON.stringify({ diary_entry: { id: 1 }, review: { id: 1 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.endsWith("/seen/") && method === "DELETE") {
      this.seen = false;
      this.viewsCount = 0;
      return new Response(null, { status: 204 });
    }

    return new Response(
      JSON.stringify({
        seen: this.seen,
        watchlist_status: this.watchlistStatus,
        views_count: this.viewsCount,
        self_review: this.seen
          ? {
              id: 1,
              author: { username: "alice", display_name: "Alice", icon_id: 0 },
              media: {
                category: "movie",
                external_id: "tt0468569",
                universal_id: "movie_tt0468569",
                title: "Batman",
                poster_url: "/assets/banners/0.png",
                release_year: "2008",
              },
              quality: 7,
              quality_label: "Perfeito",
              text: "Sensacional!",
              created_at: "2026-12-01T10:00:00Z",
              updated_at: "2026-12-01T10:00:00Z",
            }
          : null,
        reviews: this.seen
          ? [
              {
                id: 1,
                author: { username: "alice", display_name: "Alice", icon_id: 0 },
                media: {
                  category: "movie",
                  external_id: "tt0468569",
                  universal_id: "movie_tt0468569",
                  title: "Batman",
                  poster_url: "/assets/banners/0.png",
                  release_year: "2008",
                },
                quality: 7,
                quality_label: "Perfeito",
                text: "Sensacional!",
                created_at: "2026-12-01T10:00:00Z",
                updated_at: "2026-12-01T10:00:00Z",
              },
            ]
          : [],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };
}

const VIEWER_USER = {
  id: 1,
  username: "alice",
  display_name: "Alice",
  email: "alice@example.com",
  bio: "",
  icon_id: 0,
  banner_id: 0,
  created_at: "2026-11-25T20:00:00Z",
};

describe("MediaInteractionsPanel", () => {
  it("prompts anonymous visitors to sign in", async () => {
    const fake = new FakeInteractionsFetch();
    const client = new ApiClient("http://localhost:8000", fake.call);

    render(
      <AuthProvider apiClient={client} skipInitialFetch>
        <MediaInteractionsPanel apiClient={client} category="movie" externalId="tt0468569" />
      </AuthProvider>,
    );

    expect(
      await screen.findByText(/Entre na sua conta para marcar como visto/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/login");
  });

  it("handles watchlist toggling, review submission, error alerts, and removing seen", async () => {
    const fake = new FakeInteractionsFetch();
    const client = new ApiClient("http://localhost:8000", fake.call);

    render(
      <AuthProvider apiClient={client} initialUser={VIEWER_USER} skipInitialFetch>
        <MediaInteractionsPanel apiClient={client} category="movie" externalId="tt0468569" />
      </AuthProvider>,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Quero ver" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Na lista (Quero ver)" })).toBeInTheDocument(),
    );

    fake.failNextMutation = true;
    await userEvent.click(screen.getByRole("button", { name: "Consumindo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível atualizar sua lista.",
    );

    await userEvent.click(screen.getByRole("button", { name: "Marcar como visto" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByLabelText("Avaliação (opcional)")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Marcar como visto" }));
    await userEvent.selectOptions(screen.getByLabelText("Avaliação (opcional)"), "7");
    await userEvent.type(screen.getByLabelText("Resenha (opcional)"), "Sensacional!");

    fake.failNextMutation = true;
    await userEvent.click(screen.getByRole("button", { name: "Salvar avaliação" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível salvar sua avaliação.",
    );

    await userEvent.click(screen.getByRole("button", { name: "Salvar avaliação" }));

    expect(await screen.findByText("Sensacional!")).toBeInTheDocument();
    expect(screen.getByText("1 pessoa já marcou como vista.")).toBeInTheDocument();

    fake.failNextMutation = true;
    await userEvent.click(screen.getByRole("button", { name: "Remover dos vistos" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível remover esta obra dos vistos.",
    );

    await userEvent.click(screen.getByRole("button", { name: "Remover dos vistos" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Marcar como visto" })).toBeInTheDocument(),
    );
  });

  it("handles failed initial reviews summary fetch gracefully", async () => {
    const fake = new FakeInteractionsFetch();
    fake.failSummary = true;
    const client = new ApiClient("http://localhost:8000", fake.call);

    render(
      <AuthProvider apiClient={client} skipInitialFetch>
        <MediaInteractionsPanel apiClient={client} category="movie" externalId="tt0468569" />
      </AuthProvider>,
    );

    expect(await screen.findByText(/0 pessoas já marcaram como vista/i)).toBeInTheDocument();
  });
});
