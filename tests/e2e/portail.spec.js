import { existsSync, readFileSync } from "node:fs";
import { extname } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { parse } from "smol-toml";
import worker from "../../worker/index.js";
import { adresse, espaceEnMemoire, origine } from "../aide-espace.js";

// Portail client (D-035) : la page construite par `npm run build:cloudflare` et le code du Worker, reliés en mémoire.
// Le navigateur croit visiter https://espace.itpro68.com ; toute autre adresse est coupée.
const DOSSIER = "dist-cloudflare";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const entetes = parse(readFileSync("netlify.toml", "utf8")).headers.find(h => h.for === "/*").values;
const FAUX_TURNSTILE = "window.turnstile = { render(zone, options) { options.callback('ok'); return 'w'; }, reset() {} };";

/** Comme la liaison ASSETS de Cloudflare : les fichiers publiés, avec les en-têtes communs de netlify.toml. */
const ASSETS = {
  async fetch(requete) {
    const { pathname } = new URL(requete.url);
    const fichier = DOSSIER + (pathname.endsWith("/") ? pathname + "index.html" : pathname);
    const trouve = existsSync(fichier);
    return new Response(readFileSync(trouve ? fichier : DOSSIER + "/404.html"), {
      status: trouve ? 200 : 404, headers: { ...entetes, "Content-Type": TYPES[extname(trouve ? fichier : ".html")] ?? "text/plain" }
    });
  }
};

const fetchDorigine = globalThis.fetch;
let portail;
test.beforeAll(() => {
  if (!existsSync(DOSSIER + "/portail/index.html")) throw new Error("Page du portail absente : lancer d'abord npm run build:cloudflare.");
});
test.beforeEach(async ({ context }) => {
  portail = await espaceEnMemoire();
  globalThis.fetch = portail.services;
  let politique;
  await context.route("**/*", async route => {
    const requete = route.request();
    const url = requete.url();
    if (url.startsWith("https://challenges.cloudflare.com/turnstile/v0/api.js")) return route.fulfill({ contentType: "text/javascript", body: FAUX_TURNSTILE });
    if (!url.startsWith(origine + "/")) return route.abort();
    const cookie = (await context.cookies(url)).map(c => `${c.name}=${c.value}`).join("; ");
    const envoi = { ...requete.headers(), cookie, "cf-connecting-ip": "192.0.2.1" };
    // Norme Fetch, suivie par Safari mais pas par Chromium : une page en « no-referrer » cache son origine dans ses envois.
    if (requete.method() === "POST" && politique === "no-referrer") envoi.origin = "null";
    const reponse = await worker.fetch(new Request(url, { method: requete.method(), body: requete.postData() ?? undefined, headers: envoi }), { ...portail.env, ASSETS });
    const headers = Object.fromEntries(reponse.headers);
    if (requete.isNavigationRequest()) politique = headers["referrer-policy"];
    if (headers["set-cookie"]) headers["set-cookie"] = reponse.headers.getSetCookie().join("\n");
    return route.fulfill({ status: reponse.status, headers, body: Buffer.from(await reponse.arrayBuffer()) });
  });
});
test.afterEach(() => { globalThis.fetch = fetchDorigine; portail.db.close(); });

/** Depuis l'écran affiché : envoie l'adresse et rend le dernier code reçu. */
async function recevoirCode(page) {
  await page.getByLabel("Adresse e-mail").fill(adresse);
  await page.getByRole("button", { name: "Recevoir mon code" }).click();
  await expect(page.getByLabel("Code à 8 chiffres")).toBeVisible();
  return portail.messages.at(-1)?.textContent.match(/\b\d{8}\b/)[0];
}
async function demanderCode(page) {
  await page.goto(origine + "/connexion");
  return recevoirCode(page);
}
async function saisirCode(page, code) {
  await page.getByLabel("Code à 8 chiffres").fill(code);
  await page.getByRole("button", { name: "Me connecter" }).click();
  await expect(page.getByRole("button", { name: "Me déconnecter" })).toBeVisible();
}

test("un client reçoit son code, voit son dossier et se déconnecte", async ({ page, context }) => {
  await portail.publier();
  await saisirCode(page, await demanderCode(page));
  await expect(page.getByRole("article")).toContainText("Wi-Fi");
  await expect(page.getByRole("article")).toContainText("30 décembre 2026 à 15:00");
  expect((await context.cookies(origine)).map(c => [c.name, c.httpOnly, c.secure, c.sameSite])).toEqual([["__Host-itpro-session", true, true, "Strict"]]);
  await page.getByRole("button", { name: "Me déconnecter" }).click();
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
  expect(await context.cookies(origine)).toEqual([]);
});

/** Ni stockage du navigateur, ni cookie lisible par la page, ni adresse dans l'URL ou l'historique. */
const traces = page => page.evaluate(async () => ({
  local: localStorage.length, session: sessionStorage.length, bases: (await indexedDB.databases()).length,
  cookies: document.cookie, historique: history.state, url: location.href
}));
const accessible = async page => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(v => `${v.id} (${v.nodes.length})`)).toEqual([]);
};

// 1. Dates invalides
test("une date ou une heure illisible n'empêche pas d'afficher le reste du dossier", async ({ page }) => {
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const visite = { date: "2026-12-30", time: "15:00", state: "plan", remote: false, amount: 6500, paid: false };
  await portail.publier({ visits: [
    { ...visite, label: "Complète" }, { ...visite, label: "Sans heure", time: undefined },
    { ...visite, label: "Sans date", date: undefined }, { ...visite, label: "Vide", date: "" }, { ...visite, label: "Impossible", date: "2026-02-30" }
  ] });
  await saisirCode(page, await demanderCode(page));
  const ligne = label => page.getByRole("article").filter({ hasText: label });
  await expect(ligne("Complète")).toContainText("30 décembre 2026 à 15:00 · Sur place");
  await expect(ligne("Sans heure")).toContainText("30 décembre 2026 · Sur place");
  for (const label of ["Sans date", "Vide", "Impossible"]) await expect(ligne(label)).toContainText("Date à préciser · Sur place");
  expect(erreurs).toEqual([]);
});

/** Réponse écrite à la main, pour des valeurs que le Worker ne produit pas. */
const repondre = (page, reste) => page.route("**/api/espace/session", route => route.fulfill({
  json: { visits: [{ label: "Wi-Fi", date: "2026-12-30", time: "15:00", state: "fini", amount: 6500, paid: true }], ...reste }
}));

test("une date de mise à jour illisible n'empêche pas d'afficher le dossier", async ({ page }) => {
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  await repondre(page, { updated: "illisible", expires: Date.now() + 1800_000, remaining: 1800_000 });
  await page.goto(origine + "/compte");
  await expect(page.getByRole("article")).toContainText("Wi-Fi");
  await expect(page.getByText("Mis à jour le")).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

// 2. Retour depuis Mail et fin de session
/** Changer d'application masque la page puis la réaffiche. Safari n'envoie alors ni « pagehide » ni « pageshow ». */
const masquer = (page, masquee) => page.evaluate(valeur => {
  Object.defineProperty(document, "hidden", { configurable: true, value: valeur });
  document.dispatchEvent(new Event("visibilitychange"));
}, masquee);
/** Quitter la page puis y revenir par l'historique : le navigateur la ressort telle qu'elle était. */
const revenirParHistorique = page => page.evaluate(() => { for (const nom of ["pagehide", "pageshow"]) dispatchEvent(new PageTransitionEvent(nom)); });

test("revenir de Mail sans rechargement garde l'adresse affichée et la saisie en cours", async ({ page }) => {
  await demanderCode(page);
  await page.getByLabel("Code à 8 chiffres").fill("1234");
  await masquer(page, true);
  await masquer(page, false);
  await revenirParHistorique(page);
  await expect(page.getByLabel("Code à 8 chiffres")).toHaveValue("1234");
  await expect(page.getByRole("main")).toContainText(adresse);
});

test("après un rechargement, la saisie du code reprend sans que l'adresse ait été gardée", async ({ page }) => {
  await portail.publier();
  const code = await demanderCode(page);
  await page.reload();
  await expect(page.getByLabel("Code à 8 chiffres")).toBeFocused();
  await expect(page.getByRole("main")).toContainText("Si l’accès est actif pour l’adresse saisie, vous recevrez un code valable 10 minutes.");
  expect(await traces(page)).toEqual({ local: 0, session: 0, bases: 0, cookies: "", historique: null, url: origine + "/connexion" });
  await accessible(page);
  await saisirCode(page, code);
  await expect(page.getByRole("article")).toContainText("Wi-Fi");
});

test("après un rechargement, l'écran est le même pour une adresse inconnue, et l'on peut en changer", async ({ page }) => {
  await demanderCode(page);
  expect(portail.messages).toEqual([]);
  await page.reload();
  await expect(page.getByLabel("Code à 8 chiffres")).toBeVisible();
  await page.getByRole("button", { name: "Changer d’adresse ou redemander un code" }).click();
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

const terminerSession = (dans = 0) => portail.db.exec(`UPDATE sessions SET fin = ${Date.now() + dans}`);
const FINS = {
  // Fin dans 30 secondes : seule la minuterie de la page peut agir avant la vérification de chaque minute.
  "à l'échéance exacte": async page => {
    terminerSession(30_000);
    await page.reload();
    await expect(page.getByText("Wi-Fi")).toBeVisible();
    await page.clock.runFor(31_000);
  },
  "à la vérification de chaque minute": page => { terminerSession(); return page.clock.runFor(61_000); },
  "au retour d'une autre application": async page => {
    await masquer(page, true);
    await expect(page.getByText("Wi-Fi")).toHaveCount(0);
    await masquer(page, false);
    await expect(page.getByText("Wi-Fi")).toBeVisible();
    await masquer(page, true);
    terminerSession();
    await masquer(page, false);
  },
  "au retour par l'historique": page => { terminerSession(); return revenirParHistorique(page); },
  "dans un onglet rechargé par Safari": page => { terminerSession(); return page.reload(); },
  // En arrière-plan, la page ne doit pas quitter /compte : le message serait perdu si le navigateur recharge l'onglet.
  "dans un onglet laissé en arrière-plan puis rechargé": async page => {
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide")));
    terminerSession();
    await page.clock.runFor(31 * 60_000);
    await page.reload();
  }
};
for (const [cas, finir] of Object.entries(FINS)) {
  test(`la fin de session est expliquée ${cas}`, async ({ page }) => {
    await page.clock.install();
    await portail.publier();
    await saisirCode(page, await demanderCode(page));
    await finir(page);
    await expect(page.getByRole("alert")).toHaveText("Votre session est terminée. Par sécurité, elle se ferme au bout de 30 minutes. Demandez un nouveau code pour retrouver votre dossier.");
    await expect(page.getByRole("alert")).toBeInViewport();
    await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
    await expect(page.getByText("Wi-Fi")).toHaveCount(0);
    await accessible(page);
  });
}

/** Petit iPhone, vingt interventions, client arrivé en bas de la page. */
async function lireLeBasDuDossier(page) {
  await page.setViewportSize({ width: 375, height: 553 });
  const visite = { date: "2026-10-05", time: "", state: "fini", remote: false, label: "Dépannage", amount: 6500, paid: true };
  await portail.publier({ visits: Array(20).fill(visite) });
  await saisirCode(page, await demanderCode(page));
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
}
test("la fin de session est visible même pour un client arrivé en bas de son dossier", async ({ page }) => {
  await page.clock.install();
  await lireLeBasDuDossier(page);
  terminerSession();
  await page.clock.runFor(61_000);
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
});

test("la fin de session reste visible si l'onglet est rechargé depuis le bas du dossier", async ({ page }) => {
  await lireLeBasDuDossier(page);
  terminerSession();
  // L'icône arrive en dernier : le navigateur remet l'ancienne position en fin de chargement, donc après le message.
  let liberer;
  const icone = new Promise(ok => { liberer = ok; });
  await page.route(origine + "/favicon.svg", async route => { await icone; await route.fallback(); });
  const chargement = page.reload();
  await expect(page.getByRole("alert")).toBeVisible();
  liberer();
  await chargement;
  await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
});

test("après une fin de session, un nouveau code rouvre le dossier et le message disparaît", async ({ page }) => {
  await portail.publier();
  await saisirCode(page, await demanderCode(page));
  portail.db.exec("UPDATE sessions SET fin = 0; DELETE FROM limites");
  await page.reload();
  await expect(page.getByRole("alert")).toBeVisible();
  await recevoirCode(page);
  await page.getByRole("button", { name: "Changer d’adresse ou redemander un code" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await saisirCode(page, await recevoirCode(page));
  await expect(page.getByRole("article")).toContainText("Wi-Fi");
});

test("aucun message de fin de session à la première visite ni après une déconnexion voulue", async ({ page }) => {
  await portail.publier();
  await saisirCode(page, await demanderCode(page));
  await page.getByRole("button", { name: "Me déconnecter" }).click();
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("sans durée de session lisible, le dossier reste ouvert", async ({ page }) => {
  await page.clock.install();
  await repondre(page, { updated: Date.now() });
  await page.goto(origine + "/compte");
  await expect(page.getByRole("article")).toContainText("Wi-Fi");
  await page.clock.runFor(5_000);
  await expect(page.getByRole("article")).toContainText("Wi-Fi");
});

test("un appareil dont l'horloge avance de deux heures garde le dossier ouvert", async ({ page }) => {
  await page.clock.install({ time: Date.now() + 2 * 3600_000 });
  await portail.publier();
  await saisirCode(page, await demanderCode(page));
  await page.clock.runFor(5_000);
  await expect(page.getByRole("article")).toContainText("Wi-Fi");
});

// 3. iPhone et installation
test("si l'anti-robot ne répond pas, un nouvel appui suffit, sans recharger la page", async ({ page }) => {
  await page.route("https://challenges.cloudflare.com/**", route => route.abort(), { times: 1 });
  await page.goto(origine + "/connexion");
  await page.getByLabel("Adresse e-mail").fill(adresse);
  await page.getByRole("button", { name: "Recevoir mon code" }).click();
  await expect(page.getByRole("alert")).toHaveText("La vérification anti-robot a échoué. Réessayez dans quelques instants ou appelez Guillaume.");
  await page.getByRole("button", { name: "Recevoir mon code" }).click();
  await expect(page.getByRole("main")).toContainText("Saisissez-le sur cette page.");
});

test("le champ e-mail évite la majuscule et la correction automatiques de l'iPhone", async ({ page }) => {
  await page.goto(origine + "/connexion");
  await expect(page.getByLabel("Adresse e-mail")).toHaveAttribute("autocapitalize", "none");
  await expect(page.getByLabel("Adresse e-mail")).toHaveAttribute("autocorrect", "off");
});

test("le portail s'installe sur l'écran d'accueil", async ({ page, context }) => {
  await page.goto(origine + "/connexion");
  const { errors, data, url } = await (await context.newCDPSession(page)).send("Page.getAppManifest");
  expect(errors).toEqual([]);
  expect(url).toBe(origine + "/portail/manifest.webmanifest");
  const manifeste = JSON.parse(data);
  expect(manifeste).toMatchObject({ name: "Espace client ITPRO68", short_name: "ITPRO68", start_url: "/connexion", scope: "/", display: "standalone", lang: "fr-FR" });
  const taille = src => page.evaluate(async adresse => {
    const image = new Image();
    image.src = adresse;
    await image.decode();
    return `${image.naturalWidth}x${image.naturalHeight}`;
  }, src);
  expect(manifeste.icons.map(i => i.sizes)).toEqual(["192x192", "512x512"]);
  for (const icone of manifeste.icons) expect(await taille(icone.src)).toBe(icone.sizes);
  expect(await taille(await page.locator("link[rel=apple-touch-icon]").getAttribute("href"))).toBe("180x180");
  await expect(page.locator("meta[name=apple-mobile-web-app-capable]")).toHaveAttribute("content", "yes");
  await expect(page.locator("meta[name=mobile-web-app-capable]")).toHaveAttribute("content", "yes");
  await expect(page.locator("meta[name=apple-mobile-web-app-title]")).toHaveAttribute("content", "ITPRO68");
});

for (const colorScheme of ["dark", "light"]) {
  test(`la barre d'état prend la couleur de l'en-tête (thème ${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(origine + "/connexion");
    const [barre, entete] = await page.evaluate(() => {
      const teinte = [...document.querySelectorAll("meta[name=theme-color]")].find(m => matchMedia(m.media).matches)?.content;
      const essai = document.createElement("i");
      essai.style.color = teinte ?? "";
      document.body.append(essai);
      return [getComputedStyle(essai).color, getComputedStyle(document.querySelector("header")).backgroundColor];
    });
    expect(barre).toBe(entete);
  });
}
