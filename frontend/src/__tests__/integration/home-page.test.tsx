import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";

describe("HomePage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders welcome hero, primary CTAs, categories, and community feed section", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(<HomePage />);

    expect(screen.getByRole("heading", { name: /Boas-vindas ao Rankit/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Comece já/i })).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: /Já tenho uma conta/i })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.getByRole("link", { name: /Explorar catálogo/i })).toHaveAttribute(
      "href",
      "/search",
    );

    for (const label of ["Filmes", "Séries", "Animes", "Jogos", "Livros"]) {
      expect(screen.getAllByRole("heading", { name: label }).length).toBeGreaterThanOrEqual(1);
    }

    expect(
      await screen.findByRole("heading", { name: "Avaliações recentes da comunidade" }),
    ).toBeInTheDocument();
  });
});
