import { afterEach, describe, expect, it, vi } from "vitest";
import { traiterFormulaire } from "../../worker/formulaires.js";
import worker from "../../worker/index.js";
import { avecJeton, SECRET_TEST, SITEVERIFY, verdictValide } from "./aide-anti-robot.js";

// Worker Cloudflare qui remplace Netlify Forms (D-022) : POST /envoyer → e-mail via Brevo.
const ORIGINE = "https://itpro68.pages.dev";
const env = { BREVO_API_KEY: "xkeysib-test", EMAIL_DESTINATAIRE: "guillaume@exemple.fr", EMAIL_EXPEDITEUR: "site@exemple.fr", TURNSTILE_SECRET: SECRET_TEST };

function requete(champs, { origine = ORIGINE, accept = "*/*", type = "application/x-www-form-urlencoded", corps } = {}) {
  const headers = { "Content-Type": type, Accept: accept };
  if (origine) headers.Origin = origine;
  return new Request(`${ORIGINE}/envoyer`, { method: "POST", headers, body: corps ?? new URLSearchParams(avecJeton(champs)).toString() });
}
const rappel = { "form-name": "rappel-itpro68", "bot-field": "", Prenom: "Jean", Telephone: "06 12 34 56 78" };
const rdv = {
  "form-name": "demande-rdv-itpro68", "bot-field": "", subject: "[ITPRO68] Nouvelle demande", Client: "Jean Dupont",
  email: "jean@exemple.fr", Prestations_et_Tarif: "Wi-Fi : 55 €\nDéplacement : 20 €", Creneau: "Samedi matin",
  Parrainage: "", Message: "Bonjour", Repondre_WhatsApp: "Non"
};

let envois;
function brevo(statut = 201) {
  envois = [];
  vi.stubGlobal("fetch", vi.fn(async (url, init) => {
    if (url === SITEVERIFY) return verdictValide(init, new URL(ORIGINE).hostname);
    envois.push({ url, init, corps: JSON.parse(init.body) });
    return new Response("{}", { status: statut });
  }));
}
afterEach(() => vi.unstubAllGlobals());

describe("formulaires (worker/formulaires.js)", () => {
  it.each([
    ["rappel-itpro68", "[ITPRO68] Demande de rappel"],
    ["rappel-pro-itpro68", "[ITPRO68 Pro] Demande de rappel"]
  ])("transmet %s à Guillaume sans mention de tarif ni d’estimation", async (formulaire, objet) => {
    brevo();
    const r = await traiterFormulaire(requete({ ...rappel, "form-name": formulaire }), env);
    expect(r.status).toBe(200);
    expect(envois).toHaveLength(1);
    const { url, init, corps } = envois[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.headers["api-key"]).toBe(env.BREVO_API_KEY);
    expect(corps.to).toEqual([{ email: env.EMAIL_DESTINATAIRE }]);
    expect(corps.sender.email).toBe(env.EMAIL_EXPEDITEUR);
    expect(corps.subject).toBe(objet);
    expect(corps.textContent).toContain("Prenom : Jean");
    expect(corps.textContent).toContain("Telephone : 06 12 34 56 78");
    expect(corps.textContent).not.toMatch(/tarif|simulateur|estimation/i);
  });

  it("transmet une demande de rendez-vous, avec réponse possible au client", async () => {
    brevo();
    const r = await traiterFormulaire(requete(rdv), env);
    expect(r.status).toBe(200);
    const { corps } = envois[0];
    expect(corps.subject).toBe("[ITPRO68] Nouvelle demande de rendez-vous");
    expect(corps.replyTo).toEqual({ email: "jean@exemple.fr", name: "Jean Dupont" });
    expect(corps.textContent).toContain("Prestations_et_Tarif : Wi-Fi : 55 €\nDéplacement : 20 €");
  });

  it.each(["demande-rdv-itpro68", "demande-pro-itpro68"])(
    "précise à Guillaume et au client les limites de l’estimation du simulateur pour %s",
    async formulaire => {
      brevo();
      const FILE = { get: vi.fn().mockResolvedValue(null), put: vi.fn() };
      const r = await traiterFormulaire(requete({ ...rdv, "form-name": formulaire }), { ...env, FILE });
      expect(r.status).toBe(200);
      expect(envois).toHaveLength(2);
      const [demande, accuse] = envois.map(envoi => envoi.corps);
      expect(demande.to).toEqual([{ email: env.EMAIL_DESTINATAIRE }]);
      expect(accuse.to).toEqual([{ email: rdv.email }]);
      for (const message of [demande, accuse]) {
        expect(message.textContent).toContain("simulateur est une estimation indicative non contractuelle");
        expect(message.textContent).toContain("soumis à validation et peut être recalculé côté serveur");
      }
      expect(demande.textContent).toContain(rdv.Prestations_et_Tarif);
      expect(accuse.textContent).not.toContain(rdv.Prestations_et_Tarif);
    }
  );

  it("fixe l’objet côté serveur : un objet ou des retours à la ligne envoyés par le visiteur sont ignorés", async () => {
    brevo();
    await traiterFormulaire(requete({ ...rdv, subject: "Pub\r\nBcc: victime@exemple.fr" }), env);
    expect(envois[0].corps.subject).toBe("[ITPRO68] Nouvelle demande de rendez-vous");
    expect(envois[0].corps.textContent).not.toContain("Bcc:");
  });

  it("n’utilise pas une adresse invalide comme adresse de réponse", async () => {
    brevo();
    await traiterFormulaire(requete({ ...rdv, email: "pas-une-adresse\nBcc: x@y" }), env);
    expect(envois[0].corps.replyTo).toBeUndefined();
  });

  it("ignore en silence un robot qui remplit le champ piège", async () => {
    brevo();
    const r = await traiterFormulaire(requete({ ...rappel, "bot-field": "spam" }), env);
    expect(r.status).toBe(200);
    expect(envois).toHaveLength(0);
  });

  it("refuse un formulaire inconnu, un champ obligatoire vide ou un type de contenu inattendu", async () => {
    brevo();
    expect((await traiterFormulaire(requete({ ...rappel, "form-name": "autre" }), env)).status).toBe(400);
    expect((await traiterFormulaire(requete({ ...rappel, Telephone: " " }), env)).status).toBe(400);
    expect((await traiterFormulaire(requete(rappel, { type: "application/json", corps: "{}" }), env)).status).toBe(415);
    expect(envois).toHaveLength(0);
  });

  it("refuse un envoi depuis un autre site", async () => {
    brevo();
    const r = await traiterFormulaire(requete(rappel, { origine: "https://pirate.exemple" }), env);
    expect(r.status).toBe(403);
    expect(envois).toHaveLength(0);
  });

  it("refuse un corps trop volumineux", async () => {
    brevo();
    const r = await traiterFormulaire(requete({ ...rdv, Message: "x".repeat(30_000) }), env);
    expect(r.status).toBe(413);
    expect(envois).toHaveLength(0);
  });

  it("signale l’échec (le site invite alors à appeler) si Brevo refuse ou n’est pas configuré", async () => {
    brevo(401);
    expect((await traiterFormulaire(requete(rappel), env)).status).toBe(502);
    brevo();
    expect((await traiterFormulaire(requete(rappel), {})).status).toBe(503);
  });

  it("sans JavaScript, renvoie vers la page de confirmation", async () => {
    brevo();
    const r = await traiterFormulaire(requete(rappel, { accept: "text/html,application/xhtml+xml" }), env);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/merci.html");
  });

  it("le Worker ne traite que POST /envoyer et laisse les fichiers du site aux ressources statiques", async () => {
    brevo();
    const ASSETS = { fetch: vi.fn(async () => new Response("page")) };
    expect((await worker.fetch(requete(rappel), { ...env, ASSETS })).status).toBe(200);
    expect(envois).toHaveLength(1);
    expect((await worker.fetch(new Request(`${ORIGINE}/envoyer`), { ...env, ASSETS })).status).toBe(405);
    expect(await (await worker.fetch(new Request(`${ORIGINE}/pro`), { ...env, ASSETS })).text()).toBe("page");
    expect(ASSETS.fetch).toHaveBeenCalledTimes(1);
  });
});
