import { afterEach, describe, expect, it, vi } from "vitest";
import { relancerFile } from "../../worker/formulaires.js";

// Alerte « demande bloquée » (D-031) : une demande encore en file après 1 h est signalée à Guillaume par un canal
// indépendant de Brevo (liaison d'envoi d'e-mails Cloudflare vers son adresse vérifiée).
const base = { BREVO_API_KEY: "xkeysib-test", EMAIL_DESTINATAIRE: "guillaume@exemple.fr", EMAIL_EXPEDITEUR: "site@exemple.fr" };
const HEURE = 3600_000;

function faireKV() {
  const donnees = new Map();
  return {
    donnees,
    async get(cle) { return donnees.get(cle)?.valeur ?? null; },
    async put(cle, valeur, options = {}) { donnees.set(cle, { valeur, ttl: options.expirationTtl }); },
    async delete(cle) { donnees.delete(cle); },
    async list({ prefix = "", limit = 1000 } = {}) {
      return { keys: [...donnees.keys()].filter(k => k.startsWith(prefix)).sort().slice(0, limit).map(name => ({ name })) };
    }
  };
}
function faireAlerte(echec = false) {
  const envois = [];
  return { envois, async send(message) { envois.push(message); if (echec) throw new Error("E_DELIVERY_FAILED"); return { messageId: "m1" }; } };
}
const message = { sender: { email: base.EMAIL_EXPEDITEUR }, to: [{ email: base.EMAIL_DESTINATAIRE }], subject: "[ITPRO68] Demande de rappel", textContent: "Prenom : Jean\n\nTelephone : 06 12 34 56 78" };
function enFile(kv, ageMs, extra = {}) {
  const cree = Date.now() - ageMs;
  kv.donnees.set(`file:${cree}:a`, { valeur: JSON.stringify({ message, accuse: null, tentatives: 3, cree, ...extra }) });
  return `file:${cree}:a`;
}
const lire = (kv, cle) => JSON.parse(kv.donnees.get(cle).valeur);
function brevo(statut) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: statut })));
}
afterEach(() => vi.unstubAllGlobals());

describe("alerte « demande bloquée »", () => {
  it("prévient Guillaume une seule fois quand une demande attend depuis plus d'une heure", async () => {
    brevo(500);
    const kv = faireKV(), ALERTE = faireAlerte();
    const cle = enFile(kv, HEURE + 60_000);
    await relancerFile({ ...base, FILE: kv, ALERTE });
    expect(ALERTE.envois).toHaveLength(1);
    const alerte = ALERTE.envois[0];
    expect(alerte.to).toBe(base.EMAIL_DESTINATAIRE);
    expect(alerte.from).toEqual({ email: base.EMAIL_EXPEDITEUR, name: "Site ITPRO68" });
    expect(alerte.subject).toBe("[ITPRO68] Demande bloquée : [ITPRO68] Demande de rappel");
    expect(alerte.text).toContain("Telephone : 06 12 34 56 78");
    expect(alerte.text).toMatch(/renvoyée automatiquement/);
    expect(lire(kv, cle).alerte).toBe(true);

    await relancerFile({ ...base, FILE: kv, ALERTE });
    expect(ALERTE.envois).toHaveLength(1);
  });

  it("n'alerte pas avant une heure, ni quand la demande finit par partir", async () => {
    const ALERTE = faireAlerte();
    brevo(500);
    const kv = faireKV();
    enFile(kv, 50 * 60_000);
    await relancerFile({ ...base, FILE: kv, ALERTE });
    brevo(201);
    const kv2 = faireKV();
    enFile(kv2, 2 * HEURE);
    await relancerFile({ ...base, FILE: kv2, ALERTE });
    expect(ALERTE.envois).toHaveLength(0);
    expect([...kv2.donnees.keys()]).toEqual([]);
  });

  it("réessaie l'alerte au passage suivant si son envoi échoue, sans perdre la demande", async () => {
    brevo(500);
    const kv = faireKV(), ALERTE = faireAlerte(true);
    const cle = enFile(kv, 2 * HEURE);
    await relancerFile({ ...base, FILE: kv, ALERTE });
    expect(ALERTE.envois).toHaveLength(1);
    expect(lire(kv, cle).alerte).toBeUndefined();
    expect(lire(kv, cle).tentatives).toBe(4);
  });

  it("sans liaison d'alerte configurée, la file fonctionne comme avant", async () => {
    brevo(500);
    const kv = faireKV();
    const cle = enFile(kv, 2 * HEURE);
    await relancerFile({ ...base, FILE: kv });
    expect(lire(kv, cle).tentatives).toBe(4);
  });
});
