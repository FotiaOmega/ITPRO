import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

const PAGES = ["/", "/pro.html", "/garantie.html", "/confidentialite.html", "/404.html"];

test.describe("menu mobile au clavier", () => {
  test.skip(({ isMobile }) => !isMobile, "Le bouton Menu n'existe qu'en affichage étroit.");
  for (const chemin of PAGES) {
    test(`${chemin} : Entrée ouvre, le focus va au premier lien, Échap ferme et rend le focus`, async ({ page }) => {
      await page.goto(chemin);
      const menu = page.locator("#burger-btn");
      await expect(menu).toHaveAttribute("role", "button");
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await menu.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#mobile-drawer")).toBeVisible();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator("#mobile-drawer a").first()).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.locator("#mobile-drawer")).toBeHidden();
      await expect(menu).toBeFocused();
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      expect(new URL(page.url()).hash).toBe("");
    });
  }
  test("la barre d'espace ouvre aussi le menu", async ({ page }) => {
    await page.goto("/garantie.html");
    await page.locator("#burger-btn").focus();
    await page.keyboard.press(" ");
    await expect(page.locator("#mobile-drawer")).toBeVisible();
  });
  test("chaque lien du menu mène à une page et une ancre existantes", async ({ page }) => {
    for (const chemin of PAGES) {
      await page.goto(chemin);
      const liens = await page.locator("#mobile-drawer a").evaluateAll(as => as.map(a => a.href));
      for (const href of liens) {
        const url = new URL(href);
        // L'espace client est un autre domaine (D-035) : le serveur local ne le sert pas, on vérifie seulement l'adresse.
        if (!href.startsWith("http://127.0.0.1:4173")) { expect(href).toBe("https://espace.itpro68.com/connexion"); continue; }
        const r = await page.request.get(url.pathname);
        expect(r.status(), `${chemin} → ${href}`).toBe(200);
        if (url.hash) expect(await r.text(), `${chemin} → ${href}`).toContain(`id="${url.hash.slice(1)}"`);
      }
    }
  });
});

test.describe("sans script", () => {
  test.use({ javaScriptEnabled: false });
  test.skip(({ isMobile }) => !isMobile, "Le bouton Menu n'existe qu'en affichage étroit.");
  test("le lien Menu affiche quand même la navigation", async ({ page }) => {
    await page.goto("/garantie.html");
    await expect(page.locator("#mobile-drawer")).toBeHidden();
    await page.locator("#burger-btn").click();
    await expect(page.locator("#mobile-drawer")).toBeVisible();
    await expect(page.locator("#mobile-drawer a", { hasText: "Questions fréquentes" })).toBeVisible();
  });
});

test("une adresse inconnue imbriquée affiche la page 404 avec ses styles et des liens valides", async ({ page }) => {
  const reponse = await page.goto("/dossier/sous-dossier/page-absente");
  expect(reponse.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const styles = await page.evaluate(() => [...document.styleSheets].filter(s => { try { return s.cssRules.length > 0; } catch { return false; } }).length);
  expect(styles).toBeGreaterThan(0);
  const liens = await page.locator("a[href^='/']").evaluateAll(as => as.map(a => new URL(a.href).pathname));
  expect(liens.length).toBeGreaterThan(3);
  for (const chemin of new Set(liens)) expect((await page.request.get(chemin)).status(), chemin).toBe(200);
});

test("hors-ligne.js reste publié pour désinstaller l'ancien service worker", async ({ request }) => {
  expect((await request.get("/hors-ligne.js")).status()).toBe(200);
});
