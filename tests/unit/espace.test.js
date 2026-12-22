import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { espace, empreinte } from "../../worker/espace.js";
import { adresse, espaceEnMemoire, origine } from "../aide-espace.js";

let instance, messages, env, db, grant, sign, publier;

const appel = (route, data, cookie = "", origin = origine) => espace(new Request(origine + "/api/espace/" + route, {
  method: data ? "POST" : "GET",
  headers: { "content-type": "application/json", "cf-connecting-ip": "192.0.2.1", origin, cookie },
  body: data && JSON.stringify(data)
}), env);
const biscuit = r => r.headers.get("set-cookie").split(";")[0];
async function connexion(email = adresse) {
  const def = await appel("code", { email, token: "ok" });
  expect(def.status).toBe(202);
  const challenge = biscuit(def);
  const code = messages.at(-1).textContent.match(/\b\d{8}\b/)[0];
  return { challenge, code, verifier: () => appel("verifier", { code }, challenge) };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  let services;
  ({ instance, messages, env, db, grant, sign, publier, services } = await espaceEnMemoire());
  vi.stubGlobal("fetch", services);
});
afterEach(() => { db.close(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("ne révèle pas les adresses inscrites et refuse les autres origines et les robots", async () => {
  expect((await appel("code", { email: adresse, token: "ok" }, "", "https://autre.fr")).status).toBe(403);
  expect((await appel("code", { email: adresse, token: "refus" })).status).toBe(403);
  const absent = await appel("code", { email: adresse, token: "ok" });
  expect(absent.status).toBe(202);
  expect(messages).toHaveLength(0);
  expect((await publier()).ok).toBe(true);
  vi.setSystemTime(Date.now() + 61_000);
  const present = await appel("code", { email: adresse, token: "ok" });
  expect(await absent.text()).toBe(await present.text());
  expect(messages).toHaveLength(1);
});

it("lie le code à un navigateur, le consomme une seule fois et isole les dossiers", async () => {
  await publier();
  await publier({ grant: crypto.randomUUID(), email: await empreinte("autre@example.org"), visits: [] });
  const c = await connexion();
  expect((await appel("verifier", { code: c.code })).status).toBe(401);
  const responses = await Promise.all([c.verifier(), c.verifier()]);
  expect(responses.map(r => r.status).sort()).toEqual([200,401]);
  const ok = responses.find(r => r.ok);
  expect(ok.headers.get("set-cookie")).toMatch(/Secure.*HttpOnly.*SameSite=Strict/);
  const cookie = biscuit(ok);
  const session = await appel("session", null, cookie);
  expect(session.headers.get("cache-control")).toContain("no-store");
  expect((await session.json()).visits.map(v => v.label)).toEqual(["Wi-Fi"]);
  await appel("quitter", {}, cookie);
  expect((await appel("session", null, cookie)).status).toBe(401);
});

it("limite les essais et rejette un code expiré", async () => {
  await publier();
  const c = await connexion();
  for (let n = 0; n < 5; n++) await appel("verifier", { code: c.code === "00000000" ? "11111111" : "00000000" }, c.challenge);
  expect((await c.verifier()).status).toBe(401);
  vi.setSystemTime(Date.now() + 61_000);
  const autre = await connexion();
  vi.setSystemTime(Date.now() + 601_000);
  expect((await autre.verifier()).status).toBe(401);
});

it("refuse les publications non signées, les rejeux, et coupe une session dès la révocation", async () => {
  expect((await appel("manager", {})).status).toBe(403);
  expect((await publier({ at: Date.now() - 150_000 })).status).toBe(403);
  expect((await publier()).ok).toBe(true);
  const c = await connexion();
  const cookie = biscuit(await c.verifier());
  expect((await publier({ version: 2, visits: [] })).ok).toBe(true);
  expect((await publier()).ok).toBe(false);
  expect((await (await appel("session", null, cookie)).json()).visits).toHaveLength(0);
  expect((await espace(await sign({ grant, revoke: true }), env)).ok).toBe(true);
  expect((await appel("session", null, cookie)).status).toBe(401);
  expect((await publier({ version: 3 })).ok).toBe(false);
});

it("révoque toutes les sessions et le code en attente de A sans interrompre B, même après une relance", async () => {
  const autre = "b@example.org";
  await publier();
  await publier({ grant: crypto.randomUUID(), email: await empreinte(autre), visits: [{ label: "Dossier B" }] });
  const sessionA = biscuit(await (await connexion()).verifier());
  const sessionB = biscuit(await (await connexion(autre)).verifier());
  vi.setSystemTime(Date.now() + 61_000);
  const sessionA2 = biscuit(await (await connexion()).verifier());
  vi.setSystemTime(Date.now() + 61_000);
  const attente = await connexion();
  const lire = session => appel("session", null, session);
  const titres = async session => (await (await lire(session)).json()).visits.map(v => v.label);
  expect(await titres(sessionA)).toEqual(["Wi-Fi"]);
  expect(await titres(sessionA2)).toEqual(["Wi-Fi"]);
  expect(await titres(sessionB)).toEqual(["Dossier B"]);
  const enVol = await sign({ grant, version: 2, email: await empreinte(adresse), visits: [] });
  const revoquer = async () => espace(await sign({ grant, revoke: true }), env);
  const confirmation = await revoquer();
  expect(confirmation.status).toBe(200);
  expect((await lire(sessionA)).status).toBe(401);
  expect((await lire(sessionA2)).status).toBe(401);
  expect((await attente.verifier()).status).toBe(401);
  expect((await espace(enVol, env)).status).toBe(409);
  expect(await confirmation.json()).toEqual({ revoked: grant });
  expect(await (await revoquer()).json()).toEqual({ revoked: grant });
  // Dépasser le délai anti-double-clic pour tester la révocation elle-même.
  vi.setSystemTime(Date.now() + 61_000);
  const n = messages.length;
  expect((await appel("code", { email: adresse, token: "ok" })).status).toBe(202);
  expect(messages).toHaveLength(n);
  expect(db.prepare("SELECT count(*) AS n FROM defis WHERE dossier=?").get(grant).n).toBe(0);
  expect(await titres(sessionB)).toEqual(["Dossier B"]);
});

it("arrête la session après trente minutes et la publication après 90 jours", async () => {
  await publier();
  const c = await connexion();
  const session = biscuit(await c.verifier());
  vi.setSystemTime(Date.now() + 1800001);
  expect((await appel("session", null, session)).status).toBe(401);
  vi.setSystemTime(Date.now() + 90 * 86400000);
  await instance.alarm();
  expect((await appel("code", { email: adresse, token: "ok" })).status).toBe(202);
  expect(messages).toHaveLength(1);
});

it("ne change pas de dossier si la même adresse est utilisée deux fois", async () => {
  expect((await publier()).status).toBe(200);
  expect((await publier({ grant: crypto.randomUUID(), visits: [] })).status).toBe(409);
  const c = await connexion();
  const session = biscuit(await c.verifier());
  expect((await (await appel("session", null, session)).json()).visits[0].label).toBe("Wi-Fi");
});

it("vérifie la liaison signée sans publier de dossier ni envoyer de code", async () => {
  expect((await espace(await sign({ grant, ping: true }), env)).status).toBe(200);
  expect(db.prepare("SELECT count(*) AS n FROM dossiers").get().n).toBe(0);
  expect(messages).toHaveLength(0);
});

it("une nouvelle demande immédiate conserve le premier code", async () => {
  await publier();
  const c = await connexion();
  const doublon = await appel("code", { email: adresse, token: "ok" }, c.challenge);
  expect(doublon.status).toBe(202);
  expect(doublon.headers.get("set-cookie")).toBeNull();
  expect(messages).toHaveLength(1);
  expect((await c.verifier()).status).toBe(200);
});

// Lot 2B (D-041)
const session = async cookie => { const r = await appel("session", null, cookie); return { statut: r.status, ...await r.json() }; };

it("rend vides les dates et les heures illisibles, y compris dans un dossier enregistré avant ce contrôle", async () => {
  const dates = { "2026-12-30": "2026-12-30", "2024-02-29": "2024-02-29", "2026-02-29": "", "2026-02-30": "", "2026-13-01": "", "2026-12-30T10:00": "", "2026-12": "", demain: "", "": "" };
  const heures = { "15:00": "15:00", "00:00": "00:00", "23:59": "23:59", "24:00": "", "9:00": "", "12:60": "", midi: "", "": "" };
  const visites = [
    ...Object.keys(dates).map(date => ({ date, time: "15:00" })), ...Object.keys(heures).map(time => ({ date: "2026-12-30", time })),
    { label: "sans date ni heure" }, { date: null, time: null }, { date: 20261230, time: 1500 }
  ];
  await publier({ visits: visites });
  const biscuitSession = biscuit(await (await connexion()).verifier());
  const lues = async () => (await session(biscuitSession)).visits.map(v => [v.date, v.time]);
  const attendues = [
    ...Object.values(dates).map(date => [date, "15:00"]), ...Object.values(heures).map(time => ["2026-12-30", time]), ["", ""], ["", ""], ["", ""]
  ];
  expect(await lues()).toEqual(attendues);
  db.prepare("UPDATE dossiers SET visites=?").run(JSON.stringify(visites));
  expect(await lues()).toEqual(attendues);
});

it("signale qu'un code est attendu dans ce navigateur, à l'identique pour une adresse inconnue", async () => {
  await publier();
  const inconnue = biscuit(await appel("code", { email: "inconnue@example.org", token: "ok" }));
  const c = await connexion();
  expect(await session(c.challenge)).toEqual({ statut: 401, code: true });
  expect(await session(inconnue)).toEqual({ statut: 401, code: true });
  expect(await session("")).toEqual({ statut: 401, code: false });
  const verification = await c.verifier();
  expect(verification.headers.getSetCookie()[1]).toMatch(/^__Host-itpro-defi=;.*Max-Age=0$/);
  const ouverte = biscuit(verification);
  expect((await session(ouverte)).statut).toBe(200);
  vi.setSystemTime(Date.now() + 1800_001);
  expect(await session(ouverte)).toEqual({ statut: 401, code: false });
});

it("donne le temps restant de la session, mesuré par le serveur", async () => {
  await publier();
  const ouverte = biscuit(await (await connexion()).verifier());
  vi.setSystemTime(Date.now() + 600_000);
  expect((await session(ouverte)).remaining).toBe(1200_000);
});

it("porte les en-têtes de confidentialité et de sécurité sur chaque réponse de l'API", async () => {
  const communs = parse(readFileSync("netlify.toml", "utf8")).headers.find(h => h.for === "/*").values;
  const attendus = {
    "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "same-origin",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    ...Object.fromEntries(["Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Permissions-Policy"].map(nom => [nom, communs[nom]]))
  };
  await publier();
  const c = await connexion();
  const verification = await c.verifier();
  const reponses = {
    200: verification, 202: await appel("code", { email: "autre@example.org", token: "ok" }), 400: await appel("code", { email: "illisible" }),
    401: await appel("session"), 403: await appel("quitter", {}, "", "https://autre.fr"), 404: await appel("inconnue"), 405: await appel("session", {}),
    409: await publier(), 415: await espace(new Request(origine + "/api/espace/code", { method: "POST", body: "x" }), env), 503: await espace(new Request(origine + "/api/espace/session"), {})
  };
  for (const [statut, r] of Object.entries(reponses)) {
    expect(r.status).toBe(Number(statut));
    expect(r.headers.get("content-type"), statut).toMatch(/^application\/json/);
    for (const [nom, valeur] of Object.entries(attendus)) expect(r.headers.get(nom), `${statut} ${nom}`).toBe(valeur);
  }
  expect(verification.headers.getSetCookie()).toHaveLength(2);
});
