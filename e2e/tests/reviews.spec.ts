import { expect, test } from "@playwright/test";

test.describe("Reviews, diary, and watchlist flow", () => {
  test("authenticated user toggles watchlist, posts review, inspects profile tabs, and unmarks seen", async ({
    page,
  }) => {
    const suffix = Date.now().toString(36);
    const username = `rev_${suffix}`;
    const password = "StrongPassword!2026";

    await page.goto("/register");
    await page.getByLabel("Nome de exibição").fill("Review Tester");
    await page.getByLabel("Usuário").fill(username);
    await page.getByLabel("E-mail").fill(`${username}@example.com`);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByLabel("Confirmar senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Cadastrar" }).click();
    await expect(page).toHaveURL("/");

    await page.goto("/media/movie/tt0468569");
    await expect(
      page.getByRole("heading", { name: "Batman: O Cavaleiro das Trevas" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Quero ver" }).click();
    await expect(page.getByRole("button", { name: "Na lista (Quero ver)" })).toBeVisible();

    await page.getByRole("button", { name: "Marcar como visto" }).click();
    await page.getByLabel("Avaliação (opcional)").selectOption("7");
    await page.getByLabel("Resenha (opcional)").fill("Trilha sonora e atuações impecáveis.");
    await page.getByRole("button", { name: "Salvar avaliação" }).click();

    await expect(page.getByText("Trilha sonora e atuações impecáveis.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Editar avaliação" })).toBeVisible();

    await page.reload();
    await expect(page.getByText("Trilha sonora e atuações impecáveis.")).toBeVisible();

    await page.goto(`/profile/${username}`);
    await expect(page.getByRole("button", { name: /Diário \(1\)/i })).toBeVisible();
    await expect(page.getByText("Batman: O Cavaleiro das Trevas")).toBeVisible();

    await page.getByRole("button", { name: /Avaliações \(1\)/i }).click();
    await expect(page.getByText("Trilha sonora e atuações impecáveis.")).toBeVisible();

    await page.goto("/media/movie/tt0468569");
    await page.getByRole("button", { name: "Remover dos vistos" }).click();
    await expect(page.getByRole("button", { name: "Marcar como visto" })).toBeVisible();
  });
});
