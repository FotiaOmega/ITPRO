import { afterEach, describe, expect, it, vi } from "vitest";
import { relancerFile, traiterFormulaire } from "../../worker/formulaires.js";
import worker from "../../worker/index.js";
import { avecJeton, SECRET_TEST, SITEVERIFY, verdictValide } from "./aide-anti-robot.js";

// Accusé de réception au client, file d'attente en cas d'échec d'envoi et limites d'envoi (D-024).
const ORIGINE = "https://site.exemple";
const base = { BREVO_API_KEY: "xkeysib-test", EMAIL_DESTINATAIRE: "guillaume@exemple.fr", EMAIL_EXPEDITEUR: "site@exemple.fr", TURNSTILE_SECRET: SECRET_TEST };

/** KV en mémoire, avec l'API utilisée par le Worker : métadonnées, 1 000 clés au plus par page, suite par curseur. */
function faireKV() {
  const donnees = new Map();
  return {
    donnees,
    async get(cle) { return donnees.get(cle)?.valeur ?? null; },
    async put(cle, valeur, options = {}) { donnees.set(cle, { valeur, ttl: options.expirationTtl, metadata: options.metadata }); },
    async delete(cle) { donnees.delete(cle); },
    async list({ prefix = "", limit = 1000, cursor } = {}) {
      const cles = [...donnees.keys()].filter(k => k.startsWith(prefix)).sort();
      const fin = Number(cursor || 0) + Math.min(limit, 1000);
      const keys = cles.slice(Number(cursor || 0), fin).map(name => {
        const { metadata } = donnees.get(name);
        return metadata ? { name, metadata } : { name };
      });
      return fin < cles.length ? { keys, list_complete: false, cursor: String(fin) } : { keys, list_complete: true };
    }
  };
}
const fichesEnAttente = kv => [...kv.donnees.keys()].filter(k => k.startsWith("file:"));

function requete(champs, ip = "203.0.113.7", enTetes = {}) {
  return new Request(`${ORIGINE}/envoyer`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: ORIGINE, "CF-Connecting-IP": ip, ...enTetes },
    body: new URLSearchParams(avecJeton(champs)).toString()
  });
}
const rappel = { "form-name": "rappel-itpro68", "bot-field": "", Prenom: "Jean", Telephone: "06 12 34 56 78" };
const rdv = {
  "form-name": "demande-rdv-itpro68", "bot-field": "", Client: "Jean Dupont", email: "jean@exemple.fr",
  Prestations_et_Tarif: "Wi-Fi : 55 €\nDéplacement : 20 €", Creneau: "Samedi matin", Parrainage: "", Message: "Bonjour", Repondre_WhatsApp: "Non"
};

let envois;
/**
 * Brevo simulé : `reponses` donne le statut de chaque appel successif (le dernier se répète) ; « reseau » simule une
 * panne, « jamais » un appel sans réponse, qui ne finit que si le Worker l'abandonne ; une fonction choisit le statut
 * d'après le message reçu.
 */
function brevo(...reponses) {
  envois = [];
  vi.stubGlobal("fetch", vi.fn(async (url, init) => {
    if (url === SITEVERIFY) return verdictValide(init, new URL(ORIGINE).hostname);
    const corps = JSON.parse(init.body);
    envois.push({ url, corps });
    const prevue = reponses[Math.min(envois.length - 1, reponses.length - 1)] ?? 201;
    const r = typeof prevue === "function" ? prevue(corps) : prevue;
    if (r === "reseau") throw new Error("réseau");
    if (r === "jamais") return new Promise((_, refuser) => {
      if (init.signal?.aborted) refuser(init.signal.reason);
    });
    return new Response("{}", { status: r });
  }));
}
afterEach(() => vi.unstubAllGlobals());

describe("accusé de réception au client", () => {
  it("envoie au client un accusé générique ; sa réponse va à l'adresse publique, jamais à la boîte personnelle", async () => {
    brevo(201);
    const r = await traiterFormulaire(requete(rdv), { ...base, FILE: faireKV() });
    expect(r.status).toBe(200);
    expect(envois).toHaveLength(2);
    const ack = envois[1].corps;
    expect(ack.to).toEqual([{ email: "jean@exemple.fr" }]);
    expect(ack.sender.email).toBe(base.EMAIL_EXPEDITEUR);
    expect(ack.replyTo).toEqual({ email: "contact@itpro68.com", name: "Guillaume Kienlen - ITPRO68" });
    expect(JSON.stringify(ack)).not.toContain(base.EMAIL_DESTINATAIRE);
    expect(ack.subject).toBe("ITPRO68 : votre demande est bien arrivée");
    expect(ack.textContent).toContain("06 51 51 41 60");
    expect(ack.textContent).toContain("TVA non applicable, art. 293 B du CGI");
    // Une demande n'engage pas ; droit de rétractation et conditions rappelés sur un support que le client garde (D-040).
    expect(ack.textContent).toContain("ne vous engage pas");
    expect(ack.textContent).toContain("14 jours");
    expect(ack.textContent).toContain(`${ORIGINE}/conditions`);
    expect(ack.textContent).toContain(`${ORIGINE}/confidentialite`);
  });

  it("ne recopie dans l’accusé aucun texte saisi par le visiteur (pas de relais de message vers un tiers)", async () => {
    brevo(201);
    const piege = { ...rdv, Client: "Votre compte est bloqué https://pirate.exemple", Prestations_et_Tarif: "Payez ici : https://pirate.exemple", Creneau: "Appelez le 0899", Message: "Lien piégé" };
    await traiterFormulaire(requete(piege), { ...base, FILE: faireKV() });
    const ack = envois[1].corps;
    for (const texte of ["pirate.exemple", "bloqué", "0899", "Lien piégé"]) expect(JSON.stringify(ack), texte).not.toContain(texte);
  });

  it("n’en envoie pas sans adresse e-mail valide (demande de rappel, adresse absente ou mal formée)", async () => {
    brevo(201);
    await traiterFormulaire(requete(rappel), { ...base, FILE: faireKV() });
    await traiterFormulaire(requete({ ...rdv, email: "" }, "203.0.113.8"), { ...base, FILE: faireKV() });
    await traiterFormulaire(requete({ ...rdv, email: "pas-une-adresse" }, "203.0.113.9"), { ...base, FILE: faireKV() });
    expect(envois.map(e => e.corps.to[0].email)).toEqual([base.EMAIL_DESTINATAIRE, base.EMAIL_DESTINATAIRE, base.EMAIL_DESTINATAIRE]);
  });

  it("un échec de l’accusé n’empêche pas la transmission à Guillaume", async () => {
    brevo(201, 500);
    const kv = faireKV();
    const r = await traiterFormulaire(requete(rdv), { ...base, FILE: kv });
    expect(r.status).toBe(200);
    expect(fichesEnAttente(kv)).toHaveLength(0);
  });

  it("n’envoie qu’un accusé par adresse et par période (pas de bombardement d’une boîte tierce)", async () => {
    brevo(201);
    const env = { ...base, FILE: faireKV() };
    await traiterFormulaire(requete(rdv, "203.0.113.20"), env);
    await traiterFormulaire(requete(rdv, "203.0.113.21"), env);
    const versClient = envois.filter(e => e.corps.to[0].email === "jean@exemple.fr");
    expect(versClient).toHaveLength(1);
    expect(envois.filter(e => e.corps.to[0].email === base.EMAIL_DESTINATAIRE)).toHaveLength(2);
  });

  it("une même boîte ne reçoit pas plusieurs accusés en variant l’écriture de l’adresse", async () => {
    brevo(201);
    const env = { ...base, FILE: faireKV() };
    const variantes = ["jean@exemple.fr", "Jean@Exemple.fr", "jean+1@exemple.fr", "jean+promo@EXEMPLE.fr"];
    for (const [i, email] of variantes.entries()) await traiterFormulaire(requete({ ...rdv, email }, `203.0.113.${40 + i}`), env);
    expect(envois.filter(e => e.corps.to[0].email !== base.EMAIL_DESTINATAIRE)).toHaveLength(1);
  });

  it("plafonne le nombre total d’accusés par heure (30), toutes adresses confondues", async () => {
    brevo(201);
    const env = { ...base, FILE: faireKV() };
    for (let i = 0; i < 35; i++) await traiterFormulaire(requete({ ...rdv, email: `client${i}@exemple.fr` }, `198.18.${i}.1`), env);
    expect(envois.filter(e => e.corps.to[0].email !== base.EMAIL_DESTINATAIRE)).toHaveLength(30);
    expect(envois.filter(e => e.corps.to[0].email === base.EMAIL_DESTINATAIRE)).toHaveLength(35);
  });

  it("fenêtre fixe : un accusé de plus ne repousse pas la remise à zéro du plafond horaire", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-21T08:00:00Z"));
      brevo(201);
      const kv = faireKV();
      const env = { ...base, FILE: kv };
      const accuses = () => envois.filter(e => e.corps.to[0].email !== base.EMAIL_DESTINATAIRE).length;
      let n = 0;
      const demander = () => traiterFormulaire(requete({ ...rdv, email: `fenetre${++n}@exemple.fr` }, `198.19.${n}.1`), env);

      await demander();
      const debut = JSON.parse(kv.donnees.get("ack:total").valeur);
      expect(debut).toEqual({ n: 1, fin: Date.now() + 3600_000 });
      // Une demande toutes les 2 minutes : l'échéance reste celle de la première, la durée de vie restante diminue.
      for (let i = 0; i < 29; i++) { vi.advanceTimersByTime(120_000); await demander(); }
      expect(JSON.parse(kv.donnees.get("ack:total").valeur)).toEqual({ n: 30, fin: debut.fin });
      expect(kv.donnees.get("ack:total").ttl).toBe(120);
      await demander();
      expect(accuses()).toBe(30);
      // Passé l'heure comptée depuis la première demande, le compteur repart de zéro même sans silence.
      vi.setSystemTime(debut.fin + 1000);
      await demander();
      expect(accuses()).toBe(31);
      expect(JSON.parse(kv.donnees.get("ack:total").valeur).n).toBe(1);
    } finally { vi.useRealTimers(); }
  });

  it("un compteur à l’ancien format (simple nombre) ouvre une nouvelle fenêtre", async () => {
    brevo(201);
    const kv = faireKV();
    await kv.put("ack:total", "30");
    await traiterFormulaire(requete(rdv), { ...base, FILE: kv });
    expect(envois.filter(e => e.corps.to[0].email === "jean@exemple.fr")).toHaveLength(1);
    expect(JSON.parse(kv.donnees.get("ack:total").valeur).n).toBe(1);
  });

  it("si le stockage KV est indisponible (quota atteint), la demande part quand même, sans accusé", async () => {
    brevo(201);
    const kv = faireKV();
    kv.put = async () => { throw new Error("quota KV dépassé"); };
    const r = await traiterFormulaire(requete(rdv), { ...base, FILE: kv });
    expect(r.status).toBe(200);
    expect(envois.map(e => e.corps.to[0].email)).toEqual([base.EMAIL_DESTINATAIRE]);
  });

  it("si seule la lecture des compteurs échoue, la demande part mais aucun accusé (pas de garde-fou, pas d'accusé)", async () => {
    brevo(201);
    const kv = faireKV();
    kv.get = async () => { throw new Error("lecture KV en panne"); };
    for (let i = 0; i < 3; i++) {
      const r = await traiterFormulaire(requete(rdv), { ...base, FILE: kv });
      expect(r.status).toBe(200);
    }
    expect(envois.map(e => e.corps.to[0].email)).toEqual(Array(3).fill(base.EMAIL_DESTINATAIRE));
  });
});

describe("file d’attente en cas d’échec d’envoi", () => {
  it("garde la demande en attente et répond 202 quand Brevo refuse ou ne répond pas", async () => {
    for (const panne of [500, 401, "reseau"]) {
      brevo(panne);
      const kv = faireKV();
      const r = await traiterFormulaire(requete(rdv), { ...base, FILE: kv });
      expect(r.status, String(panne)).toBe(202);
      expect(await r.json()).toEqual({ ok: true });
      expect(fichesEnAttente(kv), String(panne)).toHaveLength(1);
    }
  });

  it("sans le script de la page, la confirmation dit que la demande attend encore d'être transmise", async () => {
    const versPage = async statut => {
      brevo(statut);
      const r = await traiterFormulaire(requete(rappel, undefined, { Accept: "text/html" }), { ...base, FILE: faireKV() });
      return [r.status, r.headers.get("location")];
    };
    expect(await versPage(201)).toEqual([303, "/merci.html"]);
    expect(await versPage(500)).toEqual([303, "/merci.html#en-attente"]);
  });

  it("la demande en attente expire au bout de 7 jours (pas de conservation indéfinie)", async () => {
    brevo(500);
    const kv = faireKV();
    await traiterFormulaire(requete(rdv), { ...base, FILE: kv });
    expect(kv.donnees.get(fichesEnAttente(kv)[0]).ttl).toBe(7 * 86400);
  });

  it("sans file d’attente configurée, l’échec reste signalé au visiteur (502)", async () => {
    brevo(500);
    expect((await traiterFormulaire(requete(rdv), base)).status).toBe(502);
  });

  it("un secret manquant reste une erreur visible (503) : rien n’est mis en attente", async () => {
    brevo(201);
    const kv = faireKV();
    expect((await traiterFormulaire(requete(rdv), { FILE: kv, EMAIL_DESTINATAIRE: "a@b.fr", EMAIL_EXPEDITEUR: "c@d.fr" })).status).toBe(503);
    expect(fichesEnAttente(kv)).toHaveLength(0);
  });

  it("la reprise transmet la demande, envoie l’accusé et vide la file", async () => {
    brevo(500);
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    await traiterFormulaire(requete(rdv), env);
    brevo(201);
    await relancerFile(env);
    expect(fichesEnAttente(kv)).toHaveLength(0);
    expect(envois.map(e => e.corps.to[0].email)).toEqual([base.EMAIL_DESTINATAIRE, "jean@exemple.fr"]);
    expect(envois[0].corps.subject).toBe("[ITPRO68] Nouvelle demande de rendez-vous");
  });

  it("la reprise garde la demande tant que Brevo échoue, et compte les tentatives", async () => {
    brevo(500);
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    await traiterFormulaire(requete(rdv), env);
    await relancerFile(env);
    await relancerFile(env);
    const [cle] = fichesEnAttente(kv);
    expect(JSON.parse(await kv.get(cle)).tentatives).toBe(2);
  });

  it("la reprise ne traite pas plus de 20 demandes par passage", async () => {
    brevo(500);
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    for (let i = 0; i < 25; i++) await kv.put(`file:${String(i).padStart(3, "0")}`, JSON.stringify({ message: { to: [{ email: "g@e.fr" }], subject: "s", textContent: "t", sender: { email: "s@e.fr" } }, ack: null, tentatives: 0, cree: Date.now() }));
    await relancerFile(env);
    expect(envois).toHaveLength(20);
  });

  /** File telle que la laisse la version en ligne : aucune métadonnée, rang = ordre d'arrivée. */
  const remplirFile = async (kv, objets, { cree = Date.now(), premierRang = 0 } = {}) => {
    for (const [rang, objet] of objets.entries()) {
      const message = { to: [{ email: "g@e.fr" }], subject: objet, textContent: "t", sender: { email: "s@e.fr" } };
      await kv.put(`file:${String(premierRang + rang).padStart(13, "0")}:x`, JSON.stringify({ message, accuse: null, tentatives: 0, cree }));
    }
  };
  const objetsEnvoyes = () => envois.map(e => e.corps.subject);

  it("vingt demandes toujours refusées n'empêchent pas les suivantes de partir au passage d'après", async () => {
    brevo(message => (message.subject === "refusée" ? 400 : 201));
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    const suivantes = ["suivante 1", "suivante 2", "suivante 3", "suivante 4", "suivante 5"];
    await remplirFile(kv, [...Array(20).fill("refusée"), ...suivantes]);
    await relancerFile(env);
    await relancerFile(env);
    // Les demandes jamais reprises d'abord et, entre elles, la plus ancienne d'abord.
    expect(objetsEnvoyes().slice(20, 25)).toEqual(suivantes);
    expect(fichesEnAttente(kv)).toHaveLength(20);
  });

  it.each([
    { cas: "vingt nouvelles sont refusées", avant: ["valable"], apres: Array(20).fill("refusée") },
    { cas: "vingt plus anciennes sont refusées", avant: [...Array(20).fill("refusée"), "valable"], apres: [] }
  ])("une demande valable gardée pendant une longue panne garde son tour, même si $cas", async ({ avant, apres }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      let panne = true;
      brevo(message => (panne ? 503 : message.subject === "refusée" ? 400 : 201));
      const kv = faireKV();
      const env = { ...base, FILE: kv };
      const passage = async () => { await relancerFile(env); vi.advanceTimersByTime(15 * 60_000); };
      await remplirFile(kv, avant);
      for (let i = 0; i < 8; i++) await passage();
      await remplirFile(kv, apres, { premierRang: avant.length });
      panne = false;
      envois.length = 0;
      await passage();
      await passage();
      expect(objetsEnvoyes().filter(objet => objet === "valable")).toHaveLength(1);
      expect(fichesEnAttente(kv)).toHaveLength(20);
    } finally { vi.useRealTimers(); }
  });

  /** Délais écoulés tout de suite, pour ne pas attendre dans le test ; `delais` garde les durées demandées. */
  const delaisEcoules = () => vi.spyOn(AbortSignal, "timeout").mockImplementation(() => AbortSignal.abort());
  const auPlusTard = (promesse, sinon) => Promise.race([promesse, new Promise(ok => setTimeout(ok, 500, sinon))]);

  it("un dépôt auquel Brevo ne répond pas est mis en file avant que la page du visiteur n'abandonne (15 secondes)", async () => {
    const delais = delaisEcoules();
    try {
      brevo("jamais");
      const kv = faireKV();
      const r = await auPlusTard(traiterFormulaire(requete(rappel), { ...base, FILE: kv }), { status: "aucune réponse" });
      expect(r.status).toBe(202);
      expect(fichesEnAttente(kv)).toHaveLength(1);
      // Contrôle anti-robot, puis Brevo.
      expect(delais.mock.calls).toEqual([[10_000], [10_000]]);
    } finally { delais.mockRestore(); }
  });

  it("une reprise à laquelle Brevo ne répond jamais est abandonnée : les demandes suivantes partent", async () => {
    const delais = delaisEcoules();
    try {
      brevo(message => (message.subject === "sans réponse" ? "jamais" : 201));
      const kv = faireKV();
      await remplirFile(kv, ["sans réponse", "suivante"]);
      expect(await auPlusTard(relancerFile({ ...base, FILE: kv }).then(() => "passage terminé"), "passage bloqué")).toBe("passage terminé");
      expect(objetsEnvoyes()).toEqual(["sans réponse", "suivante"]);
      expect(fichesEnAttente(kv)).toHaveLength(1);
      // Aucun visiteur n'attend : une confirmation lente ne doit pas provoquer un second envoi au passage suivant.
      expect(delais.mock.calls).toEqual([[30_000], [30_000]]);
    } finally { delais.mockRestore(); }
  });

  it("une reprise refusée ne prolonge pas la conservation : 7 jours après la création de la demande", async () => {
    brevo(400);
    const kv = faireKV();
    await remplirFile(kv, ["refusée"], { cree: Date.now() - 5 * 86_400_000 });
    await relancerFile({ ...base, FILE: kv });
    const [{ ttl }] = kv.donnees.values();
    expect(ttl).toBeGreaterThan(2 * 86_400 - 60);
    expect(ttl).toBeLessThanOrEqual(2 * 86_400);
  });

  it("aucune demande n'est oubliée quand la file dépasse les 1 000 clés que KV renvoie par page", async () => {
    brevo(message => (message.subject === "dernière" ? 201 : 400));
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    await remplirFile(kv, [...Array(1000).fill("refusée"), "dernière"]);
    for (let passage = 0; passage < 51; passage++) await relancerFile(env);
    expect(objetsEnvoyes().filter(objet => objet === "dernière")).toHaveLength(1);
  });

  it("chaque demande bloquée depuis plus d'une heure déclenche son alerte, même au-delà des vingt premières", async () => {
    brevo(400);
    const kv = faireKV();
    const alertes = [];
    const env = { ...base, FILE: kv, ALERTE: { async send(alerte) { alertes.push(alerte.subject); } } };
    await remplirFile(kv, Array.from({ length: 25 }, (_, i) => `demande ${i}`), { cree: Date.now() - 2 * 3600_000 });
    await relancerFile(env);
    await relancerFile(env);
    expect(new Set(alertes).size).toBe(25);
    expect(alertes).toHaveLength(25);
  });

  it("une entrée illisible dans la file ne bloque pas les demandes suivantes, et elle est retirée", async () => {
    brevo(500);
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    await kv.put("file:0000000000000:abime", "{pas du json");
    await traiterFormulaire(requete(rdv), env);
    brevo(201);
    await expect(relancerFile(env)).resolves.toBeUndefined();
    expect(envois.map(e => e.corps.to[0].email)).toEqual([base.EMAIL_DESTINATAIRE, "jean@exemple.fr"]);
    expect(fichesEnAttente(kv)).toHaveLength(0);
  });

  it("une panne passagère du stockage sur une demande n'empêche pas la reprise des autres", async () => {
    brevo(500);
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    await traiterFormulaire(requete(rdv), env);
    await traiterFormulaire(requete({ ...rdv, Client: "Marie Martin" }, "203.0.113.20"), env);
    const [premiere] = fichesEnAttente(kv);
    const lire = kv.get.bind(kv);
    kv.get = async cle => { if (cle === premiere) throw new Error("KV indisponible"); return lire(cle); };
    brevo(201);
    await expect(relancerFile(env)).resolves.toBeUndefined();
    expect(envois.filter(e => e.corps.to[0].email === base.EMAIL_DESTINATAIRE)).toHaveLength(1);
    expect(fichesEnAttente(kv)).toEqual([premiere]);
  });

  it("la reprise ne fait rien sans secrets ou sans file", async () => {
    brevo(201);
    await relancerFile({ ...base });
    await relancerFile({ FILE: faireKV() });
    expect(envois).toHaveLength(0);
  });

  it("le Worker lance la reprise à chaque déclenchement planifié", async () => {
    brevo(500);
    const kv = faireKV();
    const env = { ...base, FILE: kv };
    await traiterFormulaire(requete(rdv), env);
    brevo(201);
    const attente = [];
    await worker.scheduled({}, env, { waitUntil: p => attente.push(p) });
    await Promise.all(attente);
    expect(fichesEnAttente(kv)).toHaveLength(0);
  });
});

describe("limite d’envois par adresse IP", () => {
  it("refuse (429) au-delà de 10 demandes par heure depuis la même adresse, sans rien envoyer", async () => {
    brevo(201);
    const env = { ...base, FILE: faireKV() };
    for (let i = 0; i < 10; i++) expect((await traiterFormulaire(requete(rappel, "198.51.100.1"), env)).status).toBe(200);
    const avant = envois.length;
    expect((await traiterFormulaire(requete(rappel, "198.51.100.1"), env)).status).toBe(429);
    expect(envois).toHaveLength(avant);
    expect((await traiterFormulaire(requete(rappel, "198.51.100.2"), env)).status).toBe(200);
  });

  it("les demandes invalides et le champ piège ne consomment pas la limite", async () => {
    brevo(201);
    const env = { ...base, FILE: faireKV() };
    for (let i = 0; i < 15; i++) {
      await traiterFormulaire(requete({ ...rappel, Telephone: "" }, "198.51.100.3"), env);
      await traiterFormulaire(requete({ ...rappel, "bot-field": "x" }, "198.51.100.3"), env);
    }
    expect((await traiterFormulaire(requete(rappel, "198.51.100.3"), env)).status).toBe(200);
  });
});
