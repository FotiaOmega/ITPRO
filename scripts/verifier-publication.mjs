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

  // 3. Chaque ressource locale référencée doit exister.
  const pages = fichiers.filter(f => extname(f) === ".html");
  for (const page of pages) {
    const html = readFileSync(join(site, page), "utf8");
    for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      const hache = createHash("sha256").update(code, "utf8").digest("base64");
      if (!hachesAutorises.has(hache)) erreurs.push(`${page} : script inline absent de la CSP (sha256-${hache})`);
    }
    for (const [, url] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) continue; // externe, tel:, mailto:, ancre
      const chemin = url.split(/[?#]/)[0];
      if (!chemin || chemin === "/") continue;
      const cible = chemin.startsWith("/") ? chemin.slice(1) : posix.join(posix.dirname(page), chemin);
      const candidats = [cible, `${cible}.html`, posix.join(cible, "index.html")];
      if (!candidats.some(c => existsSync(join(site, c)))) erreurs.push(`${page} : lien local cassé « ${url} »`);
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
