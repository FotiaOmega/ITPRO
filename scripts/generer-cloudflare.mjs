// Prépare la publication sur Cloudflare (Worker « site » avec ressources statiques, D-022) dans dist-cloudflare/ :
//   - copie de site/ (après les vérifications de scripts/verifier-publication.mjs) ;
//   - _headers et _redirects générés depuis netlify.toml, qui reste la source unique des règles.
// Cloudflare sert /page pour page.html et redirige /page.html vers /page : les redirections vers « x.html »
// deviennent donc « /x », et celles qui pointeraient vers leur propre adresse sont abandonnées.
// Usage : npm run build:cloudflare, puis npx wrangler deploy (configuration : wrangler.jsonc).
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "smol-toml";

const racine = fileURLToPath(new URL("..", import.meta.url));

export function entetesCloudflare(netlify) {
  return netlify.headers.map(h => `${h.for}\n${Object.entries(h.values).map(([nom, valeur]) => `  ${nom}: ${valeur}\n`).join("")}`).join("\n");
}

const sansExtension = chemin => (chemin === "/index.html" ? "/" : chemin.replace(/\.html$/, ""));

export function redirectionsCloudflare(netlify) {
  const lignes = (netlify.redirects || [])
    .map(r => ({ source: r.from, cible: sansExtension(r.to), statut: r.status || 301 }))
    .filter(r => r.source !== "/index.html" && r.source !== r.cible);
  return `# Généré depuis netlify.toml par scripts/generer-cloudflare.mjs : ne pas modifier à la main.\n${lignes.map(r => `${r.source} ${r.cible} ${r.statut}`).join("\n")}\n`;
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
  writeFileSync(`${sortie}_redirects`, redirectionsCloudflare(netlify));
  const commit = execSync("git rev-parse HEAD", { cwd: racine, encoding: "utf8" }).trim();
  writeFileSync(`${sortie}.build-commit`, commit + "\n");
  console.log(`dist-cloudflare/ prêt (site/ + _headers + _redirects, commit ${commit.slice(0, 8)}).`);
}
