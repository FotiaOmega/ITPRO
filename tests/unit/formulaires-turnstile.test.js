import { afterEach, describe, expect, it, vi } from "vitest";
import { traiterFormulaire } from "../../worker/formulaires.js";

// Vérification anti-robot Cloudflare Turnstile (D-030) : jeton du navigateur contrôlé auprès de siteverify.
const ORIGINE = "https://site.exemple";
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const base = { BREVO_API_KEY: "xkeysib-test", EMAIL_DESTINATAIRE: "guillaume@exemple.fr", EMAIL_EXPEDITEUR: "site@exemple.fr" };
const avecSecret = { ...base, TURNSTILE_SECRET: "secret-test" };

function requete(champs) {
  return new Request(`${ORIGINE}/envoyer`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: ORIGINE, "CF-Connecting-IP": "203.0.113.7" },
    body: new URLSearchParams(champs).toString()
  });
}
const rappel = { "form-name": "rappel-itpro68", "bot-field": "", Prenom: "Jean", Telephone: "06 12 34 56 78" };
const avecJeton = (champs, jeton = "jeton-valide") => ({ ...champs, "cf-turnstile-response": jeton });

let verifications, envois;
/** `verdict` : réponse de siteverify (objet JSON), ou « reseau » pour une panne, ou un nombre pour un statut HTTP. */
function services(verdict = { success: true, action: "rappel-itpro68", hostname: "site.exemple" }) {
  verifications = [];
  envois = [];
  vi.stubGlobal("fetch", vi.fn(async (url, init) => {
    if (url === SITEVERIFY) {
      verifications.push(Object.fromEntries(new URLSearchParams(init.body)));
      if (verdict === "reseau") throw new Error("réseau");
      if (typeof verdict === "number") return new Response("", { status: verdict });
      return Response.json(verdict);
    }
    envois.push(JSON.parse(init.body));
    return new Response("{}", { status: 201 });
  }));
}
afterEach(() => vi.unstubAllGlobals());

describe("vérification anti-robot Turnstile", () => {
  it("sans secret configuré, refuse la demande (503) au lieu de sauter le contrôle : rien n'est vérifié, envoyé ni gardé", async () => {
    services();
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    const FILE = { get: vi.fn(), put: vi.fn() };
    for (const champs of [rappel, avecJeton(rappel)]) {
      const r = await traiterFormulaire(requete(champs), { ...base, FILE });
      expect(r.status).toBe(503);
      expect(await r.json()).toEqual({ ok: false, message: "Envoi indisponible." });
    }
    expect(verifications).toHaveLength(0);
    expect(envois).toHaveLength(0);
    expect(FILE.put).not.toHaveBeenCalled();
    // La panne de configuration se voit dans les journaux, sans aucune donnée du visiteur.
    expect(journal.mock.calls.map(([ligne]) => JSON.parse(ligne))).toEqual([
      { message: "configuration incomplète : demandes refusées", manquants: ["TURNSTILE_SECRET"] },
      { message: "configuration incomplète : demandes refusées", manquants: ["TURNSTILE_SECRET"] }
    ]);
    journal.mockRestore();
  });

  it("avec un jeton valide, vérifie le jeton (secret, jeton, IP) puis transmet la demande", async () => {
    services();
    const r = await traiterFormulaire(requete(avecJeton(rappel)), avecSecret);
    expect(r.status).toBe(200);
    expect(verifications).toEqual([{ secret: "secret-test", response: "jeton-valide", remoteip: "203.0.113.7" }]);
    expect(envois).toHaveLength(1);
  });

  it("refuse une demande sans jeton ou avec un jeton trop long, sans appeler siteverify", async () => {
    services();
    for (const champs of [rappel, avecJeton(rappel, ""), avecJeton(rappel, "x".repeat(2049))]) {
      const r = await traiterFormulaire(requete(champs), avecSecret);
      expect(r.status).toBe(403);
      expect((await r.json()).message).toMatch(/anti-robot/);
    }
    expect(verifications).toHaveLength(0);
    expect(envois).toHaveLength(0);
  });

  it("refuse un jeton rejeté, d'un autre formulaire ou d'un autre site", async () => {
    for (const verdict of [
      { success: false, "error-codes": ["timeout-or-duplicate"] },
      { success: true, action: "demande-rdv-itpro68", hostname: "site.exemple" },
      { success: true, action: "rappel-itpro68", hostname: "autre.exemple" }
    ]) {
      services(verdict);
      const r = await traiterFormulaire(requete(avecJeton(rappel)), avecSecret);
      expect(r.status).toBe(403);
      expect(envois).toHaveLength(0);
    }
  });

  it("refuse la demande si siteverify ne répond pas correctement (le site invite alors à appeler)", async () => {
    for (const verdict of ["reseau", 500]) {
      services(verdict);
      const r = await traiterFormulaire(requete(avecJeton(rappel)), avecSecret);
      expect(r.status).toBe(403);
      expect(envois).toHaveLength(0);
    }
  });

  it("le champ piège reste traité avant la vérification : aucun appel à siteverify pour un robot", async () => {
    services();
    const r = await traiterFormulaire(requete({ ...rappel, "bot-field": "spam" }), avecSecret);
    expect(r.status).toBe(200);
    expect(verifications).toHaveLength(0);
  });

  it("n'inscrit pas le jeton dans le message envoyé à Guillaume", async () => {
    services();
    await traiterFormulaire(requete(avecJeton(rappel)), avecSecret);
    expect(envois[0].textContent).not.toContain("jeton-valide");
  });
});
