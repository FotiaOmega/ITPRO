import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index.js";
import { avecJeton, SECRET_TEST, SITEVERIFY, verdictValide } from "./aide-anti-robot.js";

// Routes et en-têtes du Worker selon l'hôte (D-035, D-041) : portail, domaine public, adresses techniques.
const PORTAIL = "https://espace.itpro68.com";
const TECHNIQUES = ["https://site.guigui68870.workers.dev", "https://a1b2c3-site.guigui68870.workers.dev"];
const communs = parse(readFileSync("netlify.toml", "utf8")).headers.find(h => h.for === "/*").values;
const securite = Object.fromEntries(["Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Permissions-Policy"].map(nom => [nom, communs[nom]]));
const PRIVE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "same-origin", ...securite };
const SANS_PAGE = { ...PRIVE, "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" };
const FICHIERS = ["/favicon.svg", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/anti-robot.js", "/services.js", "/portail/manifest.webmanifest", "/portail/assets/index.js"];

let servies, env;
beforeEach(() => {
  servies = [];
  // Comme Cloudflare : en-têtes de netlify.toml sur chaque fichier, page 404 publique pour un fichier absent.
  const ASSETS = { fetch: async requete => {
    const { pathname } = new URL(requete.url);
    const existe = !pathname.includes("absent");
    const r = requete.headers.get("If-None-Match") ? new Response(null, { status: 304 })
      : new Response(requete.method === "HEAD" ? null : pathname, { status: existe ? 200 : 404 });
    for (const [nom, valeur] of Object.entries(communs)) r.headers.set(nom, valeur);
    r.headers.set("Cache-Control", "public, max-age=60");
    servies.push(r);
    return r;
  } };
  env = { ASSETS, BREVO_API_KEY: "test", EMAIL_DESTINATAIRE: "a@exemple.fr", EMAIL_EXPEDITEUR: "b@exemple.fr", TURNSTILE_SECRET: SECRET_TEST };
});
afterEach(() => vi.unstubAllGlobals());

const lire = (adresse, init) => worker.fetch(new Request(adresse, { redirect: "manual", ...init }), env);
const verifier = (r, attendus) => { for (const [nom, valeur] of Object.entries(attendus)) expect(r.headers.get(nom), nom).toBe(valeur); };

describe("portail (espace.itpro68.com)", () => {
  it.each(["/", "/connexion", "/compte"])("sert la page sur %s, privée, avec la CSP du site", async chemin => {
    for (const method of ["GET", "HEAD"]) {
      const r = await lire(PORTAIL + chemin, { method });
      expect(r.status).toBe(200);
      if (method === "GET") expect(await r.text()).toBe("/portail/");
      verifier(r, { ...PRIVE, "Content-Security-Policy": communs["Content-Security-Policy"] });
    }
  });

  it("renvoie tout autre chemin vers la connexion, avec les mêmes en-têtes", async () => {
    for (const chemin of ["/page-absente", "/pro", "/portail/", "/manifest.webmanifest", "/sitemap.xml"]) {
      const r = await lire(PORTAIL + chemin);
      expect([r.status, r.headers.get("Location")], chemin).toEqual([302, PORTAIL + "/connexion"]);
      verifier(r, SANS_PAGE);
    }
    expect(servies).toEqual([]);
  });

  it("refuse les autres méthodes avec les mêmes en-têtes", async () => {
    const r = await lire(PORTAIL + "/connexion", { method: "POST" });
    expect(r.status).toBe(405);
    verifier(r, SANS_PAGE);
  });

  // Google ignore un « noindex » sur une adresse que robots.txt lui interdit de lire, or le site public mène au portail.
  it("laisse les moteurs lire la consigne « noindex »", async () => {
    const r = await lire(PORTAIL + "/robots.txt");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toMatch(/^text\/plain/);
    expect(await r.text()).toBe("User-agent: *\nAllow: /\n");
    verifier(r, SANS_PAGE);
  });

  it.each(FICHIERS)("sert %s avec son cache, sans indexation", async chemin => {
    const r = await lire(PORTAIL + chemin);
    expect([r.status, await r.text()]).toEqual([200, chemin]);
    verifier(r, { "Cache-Control": "public, max-age=60", "X-Robots-Tag": "noindex, nofollow", ...securite });
    const inchange = await lire(PORTAIL + chemin, { headers: { "If-None-Match": "x" } });
    expect(inchange.status).toBe(304);
    verifier(inchange, { "Cache-Control": "public, max-age=60", "X-Robots-Tag": "noindex, nofollow" });
  });

  it("ne laisse pas garder en cache l'absence d'un fichier", async () => {
    const r = await lire(PORTAIL + "/portail/assets/absent.js");
    expect(r.status).toBe(404);
    verifier(r, PRIVE);
  });
});

describe("domaine public", () => {
  it.each(["https://itpro68.com", "https://www.itpro68.com"])("%s : réponses transmises telles quelles, sans consigne d'indexation", async hote => {
    for (const chemin of ["/", "/pro", "/robots.txt", "/absent"]) {
      const r = await lire(hote + chemin);
      expect(r, chemin).toBe(servies.at(-1));
      expect(r.headers.get("X-Robots-Tag")).toBeNull();
    }
    for (const r of [await lire(hote + "/portail/"), await lire(hote + "/envoyer")]) expect(r.headers.get("X-Robots-Tag")).toBeNull();
    expect((await lire(hote + "/portail/")).headers.get("Location")).toBe(PORTAIL + "/connexion");
  });
});

describe("adresses techniques du Worker", () => {
  it.each(TECHNIQUES)("%s : jamais indexée, sans autre changement", async hote => {
    for (const [chemin, statut] of [["/", 200], ["/pro", 200], ["/absent", 404], ["/portail/", 302], ["/envoyer", 405]]) {
      const r = await lire(hote + chemin);
      expect(r.status, chemin).toBe(statut);
      expect(r.headers.get("X-Robots-Tag"), chemin).toBe("noindex, nofollow");
    }
    expect((await lire(hote + "/pro")).headers.get("Cache-Control")).toBe("public, max-age=60");
  });

  it("le formulaire y fonctionne toujours", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url, init) => (url === SITEVERIFY ? verdictValide(init, new URL(TECHNIQUES[0]).hostname) : new Response("{}", { status: 201 }))));
    const champs = avecJeton({ "form-name": "rappel-itpro68", "bot-field": "", Prenom: "Jean", Telephone: "06 12 34 56 78" });
    const r = await lire(TECHNIQUES[0] + "/envoyer", { method: "POST", headers: { Origin: TECHNIQUES[0] }, body: new URLSearchParams(champs) });
    expect([r.status, await r.json()]).toEqual([200, { ok: true }]);
    expect(r.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });
});
