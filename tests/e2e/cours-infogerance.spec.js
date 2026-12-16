import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

test("le cours particulier (1 h) s'ajoute au devis à 40 € + trajet", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="cours"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Mulhouse"]').click();
  await expect(page.locator("#summary-grand-total")).toHaveText("50 €"); // 40 + 10 (Mulhouse)
});

test("le carnet de 5 cours est proposé à 170 €", async ({ page }) => {
  await page.goto("/");
  const carnet = page.locator('.srv-check[data-id="cours_carnet"]');
  await expect(carnet).toHaveAttribute("data-price", "170");
  await carnet.check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Bartenheim"]').click();
  await expect(page.locator("#summary-grand-total")).toHaveText("170 €"); // Bartenheim : déplacement offert
});

test("la page Entreprises présente l'infogérance mensuelle", async ({ page }) => {
  await page.goto("/pro.html");
  const sec = page.locator("#infogerance");
  await expect(sec).toContainText("59 € par mois");
  await expect(sec).toContainText("119 € par mois");
  await expect(sec.getByRole("link", { name: /Être rappelé pour l'infogérance/ })).toHaveAttribute("href", "#rappel");
});
