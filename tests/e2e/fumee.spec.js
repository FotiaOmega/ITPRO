import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const pages = readdirSync("site").filter(f => f.endsWith(".html"));
const adresse = page => (page === "index.html" ? "/" : `/${page.replace(/\.html$/, "")}`);

// Les services externes (geo.api.gouv.fr…) sont simulés : les tests ne dépendent pas du réseau.
test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

for (const fichier of pages) {
  test(`${fichier} se charge sans erreur ni violation CSP`, async ({ page }) => {
    const erreurs = [];
    page.on("pageerror", e => erreurs.push(`exception : ${e.message}`));
    page.on("console", m => { if (m.type() === "error") erreurs.push(`console : ${m.text()}`); });
    const reponse = await page.goto(adresse(fichier), { waitUntil: "load" });
    expect(reponse.status()).toBe(200);
    expect(reponse.headers()["content-security-policy"]).toContain("default-src 'self'");
    expect(reponse.headers()["strict-transport-security"]).toBe("max-age=31536000");
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(erreurs).toEqual([]);
    await expect(page.locator('a[href*="A_CONFIGURER"]')).toHaveCount(0);
  });
}

test("les redirections 301 de netlify.toml sont appliquées", async ({ request }) => {
  const r = await request.get("/entreprises", { maxRedirects: 0 });
  expect(r.status()).toBe(301);
  expect(r.headers().location).toBe("/pro");
});

test("une page inconnue renvoie la page 404", async ({ request }) => {
  const r = await request.get("/page-inexistante");
  expect(r.status()).toBe(404);
  expect(await r.text()).toContain("<h1");
});

test("les fichiers privés ne sont pas servis", async ({ request }) => {
  for (const chemin of ["/CLAUDE.md", "/docs/ROADMAP.md", "/package.json", "/netlify.toml"]) {
    expect((await request.get(chemin)).status(), chemin).toBe(404);
  }
});
