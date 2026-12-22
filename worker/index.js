// Worker Cloudflare du site ITPRO68 (D-022, D-024). Les pages et fichiers sont servis directement par les ressources
// statiques (dist-cloudflare/, avec _headers et _redirects). Ce code gère les formulaires, l'espace client et le
// déclencheur planifié qui renvoie les demandes restées en file d'attente.
import { relancerFile, traiterFormulaire } from "./formulaires.js";
import { espace } from "./espace.js";
export { EspaceClient } from "./espace.js";

// Fichiers servis par le portail avec leur cache habituel, en plus de /portail/assets/ : icônes, installation, anti-robot.
const FICHIERS_PORTAIL = ["/favicon.svg", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/portail/manifest.webmanifest", "/anti-robot.js", "/services.js"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/espace/")) return espace(request, env);
    if (url.hostname === "espace.itpro68.com") {
      if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });
      if (["/", "/connexion", "/compte"].includes(url.pathname)) {
        const page = await env.ASSETS.fetch(new Request(url.origin + "/portail/", { method: request.method }));
        const headers = new Headers(page.headers);
        headers.set("Cache-Control", "private, no-store");
        headers.set("X-Robots-Tag", "noindex, nofollow");
        // Jamais « no-referrer » : Safari enverrait « Origin: null », que le contrôle d'origine refuse.
        headers.set("Referrer-Policy", "same-origin");
        return new Response(page.body, { status: page.status, headers });
      }
      if (url.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n");
      if (!url.pathname.startsWith("/portail/assets/") && !FICHIERS_PORTAIL.includes(url.pathname)) {
        return Response.redirect(url.origin + "/connexion", 302);
      }
      return env.ASSETS.fetch(request);
    }
    if (url.pathname.startsWith("/portail/")) return Response.redirect("https://espace.itpro68.com/connexion", 302);
    if (new URL(request.url).pathname === "/envoyer") {
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
      return traiterFormulaire(request, env);
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(_evenement, env, ctx) {
    ctx.waitUntil(relancerFile(env));
  }
};
