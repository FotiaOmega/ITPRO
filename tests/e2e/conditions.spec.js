// Conditions, mentions légales et informations données au moment de la collecte (lot 3, D-040).
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SITE = "http://127.0.0.1:4173";
test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith(SITE), route => route.fulfill({ status: 204, body: "" }));
});

/** Remplace une valeur du catalogue comme le ferait « npm run generer », sans modifier les pages. */
async function catalogueAvec(page, cle, valeur) {
  await page.route("**/services.js*", async route => {
    const reponse = await route.fetch();
    const corps = (await reponse.text()).replace(new RegExp(`"${cle}": "[^"]*"`), `"${cle}": ${JSON.stringify(valeur)}`);
    expect(corps).toContain(valeur);
    await route.fulfill({ response: reponse, body: corps });
  });
}

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("les mentions légales et les conditions s’ouvrent depuis le pied de page", async ({ page }) => {
    await page.goto("/");
    await page.locator("footer").getByRole("link", { name: "Conditions", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Conditions générales et mentions légales");
    const mentions = page.locator("#mentions-legales");
    for (const attendu of ["Guillaume Kienlen", "12 rue des Muguets, 68870 Bartenheim", "109 602 565 00011", "62.02A", "TVA non applicable, art. 293 B du CGI", "Cloudflare, Inc.", "directeur de la publication"]) await expect(mentions).toContainText(attendu);
  });
});

test("les conditions traitent chaque cas : particuliers, rétractation, Club, professionnels, médiation", async ({ page }) => {
  await page.goto("/conditions.html");
  for (const [ancre, attendu] of [
    ["particuliers", "c’est ce devis qui m’engage"],
    ["paiement", "sept jours"],
    ["retractation", "quatorze jours"],
    ["intervention-anticipee", "Je demande que l’intervention commence avant la fin du délai de rétractation"],
    ["garanties-legales", "garantie légale de conformité"],
    ["mediation", "médiateur de la consommation"],
    ["club", "sans engagement"],
    ["professionnels", "trente jours"]
  ]) {
    await expect(page.locator(`#${ancre}`), ancre).toBeVisible();
    await expect(page.locator(`#${ancre}`), ancre).toContainText(attendu);
    await expect(page.locator(`main a[href="#${ancre}"]`).first(), ancre).toBeVisible();
  }
});

test("la garantie légale est dans un encadré, comme la loi le demande", async ({ page }) => {
  await page.goto("/conditions.html");
  const bords = await page.locator("#encadre-garantie-legale").evaluate(e => {
    const s = getComputedStyle(e);
    return ["Top", "Right", "Bottom", "Left"].map(c => s[`border${c}Style`] === "solid" && parseFloat(s[`border${c}Width`]) > 0 && s[`border${c}Color`]);
  });
  expect(bords.every(Boolean)).toBe(true);
  expect(new Set(bords).size).toBe(1);
});

test("changer la mention de TVA, l’hébergeur ou le médiateur dans le catalogue suffit", async ({ page }) => {
  await catalogueAvec(page, "mentionTva", "MENTION DE TEST");
  await page.goto("/pro.html");
  await expect(page.locator("footer")).toContainText("MENTION DE TEST");
  await expect(page.locator(".summary-card .summary-note")).toContainText("MENTION DE TEST");
  await expect(page.locator("body")).not.toContainText("293 B");
  await page.unroute("**/services.js*");
  await catalogueAvec(page, "mediateurNom", "Médiateur de test");
  for (const url of ["/conditions.html", "/garantie.html"]) {
    await page.goto(url);
    await expect(page.locator("#mediation-coordonnees")).toContainText("Médiateur de test");
  }
});

for (const [url, pack] of [["/", "wifi"], ["/pro.html", "demi_journee"]]) {
  test(`${url} : l’impression et le PDF du pré-devis portent la mention de TVA du catalogue`, async ({ page }) => {
    await catalogueAvec(page, "mentionTva", "MENTION DE TEST");
    await page.addInitScript(() => { window.print = () => { window.feuilleImprimee = document.getElementById("print-sheet").textContent; }; });
    await page.goto(url);
    await page.locator(`.srv-check[data-id="${pack}"]`).check();
    await page.locator("#to-step-2").click();
    await page.locator('.quick-city[data-nom="Bartenheim"]').click();
    await page.locator("#to-step-3").click();
    await page.locator("#print-quote").click();
    const feuille = await page.evaluate(() => window.feuilleImprimee);
    expect(feuille).toContain("MENTION DE TEST.");
    expect(feuille).not.toContain("293 B");
    const telechargement = page.waitForEvent("download");
    await page.locator("#btn-download-pdf").click();
    const pdf = readFileSync(await (await telechargement).path(), "latin1");
    expect(pdf).toContain("MENTION DE TEST.");
    expect(pdf).toContain("Guillaume Kienlen \\(EI\\)");
    expect(pdf).not.toContain("293 B");
  });
}

for (const url of ["/", "/pro.html"]) {
  for (const [formulaire, finalite] of [["#callback-form", "vous rappeler"], ["#booking-form", "établir le devis et organiser l’intervention"]]) {
    test(`${url} ${formulaire} : qui collecte, pourquoi, combien de temps et quels droits`, async ({ page }) => {
      await page.goto(url);
      if (formulaire === "#booking-form") {
        await page.locator(`.srv-check[data-id="${url === "/" ? "wifi" : "demi_journee"}"]`).check();
        await page.locator("#to-step-2").click();
        await page.locator('.quick-city[data-nom="Bartenheim"]').click();
        await page.locator("#to-step-3").click();
      }
      const note = page.locator(`${formulaire} .collecte`);
      await expect(note).toBeVisible();
      for (const attendu of ["Guillaume Kienlen", finalite, "3 ans", "accéder", "corriger", "effacer"]) await expect(note).toContainText(attendu);
      await expect(note.locator('a[href="confidentialite.html"]')).toHaveCount(1);
      for (const champ of await page.locator(`${formulaire} [required]`).all()) {
        const id = await champ.getAttribute("id");
        await expect(page.locator(`${formulaire} label[for="${id}"]`), id).toContainText("*");
      }
    });
  }
}

test("particuliers : la rétractation et la demande d’intervention anticipée sont annoncées avant l’envoi", async ({ page }) => {
  await page.goto("/");
  await page.locator('.srv-check[data-id="wifi"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Bartenheim"]').click();
  await page.locator("#to-step-3").click();
  const info = page.locator("#booking-form .retractation");
  await expect(info).toBeVisible();
  for (const attendu of ["ne vous engage pas", "14 jours", "demande expresse"]) await expect(info).toContainText(attendu);
  await expect(info.locator('a[href="conditions.html#intervention-anticipee"]')).toHaveCount(1);
  // Lue avant le bouton : elle le précède dans la page.
  expect(await info.evaluate(e => !!(e.compareDocumentPosition(document.getElementById("submit-rdv-btn")) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(page.locator('#club a[href="conditions.html#club"]')).toBeVisible();
  await page.goto("/premiere-visite.html");
  await expect(page.locator('main a[href="conditions.html#retractation"]')).toBeVisible();
});

test("professionnels : les conditions et le cas des petites entreprises sont annoncés avant l’envoi", async ({ page }) => {
  await page.goto("/pro.html");
  await page.locator('.srv-check[data-id="demi_journee"]').check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Bartenheim"]').click();
  await page.locator("#to-step-3").click();
  const info = page.locator("#booking-form .retractation");
  await expect(info).toBeVisible();
  for (const attendu of ["ne vous engage pas", "cinq salariés", "14 jours"]) await expect(info).toContainText(attendu);
  await expect(info.locator('a[href="conditions.html#professionnels"]')).toHaveCount(1);
  await expect(page.locator('#infogerance a[href="conditions.html#professionnels"]')).toBeVisible();
});
