// Worker Cloudflare du site ITPRO68 (D-022). Les pages et fichiers sont servis directement par les ressources
// statiques (dist-cloudflare/, avec _headers et _redirects) ; seul POST /envoyer passe par ce code.
import { traiterFormulaire } from "./formulaires.js";

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/envoyer") {
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
      return traiterFormulaire(request, env);
    }
    return env.ASSETS.fetch(request);
  }
};
