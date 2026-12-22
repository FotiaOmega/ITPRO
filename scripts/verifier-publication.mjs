#!/usr/bin/env node
// Vérifie le dossier publié avant chaque mise en ligne (`npm run build` et `npm run build:cloudflare`).
// Sans dépendance : exécutable tel quel par Workers Builds. Échoue (code 1) au premier problème bloquant.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const racineDepot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function lister(dossier) {
  return readdirSync(dossier).flatMap(nom => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? lister(chemin) : [chemin];
  });
}

/**
 * Analyse tolérante d'une page : balises ouvrantes et attributs, hors commentaires, scripts et styles.
 * Sans dépendance (le script doit rester exécutable tel quel par Workers Builds).
 */
export function analyserHtml(html) {
  const sans = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, m => (m.match(/^<script\b[^>]*>/i) || ["<script>"])[0] + "</script>")
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, " ");
  const balises = [];
  const balise = /<([a-zA-Z][\w:-]*)((?:\s+[^\s"'=<>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;
  const attribut = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const [, nom, brut] of sans.matchAll(balise)) {
    const attrs = {};
    for (const [, cle, a, b, c] of brut.matchAll(attribut)) attrs[cle.toLowerCase()] = a ?? b ?? c ?? "";
    balises.push({ nom: nom.toLowerCase(), attrs });
  }
  return balises;
}

const ARIA_REFERENCES = ["aria-controls", "aria-labelledby", "aria-describedby", "aria-owns", "aria-activedescendant", "aria-details", "aria-errormessage", "aria-flowto"];
const HOTES_PROPRES = new Set(["itpro68.com", "www.itpro68.com"]);
const decoder = t => {
  try {
    return decodeURIComponent(t);
  } catch {
    return t;
  }
};

/** Retourne la liste des problèmes bloquants du dépôt situé dans `racine` (site/ + netlify.toml). */
export function verifierPublication(racine = racineDepot) {
  const site = join(racine, "site");
  const erreurs = [];
  const fichiers = lister(site).map(f => relative(site, f).split("\\").join("/"));

  // 1. Rien de privé ne doit être publié.
  const interdits = [/\.md$/i, /(^|\/)\.env/, /(^|\/)package(-lock)?\.json$/, /(^|\/)node_modules\//, /\.(map|log|sql|bak|key|pem)$/i];
  for (const f of fichiers) {
    if (interdits.some(motif => motif.test(f))) erreurs.push(`Fichier privé dans site/ : ${f}`);
  }

  // 2. Chaque script inline doit être autorisé par la CSP (sinon il est bloqué en production).
  const toml = readFileSync(join(racine, "netlify.toml"), "utf8");
  const csp = (toml.match(/Content-Security-Policy\s*=\s*"([^"]+)"/) || [])[1] || "";
  const hachesAutorises = new Set([...csp.matchAll(/'sha256-([^']+)'/g)].map(m => m[1]));
  if (!csp) erreurs.push("Content-Security-Policy introuvable dans netlify.toml");

  // 3. Chaque ressource locale référencée doit exister, ainsi que les ancres (#fragment) visées, et les identifiants
  //    doivent être uniques, y compris ceux que référence l'ARIA (aria-controls, aria-labelledby, for…).
  const pages = fichiers.filter(f => extname(f) === ".html");
  const analyses = new Map();
  for (const page of pages) {
    const html = readFileSync(join(site, page), "utf8");
    const balises = analyserHtml(html);
    const ids = new Map();
    for (const { attrs } of balises) if (attrs.id !== undefined) ids.set(attrs.id, (ids.get(attrs.id) || 0) + 1);
    analyses.set(page, { html, balises, ids });
  }
  const existe = chemin => {
    const cible = chemin.startsWith("/") ? chemin.slice(1) : chemin;
    return [cible, `${cible}.html`, posix.join(cible, "index.html")].find(c => existsSync(join(site, c)) && statSync(join(site, c)).isFile());
  };
  for (const page of pages) {
    const { html, balises, ids } = analyses.get(page);
    for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      const hache = createHash("sha256").update(code, "utf8").digest("base64");
      if (!hachesAutorises.has(hache)) erreurs.push(`${page} : script inline absent de la CSP (sha256-${hache})`);
    }
    for (const [id, n] of ids) if (n > 1) erreurs.push(`${page} : identifiant dupliqué « ${id} » (${n} fois)`);
    for (const { nom, attrs } of balises) {
      for (const cle of ARIA_REFERENCES) {
        for (const ref of (attrs[cle] || "").split(/\s+/).filter(Boolean)) if (!ids.has(ref)) erreurs.push(`${page} : ${cle}="${ref}" ne désigne aucun identifiant de la page`);
      }
      if (nom === "label" && attrs.for && !ids.has(attrs.for)) erreurs.push(`${page} : label for="${attrs.for}" ne désigne aucun identifiant de la page`);
      for (const cle of ["href", "src"]) {
        const url = attrs[cle];
        if (url === undefined || url === "") continue;
        let chemin;
        let fragment;
        const absolu = url.match(/^https?:\/\/([^/?#]+)([^?#]*)(?:\?[^#]*)?(?:#(.*))?$/i);
        if (absolu) {
          if (!HOTES_PROPRES.has(absolu[1].toLowerCase())) continue; // lien externe
          chemin = absolu[2] || "/";
          fragment = absolu[3];
        } else if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) {
          continue; // tel:, mailto:, data:…
        } else {
          const [sansFragment, ...reste] = url.split("#");
          fragment = reste.length ? reste.join("#") : undefined;
          chemin = sansFragment.split("?")[0];
          if (chemin && !chemin.startsWith("/")) chemin = posix.join(posix.dirname(page), chemin);
          else if (!chemin) chemin = null; // même page
        }
        let cibleAnalyse;
        if (chemin === null) cibleAnalyse = analyses.get(page);
        else {
          if (chemin === "/" && fragment === undefined) continue;
          const fichier = chemin === "/" ? "index.html" : existe(chemin);
          if (!fichier || !existsSync(join(site, fichier))) {
            erreurs.push(`${page} : lien local cassé « ${url} »`);
            continue;
          }
          cibleAnalyse = analyses.get(fichier);
        }
        if (fragment !== undefined && fragment !== "" && fragment.toLowerCase() !== "top" && !fragment.startsWith(":~:")) {
          if (cibleAnalyse && !cibleAnalyse.ids.has(decoder(fragment)) && !cibleAnalyse.balises.some(b => b.nom === "a" && b.attrs.name === decoder(fragment))) {
            erreurs.push(`${page} : ancre introuvable « ${url} »`);
          }
        }
      }
    }
  }

  // 4. Les redirections doivent pointer vers des pages existantes.
  for (const [, cible] of toml.matchAll(/^\s*to\s*=\s*"([^"]+)"/gm)) {
    const chemin = cible === "/" ? "index.html" : cible.slice(1);
    if (!existsSync(join(site, chemin))) erreurs.push(`netlify.toml : redirection vers une page absente « ${cible} »`);
  }

  return { erreurs, fichiers: fichiers.length, pages: pages.length, hashes: hachesAutorises.size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { erreurs, fichiers, pages, hashes } = verifierPublication();
  if (erreurs.length) {
    console.error(`Publication refusée (${erreurs.length} problème(s)) :`);
    for (const e of erreurs) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`Publication vérifiée : ${fichiers} fichiers, ${pages} pages, ${hashes} hash CSP.`);
}
