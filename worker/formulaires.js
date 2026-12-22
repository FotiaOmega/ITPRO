// Formulaires du site (D-022, D-024) : reçus par le Worker Cloudflare sur POST /envoyer, à la place de Netlify Forms,
// et transmis à Guillaume par e-mail via l'API transactionnelle de Brevo.
//  - Accusé de réception envoyé au client quand il a laissé une adresse e-mail valide.
//  - Si Brevo échoue, la demande est gardée dans une file (KV « FILE », 7 jours au plus) et renvoyée toutes les
//    15 minutes par le déclencheur planifié : aucune demande n'est perdue. Si elle attend depuis plus d'une heure,
//    Guillaume reçoit une alerte avec son contenu par un autre canal que Brevo (liaison Cloudflare « ALERTE », D-031).
//  - Limites : 10 demandes par heure et par adresse IP ; un seul accusé par boîte e-mail et par 6 heures, 30 accusés
//    par heure au total. L'accusé ne recopie aucun texte du visiteur : il ne peut pas servir à relayer un message.
//  - Anti-robot (D-030) : chaque demande doit porter un jeton Cloudflare Turnstile valide, émis pour ce formulaire
//    (action) et ce site (nom d'hôte). Sinon : 403, le site invite à appeler.
// Variables (secrets Cloudflare, jamais dans le dépôt), toutes obligatoires : BREVO_API_KEY, EMAIL_DESTINATAIRE,
// EMAIL_EXPEDITEUR, TURNSTILE_SECRET. S'il en manque une, toute demande est refusée (503) et le journal la nomme :
// le contrôle anti-robot n'est jamais sauté en silence.
// Aucune donnée personnelle n'est journalisée.
import catalogue from "../partage/catalogue.json" with { type: "json" };

const TAILLE_MAX = 20_000;
const LONGUEUR_CHAMP_MAX = 5_000;
const RAPPEL = ["Prenom", "Telephone"];
const DEMANDE = ["Client", "email", "Prestations_et_Tarif", "Creneau", "Parrainage", "Message", "Repondre_WhatsApp"];
const MENTION_ESTIMATION = "Le montant affiché par le simulateur est une estimation indicative non contractuelle. Il reste soumis à validation et peut être recalculé côté serveur avant l’établissement du devis.";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const JETON_MAX = 2048;

const CONSERVATION_FILE_S = 7 * 86400;
const ALERTE_APRES_MS = 3600_000;
const REPRISE_MAX = 20;
const DEMANDES_PAR_HEURE = 10;
const ACCUSE_PERIODE_S = 6 * 3600;
const ACCUSES_PAR_HEURE = 30;

const SECRETS = ["BREVO_API_KEY", "EMAIL_DESTINATAIRE", "EMAIL_EXPEDITEUR", "TURNSTILE_SECRET"];

// Objet fixé ici (jamais repris du visiteur) ; seuls les champs listés sont transmis.
const FORMULAIRES = {
  "rappel-itpro68": { objet: "[ITPRO68] Demande de rappel", champs: RAPPEL, obligatoires: RAPPEL },
  "rappel-pro-itpro68": { objet: "[ITPRO68 Pro] Demande de rappel", champs: RAPPEL, obligatoires: RAPPEL },
  "demande-rdv-itpro68": { objet: "[ITPRO68] Nouvelle demande de rendez-vous", champs: DEMANDE, obligatoires: ["Client", "Prestations_et_Tarif"] },
  "demande-pro-itpro68": { objet: "[ITPRO68 Pro] Nouvelle demande", champs: DEMANDE, obligatoires: ["Client", "Prestations_et_Tarif"] }
};

const EMAIL = /^[^\s@<>()",;:]{1,64}@[^\s@<>()",;:]{1,190}\.[A-Za-z]{2,24}$/;
// Caractères de contrôle retirés (sauf saut de ligne) ; retours chariot normalisés.
const nettoyer = valeur => [...valeur.replace(/\r\n?/g, "\n")]
  .filter(c => c === "\n" || (c >= " " && c !== "\u007F")).join("").trim().slice(0, LONGUEUR_CHAMP_MAX);
const uneLigne = valeur => valeur.replace(/\s+/g, " ").trim();

function reponse(statut, requete, message) {
  const reussi = statut === 200 || statut === 202;
  const html = /text\/html/.test(requete.headers.get("Accept") || "");
  // 202 : demande gardée en file, pas encore transmise. La page de confirmation le dit grâce à l'ancre (styles.css).
  if (html && reussi) return new Response(null, { status: 303, headers: { Location: statut === 202 ? "/merci.html#en-attente" : "/merci.html" } });
  return new Response(JSON.stringify(reussi ? { ok: true } : { ok: false, message }), {
    status: statut,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

async function empreinte(texte) {
  const octets = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(octets)].map(o => o.toString(16).padStart(2, "0")).join("");
}

/**
 * Compteur approximatif dans KV (la cohérence différée de KV suffit pour une limite d'abus).
 * Fenêtre fixe : l'échéance est fixée à la première demande et recopiée telle quelle à chaque incrément. Une
 * demande de plus ne repousse donc jamais la remise à zéro (avec une durée de vie relancée à chaque écriture, un
 * trafic régulier finissait par atteindre le plafond sans jamais repartir de zéro).
 * Renvoie vrai si l'action est permise, faux sinon, et `siPanne` si KV est indisponible (quota atteint, panne).
 */
async function permettre(env, cle, maximum, dureeS, siPanne) {
  if (!env.FILE) return siPanne;
  try {
    const maintenant = Date.now();
    // Lecture hors du bloc suivant : si KV ne répond pas, c'est `siPanne` qui décide, jamais une nouvelle fenêtre.
    const brut = await env.FILE.get(cle);
    let compteur = null;
    try { compteur = JSON.parse(brut); } catch { /* valeur illisible : nouvelle fenêtre */ }
    // Ancien format (simple nombre) ou fenêtre échue : on repart de zéro.
    const enCours = compteur && Number.isSafeInteger(compteur.n) && Number.isSafeInteger(compteur.fin) && compteur.fin > maintenant;
    const n = enCours ? compteur.n : 0;
    const fin = enCours ? compteur.fin : maintenant + dureeS * 1000;
    if (n >= maximum) return false;
    // KV refuse une durée de vie de moins de 60 s : l'échéance enregistrée fait foi à la lecture.
    await env.FILE.put(cle, JSON.stringify({ n: n + 1, fin }), { expirationTtl: Math.max(60, Math.ceil((fin - maintenant) / 1000)) });
    return true;
  } catch {
    return siPanne;
  }
}

/** Même boîte, même clé : casse ignorée et sous-adresse « +… » retirée. */
function boite(email) {
  const [local, domaine] = email.toLowerCase().split("@");
  return `${local.split("+")[0]}@${domaine}`;
}

/** `null` si Brevo est injoignable ou ne répond pas à temps : 10 secondes, car la page du visiteur n'en attend que 15. */
export async function envoyerBrevo(env, message, delai = 10_000) {
  try {
    return await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(delai)
    });
  } catch {
    return null;
  }
}

/**
 * Contrôle du jeton Turnstile auprès de Cloudflare. Le jeton ne sert qu'une fois et expire après 5 minutes.
 * En cas de panne de siteverify, la demande est refusée (recommandation Cloudflare) : le site propose d'appeler.
 */
export async function verifierAntiRobot(env, jeton, action, hote, ip) {
  if (!jeton || jeton.length > JETON_MAX) return false;
  const corps = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: jeton });
  if (ip) corps.set("remoteip", ip);
  try {
    const r = await fetch(SITEVERIFY, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: corps,
      signal: AbortSignal.timeout(10_000)
    });
    if (!r.ok) throw new Error(`siteverify ${r.status}`);
    const resultat = await r.json();
    if (resultat.success === true && resultat.action === action && resultat.hostname === hote) return true;
    // Codes d'erreur Cloudflare seulement : ni jeton, ni IP, ni contenu de la demande.
    console.error(JSON.stringify({ message: "jeton anti-robot refusé", codes: resultat["error-codes"] || [], formulaire: action }));
    return false;
  } catch {
    console.error(JSON.stringify({ message: "siteverify injoignable", formulaire: action }));
    return false;
  }
}

/** Texte fixe : aucun champ saisi par le visiteur n'y figure (ni nom, ni récapitulatif, ni message). */
function accuseDeReception(env, email, origine) {
  const c = catalogue.config;
  const lignes = [
    "Bonjour,",
    "Votre demande est bien arrivée sur le site ITPRO68. Guillaume Kienlen vous recontacte pour confirmer le prix et le rendez-vous.",
    MENTION_ESTIMATION,
    "Cette demande ne vous engage pas. Les particuliers ont 14 jours pour changer d'avis après leur accord sur le devis. Pour une intervention avant la fin de ce délai, Guillaume vous demandera de la confirmer expressément.",
    `Conditions et droit de rétractation : ${origine}/conditions`,
    `Pour une urgence, appelez le ${c.phoneDisplay}. ${c.mentionTva}.`,
    "Si vous n'avez fait aucune demande, ignorez ce message : aucune suite ne lui sera donnée.",
    `Vos informations servent uniquement à répondre à votre demande : ${origine}/confidentialite`,
    `Ce message est automatique. Si vous y répondez, votre réponse arrive directement à Guillaume (${c.email}).`
  ];
  return {
    sender: { name: "ITPRO68", email: env.EMAIL_EXPEDITEUR },
    to: [{ email }],
    // Adresse publique (transférée à Guillaume) : la boîte personnelle n'est jamais montrée au client.
    replyTo: { email: c.email, name: `${c.owner} - ${c.brand}` },
    subject: "ITPRO68 : votre demande est bien arrivée",
    textContent: lignes.join("\n\n")
  };
}

/** Accusé : une tentative, sans conséquence si elle échoue (la demande de Guillaume est déjà partie ou en file). */
async function envoyerAccuse(env, accuse) {
  if (!accuse) return;
  const r = await envoyerBrevo(env, accuse);
  if (!r || !r.ok) console.error(JSON.stringify({ message: "accusé de réception non envoyé", statut: r ? r.status : "réseau" }));
}

export async function traiterFormulaire(request, env) {
  const origine = request.headers.get("Origin");
  const origineSite = new URL(request.url).origin;
  if (origine && origine !== origineSite) return reponse(403, request, "Origine refusée.");
  if (!/^application\/x-www-form-urlencoded\b/.test(request.headers.get("Content-Type") || "")) return reponse(415, request, "Format non pris en charge.");
  if (Number(request.headers.get("Content-Length") || 0) > TAILLE_MAX) return reponse(413, request, "Demande trop longue.");
  const brut = await request.text();
  if (brut.length > TAILLE_MAX) return reponse(413, request, "Demande trop longue.");

  const donnees = new URLSearchParams(brut);
  const formulaire = FORMULAIRES[donnees.get("form-name")];
  if (!formulaire) return reponse(400, request, "Formulaire inconnu.");
  // Champ piège rempli : robot. Réponse identique à un succès, sans envoi.
  if (donnees.get("bot-field")) return reponse(200, request);

  const champs = Object.fromEntries(formulaire.champs.map(nom => [nom, nettoyer(donnees.get(nom) || "")]));
  if (formulaire.obligatoires.some(nom => !champs[nom])) return reponse(400, request, "Champ obligatoire manquant.");
  const manquants = SECRETS.filter(nom => !env[nom]);
  if (manquants.length) {
    console.error(JSON.stringify({ message: "configuration incomplète : demandes refusées", manquants }));
    return reponse(503, request, "Envoi indisponible.");
  }

  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (!(await verifierAntiRobot(env, donnees.get("cf-turnstile-response"), donnees.get("form-name"), new URL(request.url).hostname, ip))) {
    return reponse(403, request, "Vérification anti-robot échouée.");
  }
  // KV indisponible : la demande passe (mieux vaut un formulaire ouvert qu'un formulaire bloqué).
  if (!(await permettre(env, `ip:${await empreinte(ip || "inconnue")}`, DEMANDES_PAR_HEURE, 3600, true))) return reponse(429, request, "Trop de demandes, réessayez plus tard.");

  const message = {
    sender: { name: "Site ITPRO68", email: env.EMAIL_EXPEDITEUR },
    to: [{ email: env.EMAIL_DESTINATAIRE }],
    subject: formulaire.objet,
    textContent: Object.entries(champs).filter(([, v]) => v).map(([nom, v]) => `${nom} : ${v}`).join("\n\n")
  };
  if (champs.Prestations_et_Tarif) message.textContent = `${MENTION_ESTIMATION}\n\n${message.textContent}`;
  const emailValide = champs.email && EMAIL.test(champs.email);
  if (emailValide) message.replyTo = { email: champs.email, name: uneLigne(champs.Client || champs.Prenom || "").slice(0, 70) };

  // Accusé seulement pour une demande de devis ou de rendez-vous avec adresse valide : une fois par boîte et par
  // période, dans la limite du plafond horaire. KV indisponible : pas d'accusé (sans compteur, pas de garde-fou).
  const accuse = emailValide && champs.Prestations_et_Tarif
    && (await permettre(env, `ack:${await empreinte(boite(champs.email))}`, 1, ACCUSE_PERIODE_S, false))
    && (await permettre(env, "ack:total", ACCUSES_PAR_HEURE, 3600, false))
    ? accuseDeReception(env, champs.email, origineSite)
    : null;

  const envoi = await envoyerBrevo(env, message);
  if (envoi && envoi.ok) {
    await envoyerAccuse(env, accuse);
    return reponse(200, request);
  }
  console.error(JSON.stringify({ message: "envoi Brevo refusé", statut: envoi ? envoi.status : "réseau", formulaire: donnees.get("form-name") }));
  if (!env.FILE) return reponse(502, request, "Envoi non confirmé.");
  try {
    await env.FILE.put(`file:${Date.now()}:${crypto.randomUUID()}`, JSON.stringify({ message, accuse, tentatives: 0, cree: Date.now() }), { expirationTtl: CONSERVATION_FILE_S });
  } catch {
    return reponse(502, request, "Envoi non confirmé.");
  }
  return reponse(202, request);
}

/**
 * Alerte envoyée par Cloudflare (liaison send_email, vers l'adresse vérifiée de Guillaume) : elle ne dépend pas de
 * Brevo, en panne ou mal configuré quand une demande reste en file. Renvoie vrai si l'alerte est partie.
 */
async function alerterDemandeBloquee(env, demande) {
  if (!env.ALERTE) return false;
  const depuis = new Date(demande.cree).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
  try {
    await env.ALERTE.send({
      from: { email: env.EMAIL_EXPEDITEUR, name: "Site ITPRO68" },
      to: env.EMAIL_DESTINATAIRE,
      subject: `[ITPRO68] Demande bloquée : ${demande.message.subject}`,
      text: [
        `Cette demande, reçue le ${depuis}, n'a pas pu vous être transmise par Brevo (clé, expéditeur ou quota à vérifier).`,
        "Elle reste en file et sera renvoyée automatiquement toutes les 15 minutes, pendant 7 jours au plus.",
        "Contenu de la demande :",
        demande.message.textContent
      ].join("\n\n")
    });
    return true;
  } catch {
    console.error(JSON.stringify({ message: "alerte demande bloquée non envoyée" }));
    return false;
  }
}

/**
 * Clés de la file, à tour de rôle : d'abord les demandes jamais reprises, puis celles dont le dernier essai est le plus
 * ancien ; à égalité, la plus ancienne demande (ordre des clés). La date du dernier essai est dans les métadonnées,
 * renvoyées avec la liste. Toute la file est lue (KV renvoie 1 000 clés au plus par page).
 */
async function clesEnFile(env) {
  const cles = [];
  let page;
  do {
    page = await env.FILE.list({ prefix: "file:", cursor: page?.cursor });
    cles.push(...page.keys);
  } while (page.list_complete === false);
  const dernierEssai = cle => cle.metadata?.dernierEssai || 0;
  return cles.sort((a, b) => dernierEssai(a) - dernierEssai(b));
}

/**
 * Déclencheur planifié : renvoie les demandes restées en file, 20 au plus par passage et à tour de rôle, pour que des
 * demandes toujours refusées ne prennent pas la place des autres. Chaque demande est traitée à part : une entrée
 * illisible est retirée, une panne passagère de KV laisse la demande pour le passage suivant, et aucune des deux
 * n'empêche la reprise des autres.
 */
export async function relancerFile(env) {
  if (!env.FILE || !env.BREVO_API_KEY || !env.EMAIL_DESTINATAIRE || !env.EMAIL_EXPEDITEUR) return;
  for (const { name } of (await clesEnFile(env)).slice(0, REPRISE_MAX)) {
    try {
      await relancerDemande(env, name);
    } catch {
      console.error(JSON.stringify({ message: "reprise d'une demande en file impossible, nouvel essai au prochain passage" }));
    }
  }
}

async function relancerDemande(env, name) {
  const brut = await env.FILE.get(name);
  if (!brut) return;
  let demande;
  try {
    demande = JSON.parse(brut);
    if (!demande || !demande.message) throw new Error("entrée incomplète");
  } catch {
    // Illisible, donc jamais transmissible : la garder ne ferait qu'occuper une place à chaque passage.
    console.error(JSON.stringify({ message: "entrée illisible retirée de la file" }));
    await env.FILE.delete(name);
    return;
  }
  // Aucun visiteur n'attend : un délai plus long évite de renvoyer, à chaque passage, une demande que Brevo accepte mais
  // confirme lentement. Vingt demandes et leurs accusés tiennent quand même dans les 15 minutes entre deux passages.
  const envoi = await envoyerBrevo(env, demande.message, 30_000);
  if (envoi && envoi.ok) {
    await env.FILE.delete(name);
    await envoyerAccuse(env, demande.accuse);
    return;
  }
  demande.tentatives = (demande.tentatives || 0) + 1;
  if (!demande.alerte && Date.now() - demande.cree >= ALERTE_APRES_MS && (await alerterDemandeBloquee(env, demande))) {
    demande.alerte = true;
  }
  // La conservation maximale court depuis la création, pas depuis la dernière tentative.
  const restant = Math.max(60, CONSERVATION_FILE_S - Math.floor((Date.now() - demande.cree) / 1000));
  await env.FILE.put(name, JSON.stringify(demande), { expirationTtl: restant, metadata: { dernierEssai: Date.now() } });
  if (demande.tentatives === 8) console.error(JSON.stringify({ message: "demande en attente depuis environ 2 h : vérifier Brevo (clé, expéditeur validé)" }));
}
