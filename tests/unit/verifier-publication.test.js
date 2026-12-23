import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { analyserHtml, verifierPublication } from "../../scripts/verifier-publication.mjs";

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
const pageOk = `<script>${script}</script><link href="style.css?v=1" rel="stylesheet"><a href="tel:+33">t</a><a href="#x" id="x">x</a>`;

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
  it("accepte une redirection vers une adresse sans .html si la page existe, et la refuse sinon", () => {
    const vers = cible => toml.replace('to = "/index.html"', `to = "${cible}"`);
    const fichiers = { "index.html": "", "pro.html": "" };
    expect(verifierPublication(depot(fichiers, vers("/pro"))).erreurs).toEqual([]);
    expect(verifierPublication(depot(fichiers, vers("/"))).erreurs).toEqual([]);
    expect(verifierPublication(depot(fichiers, vers("/absente"))).erreurs).toEqual(["netlify.toml : redirection vers une page absente « /absente »"]);
  });
  describe("ancres, identifiants et références ARIA", () => {
    const entete = `<script>${script}</script>`;
    const verifier = fichiers => verifierPublication(depot(fichiers)).erreurs;
    it("accepte les ancres existantes, #top et les ancres vers une autre page", () => {
      expect(verifier({ "index.html": `${entete}<h2 id="a">A</h2><a href="#a">a</a><a href="#top">haut</a><a href="#">vide</a><a href="autre.html#b">b</a><a href="/autre.html#b">b</a>`, "autre.html": '<p id="b">B</p>' })).toEqual([]);
    });
    it("refuse une ancre de la même page qui n'existe pas", () => {
      expect(verifier({ "index.html": `${entete}<a href="#absent">x</a>` })).toEqual(["index.html : ancre introuvable « #absent »"]);
    });
    it("refuse une ancre absente d'une autre page", () => {
      expect(verifier({ "index.html": `${entete}<a href="autre.html#nulle">x</a>`, "autre.html": '<p id="b">B</p>' })).toEqual(["index.html : ancre introuvable « autre.html#nulle »"]);
    });
    it("refuse un lien absolu vers le site dont la page ou l'ancre n'existe pas, et ignore les liens externes", () => {
      const e = verifier({ "index.html": `${entete}<a href="https://itpro68.com/absente.html">x</a><a href="https://itpro68.com/index.html#zz">y</a><a href="https://exemple.org/x#y">z</a><link rel="canonical" href="https://itpro68.com/">` });
      expect(e).toEqual(["index.html : lien local cassé « https://itpro68.com/absente.html »", "index.html : ancre introuvable « https://itpro68.com/index.html#zz »"]);
    });
    it("refuse un identifiant dupliqué", () => {
      expect(verifier({ "index.html": `${entete}<p id="d">1</p><p id="d">2</p>` })).toEqual(["index.html : identifiant dupliqué « d » (2 fois)"]);
    });
    it("refuse une référence ARIA ou un label for vers un identifiant absent", () => {
      const e = verifier({ "index.html": `${entete}<button aria-controls="p1 p2" aria-expanded="false">m</button><div id="p1"></div><label for="champ">c</label><p aria-labelledby="titre">t</p>` });
      expect(e).toEqual(['index.html : aria-controls="p2" ne désigne aucun identifiant de la page', 'index.html : label for="champ" ne désigne aucun identifiant de la page', 'index.html : aria-labelledby="titre" ne désigne aucun identifiant de la page']);
    });
    it("ignore les liens et identifiants placés dans des commentaires, scripts non inline ou styles", () => {
      expect(verifier({ "index.html": `${entete}<!-- <a href="#fantome">x</a> --><style>a[href="#nul"]{}</style><script type="application/ld+json">{"a":"<a href=\\"#z\\">"}</script>` })).toEqual([]);
    });
    it("analyse les attributs entre guillemets simples, sans guillemets et les balises auto-fermées", () => {
      const b = analyserHtml("<a href='x.html#y' id=z>t</a><img src=\"i.png\" alt=\"\"/><input disabled id='in'>");
      expect(b.map(t => [t.nom, t.attrs.id, t.attrs.href])).toEqual([["a", "z", "x.html#y"], ["img", undefined, undefined], ["input", "in", undefined]]);
    });
  });
  it("valide le vrai site", () => {
    expect(verifierPublication().erreurs).toEqual([]);
  });
});
