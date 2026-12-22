// Siteverify simulé pour les tests qui ne portent pas sur l'anti-robot : le jeton de test est le nom du formulaire.
export const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const SECRET_TEST = "secret-test";
export const avecJeton = champs => ({ "cf-turnstile-response": champs["form-name"] || "jeton-test", ...champs });
export const verdictValide = (init, hostname) =>
  Response.json({ success: true, action: new URLSearchParams(init.body).get("response"), hostname });
