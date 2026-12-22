// Worker Cloudflare du site ITPRO68 (D-022, D-024). Les pages et fichiers sont servis directement par les ressources
// statiques (dist-cloudflare/, avec _headers et _redirects). Ce code gère les formulaires, l'espace client et le
// déclencheur planifié qui renvoie les demandes restées en file d'attente.
import { relancerFile, traiterFormulaire } from "./formulaires.js";
import { espace, PRIVE, SANS_PAGE } from "./espace.js";
export { EspaceClient } from "./espace.js";

const DOMAINE_PUBLIC = ["itpro68.com", "www.itpro68.com"];
// Fichiers servis par le portail avec leur cache habituel, en plus de /portail/assets/ : icônes, installation, anti-robot.
const FICHIERS_PORTAIL = ["/favicon.svg", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/portail/manifest.webmanifest", "/anti-robot.js", "/services.js"];
const NON_INDEXE = { "X-Robots-Tag": PRIVE["X-Robots-Tag"] };

function avecEntetes(reponse, entetes) {
  const copie = new Response(reponse.body, reponse);
  for (const [nom, valeur] of Object.entries(entetes)) copie.headers.set(nom, valeur);
  return copie;
}

async function portail(request, env, url) {
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: SANS_PAGE });
  if (["/", "/connexion", "/compte"].includes(url.pathname)) {
    return avecEntetes(await env.ASSETS.fetch(new Request(url.origin + "/portail/", { method: request.method })), PRIVE);
  }
  // Lecture permise : un moteur ne tient compte de « noindex » que s'il a le droit de lire l'adresse.
  if (url.pathname === "/robots.txt") return new Response("User-agent: *\nAllow: /\n", { headers: SANS_PAGE });
  if (!url.pathname.startsWith("/portail/assets/") && !FICHIERS_PORTAIL.includes(url.pathname)) {
    return new Response(null, { status: 302, headers: { ...SANS_PAGE, Location: url.origin + "/connexion" } });
  }
  const fichier = await env.ASSETS.fetch(request);
  return avecEntetes(fichier, fichier.status >= 400 ? PRIVE : NON_INDEXE);
}

async function site(request, env, url) {
  if (url.pathname.startsWith("/portail/")) return Response.redirect("https://espace.itpro68.com/connexion", 302);
  if (url.pathname === "/envoyer") {
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    return traiterFormulaire(request, env);
  }
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/espace/")) return espace(request, env);
    if (url.hostname === "espace.itpro68.com") return portail(request, env, url);
    const reponse = await site(request, env, url);
    // Seul le domaine public peut être indexé : toute autre adresse du Worker (workers.dev, aperçus) porte « noindex ».
    return DOMAINE_PUBLIC.includes(url.hostname) ? reponse : avecEntetes(reponse, NON_INDEXE);
  },
  async scheduled(_evenement, env, ctx) {
    ctx.waitUntil(relancerFile(env));
  }
};
