import { expect, test } from "@playwright/test";

test.describe("Home recent feed, credits, and custom 404", () => {
  test("displays credits, renders custom 404, and surfaces posted review on Home feed", async ({
    page,
  }) => {
    await page.goto("/credits");
    await expect(page.getByRole("heading", { name: "Créditos e atribuições" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "TMDB" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "IGDB" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Google Books" })).toBeVisible();

    const notFoundResponse = await page.goto("/rota-inexistente-rankit");
    expect(notFoundResponse?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
    await page.getByRole("link", { name: "Voltar ao início" }).click();
    await expect(page).toHaveURL("/");

    const suffix = Date.now().toString(36);
    const username = `feed_${suffix}`;
    const reviewText = `Leitura inesquecível ${suffix}`;
    const password = "StrongPassword!2026";

    await page.goto("/register");
    await page.getByLabel("Nome de exibição").fill("Feed Reviewer");
    await page.getByLabel("Usuário").fill(username);
    await page.getByLabel("E-mail").fill(`${username}@example.com`);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByLabel("Confirmar senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Cadastrar" }).click();
    await expect(page).toHaveURL("/");

    await page.goto("/media/book/dune-1");
    await page.getByRole("button", { name: "Marcar como visto" }).click();
    await page.getByLabel("Avaliação (opcional)").selectOption("6");
    await page.getByLabel("Resenha (opcional)").fill(reviewText);
    await page.getByRole("button", { name: "Salvar avaliação" }).click();
    await expect(page.getByText(reviewText)).toBeVisible();

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Avaliações recentes da comunidade" }),
    ).toBeVisible();
    await expect(page.getByText(reviewText)).toBeVisible();
  });
});
