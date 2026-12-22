// Espace client en mémoire pour les tests : le Durable Object du Worker sur la base SQLite de Node, avec une clé de
// signature de test à la place de celle du Manager. Turnstile et Brevo sont simulés : aucun accès réseau.
import { DatabaseSync } from "node:sqlite";
import { EspaceClient, empreinte, espace } from "../worker/espace.js";

export const origine = "https://espace.itpro68.com";
export const adresse = "client@example.org";
const secrets = { BREVO_API_KEY: "test", EMAIL_EXPEDITEUR: "test@example.org", TURNSTILE_SECRET: "test" };

export async function espaceEnMemoire() {
  const db = new DatabaseSync(":memory:");
  const sql = { exec(query, ...args) { const result = db.prepare(query).all(...args); return { toArray: () => result }; } };
  const ctx = { storage: { sql, transactionSync: f => f(), setAlarm: async () => {}, getAlarm: async () => null }, waitUntil: p => p };
  const cles = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const instance = new EspaceClient(ctx, secrets);
  instance.publicKey = Buffer.from(await crypto.subtle.exportKey("raw", cles.publicKey)).toString("base64");
  const env = { ...secrets, ESPACE: { jurisdiction: () => ({ getByName: () => instance }) } };
  const messages = [];
  const grant = crypto.randomUUID();

  /** Requête signée comme par le Manager. */
  async function sign(data) {
    const body = JSON.stringify({ at: Date.now(), ...data });
    const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cles.privateKey, new TextEncoder().encode(body));
    return new Request(origine + "/api/espace/manager", { method: "POST", body,
      headers: { "content-type": "application/json", "x-itpro-signature": Buffer.from(signature).toString("base64") } });
  }
  async function publier(avec = {}) {
    const payload = { grant, version: 1, email: await empreinte(adresse), visits: [{ date: "2026-12-30", time: "15:00", state: "plan", remote: true, label: "Wi-Fi", amount: 3500, paid: false }], ...avec };
    return espace(await sign(payload), env);
  }
  /** Remplace `fetch` : seul le jeton « ok » est accepté par Turnstile, les e-mails arrivent dans `messages`. */
  async function services(url, init) {
    if (url.includes("siteverify")) return Response.json({ success: init.body.get("response") === "ok", hostname: "espace.itpro68.com", action: "espace" });
    messages.push(JSON.parse(init.body));
    return new Response("{}", { status: 201 });
  }
  return { db, env, grant, instance, messages, publier, services, sign };
}
