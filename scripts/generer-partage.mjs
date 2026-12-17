#!/usr/bin/env node
// Génère les fichiers du site à partir de partage/ (source unique des tarifs, communes et calculs).
//   node scripts/generer-partage.mjs            écrit site/services.js, site/communes.js, site/tarifs.js
//   node scripts/generer-partage.mjs --verifier  échoue si ces fichiers ne sont pas à jour
// Sans dépendance : exécuté par `npm run build` (vérification) et à la main (`npm run generer`).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const racine = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lire = f => readFileSync(join(racine, f), "utf8");
const AVERTISSEMENT = "Fichier généré par scripts/generer-partage.mjs : ne pas modifier, éditer partage/ puis lancer « npm run generer ».";

export function fichiersGeneres() {
  const catalogue = JSON.parse(lire("partage/catalogue.json"));
  const communes = JSON.parse(lire("partage/communes.json"));
  const source = lire("partage/tarifs.js");
  const exports = [...source.matchAll(/^export function (\w+)/gm)].map(m => m[1]);
  const corps = source.replace(/^export function /gm, "function ").replace(/^\s*\n/, "");
  return {
    "site/services.js":
      `/* ITPRO68 — Tarifs, règles de compatibilité et liens externes. ${AVERTISSEMENT} */\n` +
      `window.ITPRO68_DATA = ${JSON.stringify(catalogue, null, 2)};\n`,
    "site/communes.js":
      "/* Source : API Découpage administratif, geo.api.gouv.fr, départements 68, 90 et 67. Extraction du 15/12/2026, Licence Ouverte 2.0. " +
      `Nom, CP, département, longitude, latitude. ${AVERTISSEMENT} */\n` +
      `window.ITPRO68_COMMUNES = [\n${communes.map(r => JSON.stringify(r)).join(",\n")}\n];\n`,
    "site/tarifs.js":
      `/* ${AVERTISSEMENT} */\n` +
      `(function () {\n  "use strict";\n${corps.split("\n").map(l => (l ? "  " + l : l)).join("\n")}\n` +
      `  window.ITPRO68_TARIFS = { ${exports.join(", ")} };\n})();\n`
  };
}

export function fichiersPerimes() {
  return Object.entries(fichiersGeneres()).filter(([f, contenu]) => lire(f) !== contenu).map(([f]) => f);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--verifier")) {
    const perimes = fichiersPerimes();
    if (perimes.length) {
      console.error(`Fichiers générés périmés : ${perimes.join(", ")}. Modifier partage/ puis lancer « npm run generer ».`);
      process.exit(1);
    }
    console.log("Fichiers générés à jour.");
  } else {
    for (const [f, contenu] of Object.entries(fichiersGeneres())) writeFileSync(join(racine, f), contenu);
    console.log("Fichiers générés : " + Object.keys(fichiersGeneres()).join(", "));
  }
}
