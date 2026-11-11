import { expect, test } from "@playwright/test";

// Credenciales de desarrollo definidas en .env.local (ver README).
const ADMIN_USER = "admin";
const ADMIN_PASSWORD = "ccva2026";
const TEST_TITLE = `Libro de prueba E2E ${Date.now()}`;

test.describe("panel de gestión", () => {
  test("protege las rutas del panel", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("login, alta con ISBN, disponibilidad y baja", async ({ page }) => {
    await page.route("**/api/isbn/**", (route) =>
      route.fulfill({
        json: {
          isbn: "9780306406157",
          title: TEST_TITLE,
          authors: ["Autora, Ana"],
          year: 2001,
          description: "Descripción de prueba para el flujo e2e.",
          source: "google",
        },
      }),
    );

    await page.goto("/admin/login");
    await page.getByLabel("Usuario").fill(ADMIN_USER);
    await page.getByLabel("Contraseña").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page.getByRole("heading", { name: "Panel" })).toBeVisible();

    await page.goto("/admin/items/new");

    await page.getByLabel("ISBN").fill("9780306406157");
    await page.getByRole("button", { name: "Buscar" }).click();
    await expect(page.getByLabel("Título")).toHaveValue(TEST_TITLE);
    await expect(page.getByLabel(/Autor/)).toHaveValue("Autora, Ana");

    await page.getByLabel("Categoría").click();
    await page.getByRole("option", { name: "Narrativa" }).click();

    await page.setInputFiles(
      'input[type="file"]',
      "src/tests/e2e/fixtures/cover.png",
    );
    await expect(page.getByText("Portada actualizada")).toBeVisible();

    await page.getByRole("button", { name: "Agregar ejemplar" }).click();
    await expect(page).toHaveURL(/\/admin\/items$/);
    await expect(page.getByText("Ejemplar agregado")).toBeVisible();

    await page
      .getByRole("textbox", { name: "Buscar ejemplares" })
      .fill(TEST_TITLE);
    await page.getByRole("button", { name: "Buscar" }).click();

    const row = page.locator("tbody tr", { hasText: TEST_TITLE });
    await expect(row).toBeVisible();
    await expect(row.getByText(/CCAN-L-\d+/)).toBeVisible();

    await row.getByRole("switch").click();
    await expect(page.getByText("Marcado como no disponible")).toBeVisible();

    await row
      .getByRole("button", { name: `Eliminar ${TEST_TITLE}` })
      .click();
    await page.getByRole("button", { name: "Eliminar", exact: true }).click();
    await expect(page.getByText("Ejemplar eliminado")).toBeVisible();
    await expect(
      page.getByText("No hay ejemplares que coincidan con la búsqueda."),
    ).toBeVisible();
    await expect(
      page.locator("tbody tr", { hasText: TEST_TITLE }),
    ).toHaveCount(0);
  });
});
