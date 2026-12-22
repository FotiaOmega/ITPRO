import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

test("la politique de confidentialité couvre les informations obligatoires (RGPD art. 13)", async ({ page }) => {
  await page.goto("/confidentialite.html");
  const texte = (await page.locator("main").innerText()).toLowerCase();
  for (const attendu of [
    "Responsable du traitement", "Finalités", "Base légale", "Destinataires", "Cloudflare", "Brevo",
    "hors de l’Union européenne", "Durées de conservation", "Vos droits", "CNIL", "cookie"
  ]) expect(texte, attendu).toContain(attendu.toLowerCase());
});

test("elle nomme chaque sous-traitant, le transfert et les durées réelles par catégorie", async ({ page }) => {
  await page.goto("/confidentialite.html");
  const main = page.locator("main");
  await expect(main).toContainText("12 rue des Muguets, 68870 Bartenheim");
  await expect(page.locator("#sous-traitants")).toContainText("Cloudflare, Inc.");
  await expect(page.locator("#sous-traitants")).toContainText("Brevo");
  await expect(page.locator("#sous-traitants")).toContainText("OpenAI");
  await expect(page.locator("#sous-traitants")).toContainText("Google");
  for (const prestataire of ["Cloudflare", "OpenAI", "Brevo", "Google"]) await expect(page.locator("#transferts")).toContainText(prestataire);
  const durees = page.locator("#durees");
  for (const [categorie, duree] of [["Demande sans suite", "3 ans"], ["Dossier client", "3 ans"], ["Factures", "10 ans"], ["Demande en attente d’envoi", "7 jours"], ["Espace client", "90 jours"], ["Code de connexion", "10 minutes"], ["Session", "30 minutes"], ["Journaux techniques", "7 jours"], ["Journal d’envoi de Brevo", ""]]) {
    await expect(durees.locator("li", { hasText: categorie }), categorie).toHaveCount(1);
    await expect(durees.locator("li", { hasText: categorie }), categorie).toContainText(duree);
  }
});

test("elle documente Turnstile : quand il se charge, ce qu’il reçoit, ce que le serveur vérifie", async ({ page }) => {
  await page.goto("/confidentialite.html");
  const turnstile = page.locator("#turnstile");
  for (const attendu of ["adresse IP", "empreinte TLS", "User-Agent", "pas le contenu", "5 minutes", "une seule fois", "téléphone"]) await expect(turnstile).toContainText(attendu);
  await expect(turnstile.locator('a[href^="https://www.cloudflare.com/turnstile-privacy-policy"]')).toHaveCount(1);
});

test("elle explique comment exercer ses droits, sous quel délai et gratuitement", async ({ page }) => {
  await page.goto("/confidentialite.html");
  const droits = page.locator("#vos-droits");
  for (const attendu of ["accès", "rectification", "effacement", "limitation", "opposition", "portabilité", "un mois", "deux mois", "gratuit", "pièce d’identité", "CNIL"]) await expect(droits).toContainText(attendu);
  await expect(droits.locator('a[href="https://www.cnil.fr/fr/plaintes"]')).toHaveCount(1);
});

for (const [url, formulaire] of [["/", "#callback-form"], ["/", "#booking-form"], ["/pro.html", "#callback-form"], ["/pro.html", "#booking-form"]]) {
  test(`${url} ${formulaire} renvoie vers la politique de confidentialité`, async ({ page }) => {
    await page.goto(url);
    await expect(page.locator(`${formulaire} a[href="confidentialite.html"]`)).toHaveCount(1);
  });
}

test("chaque page publique donne accès à la politique de confidentialité", () => {
  const pages = readdirSync("site").filter(f => f.endsWith(".html") && f !== "confidentialite.html");
  const sans = pages.filter(f => !readFileSync(`site/${f}`, "utf8").includes('href="confidentialite.html"') && !readFileSync(`site/${f}`, "utf8").includes('href="/confidentialite.html"'));
  expect(sans).toEqual([]);
});

test("la page figure dans le sitemap", () => {
  expect(readFileSync("site/sitemap.xml", "utf8")).toContain("https://itpro68.com/confidentialite.html");
});
