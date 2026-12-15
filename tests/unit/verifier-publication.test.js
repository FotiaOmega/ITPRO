import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { verifierPublication } from "../../scripts/verifier-publication.mjs";

const script = "console.log(1)";
const hash = createHash("sha256").update(script).digest("base64");
const toml = `[[redirects]]\n  from = "/a"\n  to = "/index.html"\n  status = 301\n[[headers]]\n  for = "/*"\n  [headers.values]\n    Content-Security-Policy = "script-src 'self' 'sha256-${hash}'"\n`;

function depot(fichiers, conf = toml) {
  const racine = mkdtempSync(join(tmpdir(), "itpro-pub-"));
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    mkdirSync(join(racine, "site", chemin, ".."), { recursive: true });
    writeFileSync(join(racine, "site", chemin), contenu);
  }
  writeFileSync(join(racine, "netlify.toml"), conf);
  return racine;
}
const pageOk = `<script>${script}</script><link href="style.css?v=1" rel="stylesheet"><a href="tel:+33">t</a><a href="#x">x</a>`;

describe("verifierPublication", () => {
  it("accepte un site cohérent", () => {
    expect(verifierPublication(depot({ "index.html": pageOk, "style.css": "" })).erreurs).toEqual([]);
  });
  it("refuse un fichier privé publié", () => {
    const { erreurs } = verifierPublication(depot({ "index.html": pageOk, "style.css": "", "ROADMAP.md": "#", ".env": "X=1" }));
    expect(erreurs).toHaveLength(2);
  });
  it("refuse un script inline non autorisé par la CSP", () => {
    const { erreurs } = verifierPublication(depot({ "index.html": "<script>alert(1)</script>" }));
    expect(erreurs[0]).toMatch(/script inline absent de la CSP/);
  });
  it("refuse un lien local cassé", () => {
    const { erreurs } = verifierPublication(depot({ "index.html": '<img src="absent.png" alt="">' }));
    expect(erreurs[0]).toMatch(/lien local cassé/);
  });
  it("refuse une redirection vers une page absente", () => {
    const { erreurs } = verifierPublication(depot({ "index.html": "" }, toml.replace('to = "/index.html"', 'to = "/absent.html"')));
    expect(erreurs[0]).toMatch(/redirection/);
  });
  it("valide le vrai site", () => {
    expect(verifierPublication().erreurs).toEqual([]);
  });
});
