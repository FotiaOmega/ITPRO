import { envoyerBrevo, verifierAntiRobot } from "./formulaires.js";

const ORIGINE = "https://espace.itpro68.com";
const CLE_MANAGER = "BJU/EJkpm9Mo1Uj2jHZdx1A+LvSC27+0uRQxTxg3ZuWjFd0iWf/4KPTYuKwG8iW8di7UPrMu3mo8b8UThvxzMe0="; // Vérification uniquement. Clé de signature dans Sites.
const MINUTE = 60_000;
const DUREE = 90 * 24 * 60 * MINUTE;
const SESSION = "__Host-itpro-session";
const DEFI = "__Host-itpro-defi";
// En-têtes de toute réponse dynamique du portail (D-041) : _headers ne s'applique pas à ce que le Worker écrit lui-même.
// Mêmes valeurs que netlify.toml (vérifié par un test), sauf Referrer-Policy : rien ne part vers les autres sites. Jamais
// « no-referrer » : Safari enverrait alors « Origin: null », que le contrôle d'origine refuse (aucun code pour un iPhone).
export const PRIVE = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "same-origin",
  "Strict-Transport-Security": "max-age=31536000",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
};
// Sans page à afficher, aucun contenu n'est permis.
export const SANS_PAGE = { ...PRIVE, "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" };
const utf8 = new TextEncoder();
const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = octets => Array.from(octets, n => n.toString(16).padStart(2, "0")).join("");
const alea = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export async function empreinte(texte) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", utf8.encode(texte))));
}
const cookie = (nom, valeur, duree) => nom + "=" + valeur + "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" + duree;
function lireCookie(r, nom) {
  return (r.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + nom + "=([a-f0-9]{64})(?:;|$)"))?.[1];
}
function reponse(status, objet = {}, cookies = []) {
  const headers = new Headers(SANS_PAGE);
  for (const valeur of cookies) headers.append("Set-Cookie", valeur);
  return Response.json(objet, { status, headers });
}
// Un jour ou une heure illisible devient vide au lieu de bloquer tout le dossier : le portail affiche « Date à préciser »
// sans le jour, et le jour seul sans l'heure.
function jour(texte) {
  const d = new Date(texte + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texte ? texte : "";
}
const heure = texte => (/^([01]\d|2[0-3]):[0-5]\d$/.test(texte) ? texte : "");
async function corps(r, max) {
  const flux = r.body?.getReader();
  if (!flux || Number(r.headers.get("content-length")) > max) return null;
  const octets = new Uint8Array(max);
  let n = 0;
  for (;;) {
    const { value, done } = await flux.read();
    if (done) return new TextDecoder().decode(octets.subarray(0, n));
    if (value.length > max - n) { void flux.cancel().catch(() => {}); return null; }
    octets.set(value, n);
    n += value.length;
  }
}

// Sur le domaine public, uniquement les routes prévues. Aucun en-tête d'identité du navigateur.
export async function espace(r, env) {
  const { pathname, origin } = new URL(r.url);
  const action = pathname.slice("/api/espace/".length);
  if (origin !== ORIGINE || !["manager", "code", "session", "verifier", "quitter"].includes(action)) return reponse(404);
  if (r.method !== (action === "session" ? "GET" : "POST")) return reponse(405);
  if (r.method === "POST") {
    if (!/^application\/json(?:;|$)/i.test(r.headers.get("content-type") || "")) return reponse(415);
    if (action !== "manager" && r.headers.get("origin") !== ORIGINE) return reponse(403);
  }
  try {
    if (action === "code") {
      if (!env.TURNSTILE_SECRET || !env.BREVO_API_KEY || !env.EMAIL_EXPEDITEUR) return reponse(503);
      const brut = await corps(r, 4096);
      if (!brut) return reponse(400);
      let data;
      try { data = JSON.parse(brut); } catch { return reponse(400); }
      const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";
      if (email.length > 254 || !/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email)) return reponse(400);
      const ip = r.headers.get("CF-Connecting-IP");
      if (typeof data.token !== "string" || !await verifierAntiRobot(env, data.token, "espace", "espace.itpro68.com", ip)) return reponse(403);
      r = new Request(r.url, { method: "POST", body: JSON.stringify({ email, ip: await empreinte(ip || "inconnu") }) });
    }
    const espace = env.ESPACE.jurisdiction("eu").getByName("clients-v1");
    return await espace.fetch(r);
  } catch { return reponse(503); }
}

// Un Durable Object SQLite sérialise les essais, la consommation d'un code et la révocation.
export class EspaceClient {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.publicKey = CLE_MANAGER;
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS dossiers (id TEXT PRIMARY KEY, email TEXT UNIQUE, version INTEGER, visites TEXT, maj INTEGER, fin INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS defis (id TEXT PRIMARY KEY, dossier TEXT, preuve TEXT, essais INTEGER, fin INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, dossier TEXT, fin INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS limites (id TEXT PRIMARY KEY, n INTEGER, fin INTEGER)");
  }
  ligne(sql, ...args) { return this.sql.exec(sql, ...args).toArray()[0]; }
  async alarm() {
    for (const table of ["defis", "sessions", "limites", "dossiers"]) this.sql.exec("DELETE FROM " + table + " WHERE fin <= ?", Date.now());
    if (this.ligne("SELECT 1 FROM dossiers LIMIT 1") || this.ligne("SELECT 1 FROM limites LIMIT 1")) {
      await this.ctx.storage.setAlarm(Date.now() + 60 * MINUTE);
    }
  }
  autoriser(id, duree, max) {
    const now = Date.now();
    const row = this.ligne("SELECT n,fin FROM limites WHERE id=?", id);
    if (row && row.fin > now && row.n >= max) return false;
    if (row && row.fin > now) this.sql.exec("UPDATE limites SET n=n+1 WHERE id=?", id);
    else this.sql.exec("INSERT OR REPLACE INTO limites VALUES (?,1,?)", id, now + duree);
    return true;
  }
  async manager(r) {
    const sig = r.headers.get("x-itpro-signature");
    if (!sig || sig.length !== 88) return reponse(403);
    const texte = await corps(r, 65536);
    if (!texte) return reponse(413);
    let data;
    try {
      const key = await crypto.subtle.importKey("raw", decode(this.publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, decode(sig), utf8.encode(texte))) return reponse(403);
      data = JSON.parse(texte);
    } catch { return reponse(403); }
    const { at, grant, version, email, visits, revoke } = data;
    if (!Number.isSafeInteger(at) || Math.abs(Date.now() - at) > MINUTE || !/^[a-f0-9-]{36}$/.test(grant)) return reponse(403);
    if (data.ping === true) return reponse(200, { ok: true });
    return this.ctx.storage.transactionSync(() => {
      if (revoke === true) {
        this.sql.exec("DELETE FROM defis WHERE dossier=?", grant);
        this.sql.exec("DELETE FROM sessions WHERE dossier=?", grant);
        // Une publication déjà en vol ne peut pas rétablir cet accès.
        this.sql.exec("INSERT OR REPLACE INTO dossiers(id,fin) VALUES (?,?)", grant, Date.now() + 3 * MINUTE);
        return reponse(200, { revoked: grant });
      }
      if (!Number.isSafeInteger(version) || version < 1 || !/^[a-f0-9]{64}$/.test(email) ||
          !Array.isArray(visits) || visits.length > 100) return reponse(422);
      const ancien = this.ligne("SELECT email,version FROM dossiers WHERE id=?", grant);
      if (ancien && (ancien.email !== email || ancien.version >= version)) return reponse(409);
      this.sql.exec("DELETE FROM dossiers WHERE fin <= ? AND email=?", Date.now(), email);
      if (this.ligne("SELECT 1 FROM dossiers WHERE email=? AND id<>?", email, grant)) return reponse(409);
      const permis = visits.map(({ label, date, time, state, remote, amount, paid }) => ({ label, date, time, state, remote, amount, paid }));
      this.sql.exec("INSERT OR REPLACE INTO dossiers VALUES (?,?,?,?,?,?)", grant, email, version, JSON.stringify(permis), at, at + DUREE);
      return reponse(200);
    });
  }
  async envoyer(r) {
    const { email, ip } = await r.json();
    const id = await empreinte(email);
    const secret = alea();
    const defi = await empreinte(secret);
    const valeur = new Uint32Array(1);
    do { crypto.getRandomValues(valeur); } while (valeur[0] >= 4200000000);
    const code = String(valeur[0] % 100000000).padStart(8, "0");
    const preuve = await empreinte(secret + ":" + code);
    if (!this.autoriser("ip:" + ip, 15 * MINUTE, 12)) return reponse(429);
    const dossier = this.ligne("SELECT id FROM dossiers WHERE email=? AND fin>?", id, Date.now());
    // En cas de double clic, le cookie déjà reçu reste valable. Même réponse pour toute adresse.
    if (!this.autoriser("minute:" + id, MINUTE, 1) || !this.autoriser("envoi:" + id, 15 * MINUTE, 4)) return reponse(202);
    if (dossier) {
      this.sql.exec("INSERT INTO defis VALUES (?,?,?,5,?)", defi, dossier.id, preuve, Date.now() + 10 * MINUTE);
      this.ctx.waitUntil(envoyerBrevo(this.env, {
        sender: { name: "ITPRO68", email: this.env.EMAIL_EXPEDITEUR }, to: [{ email }],
        subject: "Votre connexion à ITPRO68",
        textContent: "Votre code de connexion est " + code + ". Il est valable 10 minutes sur espace.itpro68.com. Ne le communiquez à personne, même par téléphone. Si vous n’avez rien demandé, ignorez cet e-mail."
      }).then(res => { if (!res?.ok) console.error("Envoi du code client indisponible"); }));
    }
    return reponse(202, {}, [cookie(DEFI, secret, 600)]);
  }
  async verifier(r) {
    const secret = lireCookie(r, DEFI);
    let code;
    try { code = JSON.parse(await corps(r, 256)).code; } catch { return reponse(400); }
    if (!secret || typeof code !== "string" || !/^\d{8}$/.test(code)) return reponse(401);
    const jeton = alea();
    const [id, preuve, session] = await Promise.all([empreinte(secret), empreinte(secret + ":" + code), empreinte(jeton)]);
    return this.ctx.storage.transactionSync(() => {
      const defi = this.ligne("SELECT dossier,preuve FROM defis WHERE id=? AND fin>? AND essais>0", id, Date.now());
      if (!defi) return reponse(401);
      if (defi.preuve !== preuve) {
        this.sql.exec("UPDATE defis SET essais=essais-1 WHERE id=?", id);
        return reponse(401);
      }
      this.sql.exec("DELETE FROM defis WHERE id=?", id);
      if (!this.ligne("SELECT 1 FROM dossiers WHERE id=? AND email IS NOT NULL AND fin>?", defi.dossier, Date.now())) return reponse(401);
      this.sql.exec("INSERT INTO sessions VALUES (?,?,?)", session, defi.dossier, Date.now() + 30 * MINUTE);
      return reponse(200, {}, [cookie(SESSION, jeton, 1800), cookie(DEFI, "", 0)]);
    });
  }
  async fetch(r) {
    const action = new URL(r.url).pathname.split("/").pop();
    if (action === "manager" || action === "code") {
      if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + 60 * MINUTE);
      return action === "manager" ? this.manager(r) : this.envoyer(r);
    }
    if (action === "verifier") return this.verifier(r);
    const id = await empreinte(lireCookie(r, SESSION) || "");
    if (action === "quitter") {
      this.sql.exec("DELETE FROM sessions WHERE id=?", id);
      return reponse(200, {}, [cookie(SESSION, "", 0), cookie(DEFI, "", 0)]);
    }
    const d = this.ligne("SELECT d.visites,d.maj,s.fin FROM dossiers d JOIN sessions s ON d.id=s.dossier WHERE s.id=? AND s.fin>? AND d.fin>?", id, Date.now(), Date.now());
    // La page ne peut pas lire le cookie du code : on lui dit seulement qu'un code est attendu dans ce navigateur, que
    // l'adresse soit inscrite ou non, pour reprendre la saisie si Safari a rechargé l'onglet.
    if (!d) return reponse(401, { code: Boolean(lireCookie(r, DEFI)) });
    const visits = JSON.parse(d.visites).map(v => ({ ...v, date: jour(v.date), time: heure(v.time) }));
    // « expires » reste lu par les pages ouvertes avant l'ajout de « remaining ».
    return reponse(200, { visits, updated: d.maj, expires: d.fin, remaining: d.fin - Date.now() });
  }
}
