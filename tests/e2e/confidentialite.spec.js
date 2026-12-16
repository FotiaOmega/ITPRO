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
