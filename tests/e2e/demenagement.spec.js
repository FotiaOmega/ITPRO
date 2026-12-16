import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

test("le pack Déménagement Numérique s'ajoute au devis à 89 € + trajet", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="demenagement"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Bartenheim"]').click();
  await expect(page.locator("#summary-grand-total")).toHaveText("89 €"); // Bartenheim : déplacement offert
});
