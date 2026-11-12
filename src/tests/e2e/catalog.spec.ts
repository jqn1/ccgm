import { expect, test } from "@playwright/test";

test.describe("catálogo público", () => {
  test("muestra la colección y el buscador funciona", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Catálogo de la biblioteca" }),
    ).toBeVisible();
    await expect(page.getByText(/ejemplares/)).toBeVisible();

    const cards = page.locator('a[href^="/libro/"]');
    expect(await cards.count()).toBeGreaterThan(10);

    await page
      .getByRole("searchbox", { name: "Buscar en el catálogo" })
      .fill("Neruda");
    await page.getByRole("button", { name: "Buscar" }).click();

    await expect(page).toHaveURL(/q=Neruda/);
    await expect(page.getByText(/resultado|ejemplar/)).toBeVisible();
    await expect(page.getByText(/Neruda/).first()).toBeVisible();
  });

  test("filtra fanzines y limpia filtros", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Fanzines" }).click();
    await expect(page).toHaveURL(/type=fanzine/);

    const firstCard = page.locator('a[href^="/libro/"]').first();
    await expect(firstCard).toHaveAttribute("href", /CCAN-Z-/);

    await page.getByRole("button", { name: "Limpiar" }).click();
    await expect(page).not.toHaveURL(/type=fanzine/);
  });

  test("la ficha muestra datos y disponibilidad", async ({ page }) => {
    await page.goto("/libro/CCAN-L-002");

    await expect(
      page.getByRole("heading", { name: "Rayuela" }),
    ).toBeVisible();
    await expect(page.getByText("Ubicación en estantería: CCAN-L-002")).toBeVisible();
    await expect(
      page.getByText(/Disponible para lectura presencial|Actualmente no disponible/).first(),
    ).toBeVisible();
  });
});
