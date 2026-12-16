// Worker Cloudflare du site ITPRO68 (D-022, D-024). Les pages et fichiers sont servis directement par les ressources
// statiques (dist-cloudflare/, avec _headers et _redirects) ; seul POST /envoyer passe par ce code, plus le
// déclencheur planifié qui renvoie les demandes restées en file d'attente.
import { relancerFile, traiterFormulaire } from "./formulaires.js";

export default {
  async fetch(request, env) {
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
