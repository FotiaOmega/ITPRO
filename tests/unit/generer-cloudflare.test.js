import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { describe, expect, it } from "vitest";
import { entetesCloudflare, redirectionsCloudflare } from "../../scripts/generer-cloudflare.mjs";

const netlify = parse(readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8"));
const entetes = entetesCloudflare(netlify);
const redirections = redirectionsCloudflare(netlify);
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

  it("chaque redirection pointe vers une adresse sans .html (Cloudflare retire l’extension) et aucune ne boucle", () => {
    const sources = new Set(regles.map(r => r[0]));
    for (const [source, cible, statut] of regles) {
      expect(cible, source).not.toMatch(/\.html$/);
      expect(cible).not.toBe(source);
      expect(sources.has(cible), `${source} → ${cible}`).toBe(false);
      expect(statut).toBe("301");
    }
  });

  it("garde les adresses courtes utiles et abandonne celles que Cloudflare gère déjà", () => {
    const table = Object.fromEntries(regles.map(r => [r[0], r[1]]));
    expect(table["/entreprises"]).toBe("/pro");
    expect(table["/mulhouse"]).toBe("/depannage-informatique-mulhouse");
    expect(table["/demarches"]).toBe("/aide-demarches-en-ligne");
    expect(table["/pro"]).toBeUndefined(); // /pro sert directement pro.html
    expect(table["/index.html"]).toBeUndefined();
  });
});
