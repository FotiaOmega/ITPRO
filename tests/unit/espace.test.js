import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EspaceClient, espace, empreinte } from "../../worker/espace.js";

const origine = "https://espace.itpro68.com";
const adresse = "client@example.org";
const service = { BREVO_API_KEY: "test", EMAIL_EXPEDITEUR: "test@example.org", TURNSTILE_SECRET: "test" };
let instance, privee, messages, env, db;

const appel = (route, data, cookie = "", origin = origine) => espace(new Request(origine + "/api/espace/" + route, {
  method: data ? "POST" : "GET",
  headers: { "content-type": "application/json", "cf-connecting-ip": "192.0.2.1", origin, cookie },
  body: data && JSON.stringify(data)
}), env);
const biscuit = r => r.headers.get("set-cookie").split(";")[0];
async function sign(data) {
  const body = JSON.stringify({ at: Date.now(), ...data });
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privee, new TextEncoder().encode(body));
  return new Request(origine + "/api/espace/manager", { method: "POST", body,
    headers: { "content-type": "application/json", "x-itpro-signature": Buffer.from(signature).toString("base64") } });
}
const grant = crypto.randomUUID();
async function publier(avec = {}) {
  const payload = { grant, version: 1, email: await empreinte(adresse), visits: [{ date: "2026-12-30", time: "15:00", state: "plan", remote: true, label: "Wi-Fi", amount: 3500, paid: false }], ...avec };
  return espace(await sign(payload), env);
}
async function connexion(email = adresse) {
  const def = await appel("code", { email, token: "ok" });
  expect(def.status).toBe(202);
  const challenge = biscuit(def);
  const code = messages.at(-1).textContent.match(/\b\d{8}\b/)[0];
  return { challenge, code, verifier: () => appel("verifier", { code }, challenge) };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  db = new DatabaseSync(":memory:");
  const sql = { exec(query, ...args) { const result = db.prepare(query).all(...args); return { toArray: () => result }; } };
  const ctx = { storage: { sql, transactionSync: f => f(), setAlarm: async () => {}, getAlarm: async () => null }, waitUntil: p => p };
  const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  privee = keys.privateKey;
  instance = new EspaceClient(ctx, service);
  env = { ...service, ESPACE: { jurisdiction: () => ({ getByName: () => instance }) } };
  instance.publicKey = Buffer.from(await crypto.subtle.exportKey("raw", keys.publicKey)).toString("base64");
  messages = [];
  vi.stubGlobal("fetch", async (url, init) => {
    if (url.includes("siteverify")) return Response.json({ success: init.body.get("response") === "ok", hostname: "espace.itpro68.com", action: "espace" });
    messages.push(JSON.parse(init.body));
    return new Response("{}", { status: 201 });
  });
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
