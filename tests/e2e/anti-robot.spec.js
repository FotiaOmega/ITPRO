import { expect, test } from "@playwright/test";

// Vérification anti-robot Turnstile (D-030) : le script de Cloudflare est simulé, aucun accès réseau.
const FAUX_TURNSTILE = `
  window.__rendus = []; window.__resets = 0;
  window.turnstile = {
    render(zone, options) { window.__rendus.push(options); setTimeout(() => options.callback("jeton-test"), 50); return "w" + window.__rendus.length; },
    reset() { window.__resets++; }
  };`;

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => {
    if (route.request().url().startsWith("https://challenges.cloudflare.com/turnstile/v0/api.js")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: FAUX_TURNSTILE });
    }
    return route.fulfill({ status: 204, body: "" });
  });
});

test("le script anti-robot n'est chargé qu'au premier usage d'un formulaire", async ({ page }) => {
  const chargements = [];
  page.on("request", r => { if (r.url().includes("challenges.cloudflare.com")) chargements.push(r.url()); });
  await page.goto("/");
  await page.waitForTimeout(300);
  expect(chargements).toEqual([]);
  await page.locator("#callback-name").focus();
  await expect.poll(() => chargements.length).toBe(1);
  expect(chargements[0]).toContain("render=explicit");
});

for (const [chemin, formulaire] of [["/", "rappel-itpro68"], ["/pro.html", "rappel-pro-itpro68"]]) {
  test(`${chemin} : la demande de rappel joint le jeton, puis le widget est réinitialisé`, async ({ page }) => {
    await page.goto(chemin);
    await page.locator("#callback-name").fill("Jean");
    await page.locator("#callback-phone").fill("06 12 34 56 78");
    const envoi = page.waitForRequest(r => r.url().endsWith("/envoyer") && r.method() === "POST");
    await page.locator("#callback-form button[type=submit]").click();
    const corps = new URLSearchParams((await envoi).postData());
    expect(corps.get("cf-turnstile-response")).toBe("jeton-test");
    await expect(page.locator("#callback-result")).toContainText("Demande transmise");
    const rendus = await page.evaluate(() => window.__rendus.map(o => ({ action: o.action, appearance: o.appearance, sitekey: o.sitekey })));
    expect(rendus).toEqual([{ action: formulaire, appearance: "interaction-only", sitekey: expect.stringMatching(/^0x/) }]);
    expect(await page.evaluate(() => window.__resets)).toBe(1);
  });
}

/** Comme le Worker : une demande sans jeton est refusée. */
const refuserSansJeton = page => page.route("**/envoyer", route => {
  const jeton = new URLSearchParams(route.request().postData()).get("cf-turnstile-response");
  return route.fulfill({ status: jeton ? 200 : 403, contentType: "application/json", body: JSON.stringify({ ok: Boolean(jeton) }) });
});
const SCRIPT = { status: 200, contentType: "text/javascript", body: FAUX_TURNSTILE };

test("script anti-robot sans réponse : le formulaire se libère en 10 secondes, et un nouvel essai aboutit dès qu'il arrive", async ({ page }) => {
  await page.clock.install();
  await refuserSansJeton(page);
  let enAttente;
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", route => { enAttente = route; });
  await page.goto("/");
  await page.locator("#callback-name").fill("Jean");
  await page.locator("#callback-phone").fill("06 12 34 56 78");
  const bouton = page.locator("#callback-form button[type=submit]");
  await bouton.click();
  await expect(bouton).toBeDisabled();
  await page.clock.runFor(10_000);
  await expect(page.locator("#callback-result")).toContainText("Envoi non confirmé");
  await expect(bouton).toBeEnabled();
  await expect(page.locator("#callback-name")).toHaveValue("Jean");

  await enAttente.fulfill(SCRIPT);
  await expect.poll(() => page.evaluate(() => typeof window.turnstile)).toBe("object");
  await bouton.click();
  await expect.poll(() => page.evaluate(() => window.__rendus.length)).toBe(1);
  await page.clock.runFor(100);
  await expect(page.locator("#callback-result")).toContainText("Demande transmise");
});

test("script anti-robot en échec : l'essai suivant le redemande sans recharger la page", async ({ page }) => {
  await refuserSansJeton(page);
  let chargements = 0;
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", route => (++chargements === 1 ? route.abort() : route.fulfill(SCRIPT)));
  await page.goto("/pro.html");
  await page.locator("#callback-name").fill("Jean");
  await expect.poll(() => chargements).toBe(1);
  await page.locator("#callback-phone").fill("06 12 34 56 78");
  await page.locator("#callback-form button[type=submit]").click();
  await expect(page.locator("#callback-result")).toContainText("Demande transmise");
  expect(chargements).toBe(2);
});
