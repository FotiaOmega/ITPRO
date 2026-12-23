import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Adresses publiques sans « .html » (D-042). Le serveur local applique les redirections publiées sur Cloudflare.
const LOCAL = "http://127.0.0.1:4173";
const pages = readdirSync("site").filter(f => f.endsWith(".html") && f !== "404.html");
const adresse = page => (page === "index.html" ? "/" : `/${page.replace(/\.html$/, "")}`);
const sansSuivre = { maxRedirects: 0 };

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith(LOCAL), route => route.fulfill({ status: 204, body: "" }));
});

test("chaque lien interne de chaque page mène directement à sa destination", async ({ page, request }) => {
  const liens = new Map();
  for (const chemin of [...pages.map(adresse), "/adresse/absente"]) {
    await page.goto(chemin, { waitUntil: "domcontentloaded" });
    for (const href of await page.locator("a[href]:not([href^='#'])").evaluateAll(as => as.map(a => a.href))) {
      if (href.startsWith(LOCAL)) liens.set(href.split("#")[0], chemin);
    }
  }
  expect(liens.size).toBeGreaterThan(pages.length);
  for (const [href, depuis] of liens) expect((await request.get(href, sansSuivre)).status(), `${depuis} : ${href}`).toBe(200);
});

test("chaque adresse du plan du site répond directement", async ({ request }) => {
  const plan = [...readFileSync("site/sitemap.xml", "utf8").matchAll(/<loc>https:\/\/itpro68\.com([^<]+)<\/loc>/g)].map(m => m[1]);
  expect(plan.length).toBeGreaterThan(20);
  for (const chemin of plan) expect((await request.get(chemin, sansSuivre)).status(), chemin).toBe(200);
});

test("chaque ancienne adresse en .html mène à la page en une seule redirection permanente, paramètres compris", async ({ request }) => {
  for (const page of pages) {
    const r = await request.get(`/${page}?commune=Rixheim&pack=famille`, sansSuivre);
    expect([r.status(), r.headers().location], page).toEqual([301, `${adresse(page)}?commune=Rixheim&pack=famille`]);
    expect((await request.get(r.headers().location, sansSuivre)).status(), page).toBe(200);
  }
});

// Avec « .html », ces liens rechargeaient la page. Ils mènent maintenant à une section de la page déjà ouverte.
for (const [chemin, section] of [["/conditions", "retractation"], ["/garantie", "mediation"]]) {
  test(`${chemin} : dans les mentions légales, le lien vers une section de la page ferme la fenêtre et montre la section`, async ({ page }) => {
    await page.goto(chemin);
    await page.locator("#open-legal").click();
    await page.locator(`#legal-modal a[href="${chemin}#${section}"]`).click();
    await expect(page.locator("#legal-modal")).toBeHidden();
    await expect(page.locator(`#${section}`)).toBeInViewport();
    await expect(page).toHaveURL(`${LOCAL}${chemin}#${section}`);
  });
}

test.describe("liens fabriqués par les scripts", () => {
  let redirections;
  test.beforeEach(({ page }) => {
    redirections = [];
    page.on("response", r => { if (r.status() >= 300 && r.status() < 400) redirections.push(r.url()); });
  });

  for (const accueil of ["/", "/pro"]) {
    test(`${accueil} : la recherche ouvre la fiche sans redirection`, async ({ page }) => {
      await page.goto(accueil);
      await page.locator(".help-search input").fill("Mon imprimante n’imprime plus");
      await page.locator(".help-search button").click();
      await expect(page).toHaveURL(`${LOCAL}/aide-informatique#imprimante`);
      await expect(page.locator("#imprimante")).toBeVisible();
      expect(redirections).toEqual([]);
    });
  }

  test("le guide de l'accueil propose la page d'aide sans redirection", async ({ page }) => {
    await page.goto("/");
    await page.locator("#symptom").selectOption({ label: "Imprimante bloquée" });
    await page.locator("#advice-link").click();
    await expect(page).toHaveURL(`${LOCAL}/imprimante`);
    expect(redirections).toEqual([]);
  });
});
