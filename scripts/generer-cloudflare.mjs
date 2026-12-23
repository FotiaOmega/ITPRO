// Prépare la publication sur Cloudflare (Worker « site » avec ressources statiques, D-022) dans dist-cloudflare/ :
//   - copie de site/ (après les vérifications de scripts/verifier-publication.mjs) ;
//   - _headers et _redirects générés depuis netlify.toml, qui reste la source unique des règles.
// Cloudflare sert /page pour page.html. Il redirige aussi /page.html vers /page, mais de façon temporaire (307) :
// chaque page reçoit donc ici une redirection permanente (301) depuis son ancienne adresse (D-042).
// Usage : npm run build:cloudflare, puis npx wrangler deploy (configuration : wrangler.jsonc).
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "smol-toml";

const racine = fileURLToPath(new URL("..", import.meta.url));

export function entetesCloudflare(netlify) {
  return netlify.headers.map(h => `${h.for}\n${Object.entries(h.values).map(([nom, valeur]) => `  ${nom}: ${valeur}\n`).join("")}`).join("\n");
}

/** Pages de site/ qui ont une adresse publique : toutes, sauf la page d'erreur. */
export const pagesPubliques = site => readdirSync(site).filter(f => f.endsWith(".html") && f !== "404.html");

/** Redirections publiées : les adresses courtes de netlify.toml, puis l'ancienne adresse en .html de chaque page. */
export function reglesRedirection(netlify, pages) {
  return [
    ...(netlify.redirects || []).map(r => ({ source: r.from, cible: r.to, statut: r.status || 301 })),
    ...pages.map(page => ({ source: `/${page}`, cible: page === "index.html" ? "/" : `/${page.replace(/\.html$/, "")}`, statut: 301 }))
  ];
}

export function redirectionsCloudflare(netlify, pages) {
  const lignes = reglesRedirection(netlify, pages).map(r => `${r.source} ${r.cible} ${r.statut}`);
  return `# Généré depuis netlify.toml et les pages de site/ par scripts/generer-cloudflare.mjs : ne pas modifier à la main.\n${lignes.join("\n")}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { verifierPublication } = await import("./verifier-publication.mjs");
  const { fichiersPerimes } = await import("./generer-partage.mjs");
  const perimes = fichiersPerimes();
  if (perimes.length) throw new Error(`Fichiers générés périmés : ${perimes.join(", ")} (lancer npm run generer)`);
  const bilan = verifierPublication(racine);
  if (bilan.erreurs?.length) throw new Error(bilan.erreurs.join("\n"));

  const netlify = parse(readFileSync(`${racine}netlify.toml`, "utf8"));
  const sortie = `${racine}dist-cloudflare/`;
  rmSync(sortie, { recursive: true, force: true });
  cpSync(`${racine}site/`, sortie, { recursive: true });
  writeFileSync(`${sortie}_headers`, entetesCloudflare(netlify));
  writeFileSync(`${sortie}_redirects`, redirectionsCloudflare(netlify, pagesPubliques(`${racine}site/`)));
  const commit = execSync("git rev-parse HEAD", { cwd: racine, encoding: "utf8" }).trim();
  writeFileSync(`${sortie}.build-commit`, commit + "\n");
  console.log(`dist-cloudflare/ prêt (site/ + _headers + _redirects, commit ${commit.slice(0, 8)}).`);
}
