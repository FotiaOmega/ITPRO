import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

test("la page garantie explique la promesse, ses limites et ce qui reste dû", async ({ page }) => {
  await page.goto("/garantie.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Garantie ITPRO68");
  const corps = page.locator("main");
  await expect(corps).toContainText("la main-d’œuvre n’est pas facturée");
  await expect(corps).toContainText("Ce qui n’est pas couvert");
  await expect(corps).toContainText("Ce qui reste dû");
  await expect(corps).toContainText("Vos droits restent les mêmes");
});

test("la page garantie précise la zone offerte, les garanties légales, la rétractation et le médiateur", async ({ page }) => {
  await page.goto("/garantie.html");
  const corps = page.locator("main");
  await expect(corps).toContainText("15 km autour de Bartenheim");
  await expect(corps).toContainText("30 km pour les membres du Club");
  await expect(corps).toContainText("deux ans");
  await expect(corps.locator('a[href="conditions.html#garanties-legales"]')).toHaveCount(1);
  await expect(corps.locator('a[href="conditions.html#retractation"]')).toHaveCount(1);
  const mediation = page.locator("#mediation");
  await expect(mediation.getByRole("heading", { name: "Médiation de la consommation" })).toBeVisible();
  for (const attendu of ["gratuitement", "réclamation écrite", "Nom", "Site", "Adresse"]) await expect(mediation).toContainText(attendu);
});

test("la mention d'assurance reste masquée tant qu'elle n'est pas renseignée", async ({ page }) => {
  await page.goto("/garantie.html");
  await expect(page.locator("#assurance")).toBeHidden();
  await expect(page.locator("p[data-assurance]")).toBeHidden();
});

test("la mention d'assurance s'affiche quand le catalogue la renseigne", async ({ page }) => {
  await page.route("**/services.js*", async route => {
    const reponse = await route.fetch();
    const corps = (await reponse.text()).replace('"assurance": ""', '"assurance": "Assureur Test, contrat 000"');
    await route.fulfill({ response: reponse, body: corps });
  });
  await page.goto("/garantie.html");
  await expect(page.locator("#assurance")).toBeVisible();
  await expect(page.locator("main")).toContainText("Assureur Test, contrat 000");
});

test("l'accueil renvoie vers la garantie et le pied de page aussi", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".guarantee-badge a[href='garantie.html']")).toBeVisible();
  await expect(page.locator("footer a[href='garantie.html']")).toBeVisible();
});

test("la section témoignages est masquée sans avis réel, aucun faux avis", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#avis")).toBeHidden();
  await expect(page.locator("#avis-liste figure")).toHaveCount(0);
  await expect(page.locator('script[type="application/ld+json"]').first()).not.toContainText("aggregateRating");
});

test("la section témoignages s'affiche avec un avis saisi dans le catalogue", async ({ page }) => {
  await page.route("**/services.js*", async route => {
    const reponse = await route.fetch();
    const corps = (await reponse.text()).replace('"reviews": []', '"reviews": [{"prenom": "Marie", "commune": "Sierentz", "texte": "Avis de test."}]');
    await route.fulfill({ response: reponse, body: corps });
  });
  await page.goto("/");
  await expect(page.locator("#avis")).toBeVisible();
  await expect(page.locator("#avis-liste figure")).toHaveCount(1);
  await expect(page.locator("#avis-liste")).toContainText("Avis de test.");
  await expect(page.locator("#avis-liste")).toContainText("Marie, Sierentz");
});

test("le lien d'avis Google vient du catalogue", async ({ page }) => {
  await page.goto("/");
  const lien = page.locator("a.google-review-link").first();
  await expect(lien).toHaveAttribute("href", /^https:\/\/share\.google\//);
  await expect(lien).toHaveText("Laisser un avis sur Google");
});
