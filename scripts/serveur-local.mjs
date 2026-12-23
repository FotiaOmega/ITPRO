#!/usr/bin/env node
// Serveur local de site/ appliquant les en-têtes de netlify.toml et les redirections publiées sur Cloudflare (tests e2e).
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, extname, join, resolve, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "smol-toml";
import { pagesPubliques, reglesRedirection } from "./generer-cloudflare.mjs";

const racine = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(racine, "site");
const conf = parse(readFileSync(join(racine, "netlify.toml"), "utf8"));
const redirections = new Map(reglesRedirection(conf, pagesPubliques(site)).map(r => [r.source, r]));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".pdf": "application/pdf", ".zip": "application/zip", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".webmanifest": "application/manifest+json" };
const correspond = (motif, chemin) => new RegExp("^" + motif.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(chemin);

export function demarrer(port = Number(process.env.PORT) || 4173) {
  const serveur = createServer((req, res) => {
    const { pathname, search } = new URL(req.url, "http://x");
    const chemin = decodeURIComponent(pathname);
    const redir = redirections.get(chemin);
    if (redir) { res.writeHead(redir.statut, { Location: redir.cible + search }); return res.end(); } // paramètres conservés, comme Cloudflare
    if (req.method === "POST") { res.writeHead(200); return res.end("ok"); } // simule l’envoi des formulaires (POST /envoyer)
    for (const h of conf.headers || []) if (correspond(h.for, chemin)) for (const [k, v] of Object.entries(h.values)) res.setHeader(k, v);
    let fichier = normalize(join(site, chemin));
    if (!fichier.startsWith(site)) { res.writeHead(403); return res.end(); }
    if (existsSync(fichier) && statSync(fichier).isDirectory()) fichier = join(fichier, "index.html");
    if (!existsSync(fichier) && existsSync(fichier + ".html")) fichier += ".html";
    if (!existsSync(fichier)) { res.writeHead(404, { "Content-Type": types[".html"] }); return res.end(readFileSync(join(site, "404.html"))); }
    res.writeHead(200, { "Content-Type": types[extname(fichier)] || "application/octet-stream" });
    res.end(readFileSync(fichier));
  });
  return new Promise(ok => serveur.listen(port, "127.0.0.1", () => ok(serveur)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) demarrer().then(s => console.log(`http://127.0.0.1:${s.address().port}`));
