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
  const ligne = page.locator("#summary-member-line");
  await expect(ligne).toBeHidden();
  // wifi (65 €) à Mulhouse : total non-membre 75 € ; prix membre = 65 × 0,70 = 46 €, déplacement offert.
  await page.locator('.srv-check[data-id="wifi"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Mulhouse"]').click();
  await expect(page.locator("#summary-grand-total")).toHaveText("75 €");
  await expect(ligne).toBeVisible();
  await expect(page.locator("#summary-member-val")).toHaveText("46 €");
});

test("le prix membre disparaît quand la prestation est sur devis", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="diagnostic"]').check();
  await expect(page.locator("#summary-member-line")).toBeHidden();
});
