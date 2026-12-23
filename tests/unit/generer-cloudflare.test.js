import { existsSync, readdirSync, readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { describe, expect, it } from "vitest";
import { entetesCloudflare, pagesPubliques, redirectionsCloudflare } from "../../scripts/generer-cloudflare.mjs";

const netlify = parse(readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8"));
const SITE = new URL("../../site/", import.meta.url);
const entetes = entetesCloudflare(netlify);
const redirections = redirectionsCloudflare(netlify, pagesPubliques(SITE));
const regles = redirections.trim().split("\n").filter(l => l && !l.startsWith("#")).map(l => l.split(/\s+/));

// Cloudflare Pages (D-022) relit les mêmes règles que Netlify, au format _headers / _redirects.
describe("règles Cloudflare générées depuis netlify.toml", () => {
  it("reprend la CSP et tous les en-têtes de sécurité à l’identique", () => {
    const globaux = netlify.headers.find(h => h.for === "/*").values;
    const bloc = entetes.split(/\n(?=\/)/).find(b => b.startsWith("/*\n"));
    for (const [nom, valeur] of Object.entries(globaux)) expect(bloc).toContain(`  ${nom}: ${valeur}\n`);
  });

  it("reprend chaque règle d’en-têtes de netlify.toml", () => {
    for (const h of netlify.headers) expect(entetes, h.for).toContain(`${h.for}\n`);
  });

  it("chaque redirection est permanente et mène en une étape à une page servie directement : ni boucle, ni enchaînement, ni page absente", () => {
    const sources = regles.map(r => r[0]);
    expect(new Set(sources).size).toBe(sources.length);
    for (const [source, cible, statut] of regles) {
      expect(statut, source).toBe("301");
      expect(sources, `${source} → ${cible}`).not.toContain(cible);
      // Cloudflare sert /page pour page.html et redirige lui-même /page.html, /page/ et /index : la cible doit être la forme servie.
      expect(cible, source).toMatch(/^\/(?!index$)[a-z0-9-]*$/);
      expect(existsSync(new URL(cible === "/" ? "index.html" : `.${cible}.html`, SITE)), `${source} → ${cible}`).toBe(true);
    }
  });

  it("chaque page est redirigée de façon permanente depuis son ancienne adresse en .html", () => {
    const table = Object.fromEntries(regles.map(r => [r[0], r[1]]));
    const pages = readdirSync(SITE).filter(f => f.endsWith(".html") && f !== "404.html");
    expect(pages.length).toBeGreaterThan(20);
    for (const page of pages) expect(table[`/${page}`], page).toBe(page === "index.html" ? "/" : `/${page.slice(0, -".html".length)}`);
  });

  it("garde les adresses courtes, sans règle pour les pages servies directement", () => {
    const table = Object.fromEntries(regles.map(r => [r[0], r[1]]));
    expect(table["/entreprises"]).toBe("/pro");
    expect(table["/mulhouse"]).toBe("/depannage-informatique-mulhouse");
    expect(table["/demarches"]).toBe("/aide-demarches-en-ligne");
    expect(table["/pro"]).toBeUndefined(); // /pro sert directement pro.html
    expect(table["/404.html"]).toBeUndefined(); // page d'erreur, jamais une destination
  });
});
