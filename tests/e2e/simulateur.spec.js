// Tests de caractérisation (S-02) : figent les totaux affichés par le simulateur avant refonte.
// Note : le pack « nettoyage » est pré-coché dans index.html (constat R13, docs/ROADMAP.md).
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
  ["/", ["wifi"], null, null, ["wifi", "nettoyage"], "140 € + trajet"],
  ["/", ["wifi"], "Bartenheim", null, ["wifi", "nettoyage"], "140 €"],
  ["/", ["wifi"], "Sierentz", null, ["wifi", "nettoyage"], "140 €"],
  ["/", ["wifi"], "Mulhouse", null, ["wifi", "nettoyage"], "150 €"],
  ["/", ["wifi"], "Belfort", null, ["wifi", "nettoyage"], "155 €"],
  ["/", ["wifi"], "Belfort", "urgent", ["wifi", "nettoyage"], "175 €"],
  ["/", ["wifi"], "Strasbourg", null, ["wifi", "nettoyage"], "160 €"],
  ["/", ["wifi"], "Strasbourg", "urgent", ["wifi", "nettoyage"], "185 €"],
  ["/", ["distance"], null, null, ["distance", "nettoyage"], "110 € + trajet"],
  ["/", ["diagnostic"], "Bartenheim", null, ["diagnostic"], "Sur devis"],
  ["/", ["diagnostic"], "Mulhouse", null, ["diagnostic"], "Sur devis (+10 € de trajet)"],
  ["/", ["senior", "wifi", "sauvegarde"], "Saint-Louis", null, ["senior", "wifi", "sauvegarde", "nettoyage"], "260 €"],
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

test("cocher le diagnostic retire les packs incompatibles et l'annonce", async ({ page }) => {
  await simuler(page, "/", ["wifi", "diagnostic"]);
  await expect(page.locator("#conflict-notice")).toContainText("remplace automatiquement");
});

test("aucune prestation cochée affiche un tiret", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="nettoyage"]').uncheck();
  await expect(page.locator("#summary-grand-total")).toHaveText("—");
});
