import { existsSync, readFileSync } from "node:fs";
import { extname } from "node:path";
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
