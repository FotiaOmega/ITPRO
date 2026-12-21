// Tests de caractérisation (S-02) : figent les totaux affichés par le simulateur avant refonte.
// S-08 : plus aucun pack n'est pré-coché (constat R13) ; les totaux ci-dessous en tiennent compte.
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

async function simuler(page, url, ids, ville, choix) {
  await page.goto(url);
  for (const id of ids) await page.locator(`.srv-check[data-id="${id}"]`).check();
  if (ville) {
    await page.locator("#to-step-2").click();
    await page.locator(`.quick-city[data-nom="${ville}"]`).click();
  }
  if (choix) await page.locator(`input[name=tourChoice][value=${choix}]`).check();
  return {
    coches: await page.locator(".srv-check:checked").evaluateAll(l => l.map(e => e.dataset.id)),
    total: (await page.locator("#summary-grand-total").textContent()).trim()
  };
}

const cas = [
  // [page, packs cochés, ville, choix tournée, packs attendus, total attendu]
  ["/", ["wifi"], null, null, ["wifi"], "65 € + trajet"],
  ["/", ["wifi"], "Bartenheim", null, ["wifi"], "65 €"],
  ["/", ["wifi"], "Sierentz", null, ["wifi"], "65 €"],
  ["/", ["wifi"], "Mulhouse", null, ["wifi"], "75 €"],
  ["/", ["wifi"], "Belfort", null, ["wifi"], "80 €"],
  ["/", ["wifi"], "Belfort", "urgent", ["wifi"], "100 €"],
  ["/", ["wifi"], "Strasbourg", null, ["wifi"], "85 €"],
  ["/", ["wifi"], "Strasbourg", "urgent", ["wifi"], "110 €"],
  ["/", ["distance"], null, null, ["distance"], "35 €"],
  ["/", ["diagnostic"], "Bartenheim", null, ["diagnostic"], "Sur devis"],
  ["/", ["diagnostic"], "Mulhouse", null, ["diagnostic"], "Sur devis (+10 € de trajet)"],
  ["/", ["senior", "wifi", "sauvegarde"], "Saint-Louis", null, ["senior", "wifi", "sauvegarde"], "185 €"],
  ["/", ["wifi", "diagnostic"], null, null, ["diagnostic"], "Sur devis + trajet"],
  ["/pro.html", ["demi_journee"], "Mulhouse", null, ["demi_journee"], "305 €"],
  ["/pro.html", ["pro_sur_mesure"], "Belfort", null, ["pro_sur_mesure"], "Sur devis (+15 € de trajet)"]
];

for (const [url, ids, ville, choix, coches, total] of cas) {
  test(`${url} ${ids.join("+")} ${ville || "sans commune"} ${choix || ""} → ${total}`, async ({ page }) => {
    const r = await simuler(page, url, ids, ville, choix);
    expect(r.coches.sort()).toEqual([...coches].sort());
    expect(r.total).toBe(total);
  });
}

async function verifierMentionEstimation(recapitulatif) {
  await expect(recapitulatif).toBeVisible();
  await expect(recapitulatif).toContainText("Estimation indicative et non contractuelle", { useInnerText: true });
  await expect(recapitulatif).toContainText("à valider et peut être recalculé côté serveur", { useInnerText: true });
}

for (const [url, pack, total] of [
  ["/", "wifi", "75 €"],
  ["/pro.html", "demi_journee", "305 €"]
]) {
  test(`${url} : l'estimation non contractuelle reste visible jusqu'au récapitulatif final`, async ({ page }) => {
    const simulation = await simuler(page, url, [pack], "Mulhouse");
    expect(simulation.total).toBe(total);
    await verifierMentionEstimation(page.locator(".summary-card .summary-note"));

    await page.locator("#to-step-3").click();
    const recapitulatif = page.locator("#final-summary");
    await verifierMentionEstimation(recapitulatif);
    await expect(recapitulatif).toContainText(total, { useInnerText: true });
    const lien = await page.locator("#direct-email-link").getAttribute("href");
    const message = new URL(lien).searchParams.get("body");
    expect(message).toContain("Estimation indicative et non contractuelle");
    expect(message).toContain("recalculé côté serveur");
  });
}

test("cocher le diagnostic retire les packs incompatibles et l'annonce", async ({ page }) => {
  await simuler(page, "/", ["wifi", "diagnostic"]);
  await expect(page.locator("#conflict-notice")).toContainText("remplace automatiquement");
});

for (const url of ["/", "/pro.html"]) {
  test(`${url} : aucun pack payant n'est coché sans action du visiteur`, async ({ page }) => {
    await page.goto(url);
    await expect(page.locator(".srv-check:checked")).toHaveCount(0);
    await expect(page.locator("#summary-grand-total")).toHaveText("—");
  });
}

test("un lien ?pack= présélectionne uniquement le pack demandé", async ({ page }) => {
  await page.goto("/?pack=nettoyage#simulateur");
  expect(await page.locator(".srv-check:checked").evaluateAll(l => l.map(e => e.dataset.id))).toEqual(["nettoyage"]);
});
