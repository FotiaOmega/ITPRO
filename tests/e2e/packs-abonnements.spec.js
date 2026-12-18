import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

test("la section Club annonce l'abonnement et la remise membre", async ({ page }) => {
  await page.goto("/");
  const club = page.locator("#club");
  await expect(club).toContainText("19 € par mois");
  await expect(club).toContainText("sans engagement");
  await expect(club.getByRole("link", { name: /Être rappelé pour le Club/ })).toHaveAttribute("href", "#rappel");
});

test("le simulateur affiche le prix membre à −30 %, déplacement offert", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#summary-member-line")).toBeHidden();
  await page.locator('.srv-check[data-id="wifi"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Mulhouse"]').click();
  await expect(page.locator("#summary-grand-total")).toHaveText("75 €");
  await expect(page.locator("#summary-member-line")).toBeVisible();
  await expect(page.locator("#summary-member-val")).toHaveText("46 €"); // 65 × 0,70
});

test("le Club offre le déplacement jusqu'à 30 km, partout pareil sur l'accueil", async ({ page }) => {
  await page.goto("/");
  const club = page.locator("#club");
  await expect(club).toContainText("jusqu’à 30 km");
  await expect(page.locator("body")).not.toContainText("même au-delà de 15 km");
  await expect(page.locator("#zones")).toContainText("Membres du Club : déplacement offert jusqu’à 30 km");
  await expect(page.locator("#summary-member-line")).toContainText("jusqu’à 30 km");
});

test("en tournée (Belfort, bien au-delà de 30 km), le prix membre garde le déplacement au tarif normal", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="wifi"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Belfort"]').click();
  await expect(page.locator("#summary-grand-total")).toHaveText("80 €"); // 65 + 15 de tournée
  await expect(page.locator("#summary-member-val")).toHaveText("61 €"); // 46 + 15 de tournée, non offerte
});

test("cours particulier (1 h) à 40 € + trajet, et prix membre 28 €", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="cours"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Mulhouse"]').click();
  await expect(page.locator("#summary-grand-total")).toHaveText("50 €"); // 40 + 10
  await expect(page.locator("#summary-member-val")).toHaveText("28 €"); // 40 × 0,70
});

test("le carnet de 5 cours est proposé à 170 €", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('.srv-check[data-id="cours_carnet"]')).toHaveAttribute("data-price", "170");
});

test("la page Entreprises présente l'infogérance mensuelle", async ({ page }) => {
  await page.goto("/pro.html");
  const sec = page.locator("#infogerance");
  await expect(sec).toContainText("59 € par mois");
  await expect(sec).toContainText("119 € par mois");
});

test("le prix membre disparaît quand la prestation est sur devis", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="diagnostic"]').check();
  await expect(page.locator("#summary-member-line")).toBeHidden();
});
