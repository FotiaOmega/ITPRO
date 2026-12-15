// Cloudflare Pages Function (D-022) : reçoit les formulaires du site (POST /) à la place de Netlify Forms
// et les transmet à Guillaume par e-mail via l'API transactionnelle de Brevo.
// Seul POST est traité ici : les GET continuent d'être servis par les fichiers statiques.
// Variables (secrets Cloudflare, jamais dans le dépôt) : BREVO_API_KEY, EMAIL_DESTINATAIRE, EMAIL_EXPEDITEUR.
// Aucune donnée personnelle n'est journalisée.

const TAILLE_MAX = 20_000;
const LONGUEUR_CHAMP_MAX = 5_000;
const RAPPEL = ["Prenom", "Telephone"];
const DEMANDE = ["Client", "email", "Prestations_et_Tarif", "Creneau", "Parrainage", "Message", "Repondre_WhatsApp"];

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

function reponse(statut, requete, message) {
  const html = /text\/html/.test(requete.headers.get("Accept") || "");
  if (html && statut === 200) return new Response(null, { status: 303, headers: { Location: "/merci.html" } });
  return new Response(JSON.stringify(statut === 200 ? { ok: true } : { ok: false, message }), {
    status: statut,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export async function onRequestPost({ request, env }) {
  const origine = request.headers.get("Origin");
  if (origine && origine !== new URL(request.url).origin) return reponse(403, request, "Origine refusée.");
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
  if (!env.BREVO_API_KEY || !env.EMAIL_DESTINATAIRE || !env.EMAIL_EXPEDITEUR) return reponse(503, request, "Envoi indisponible.");

  const message = {
    sender: { name: "Site ITPRO68", email: env.EMAIL_EXPEDITEUR },
    to: [{ email: env.EMAIL_DESTINATAIRE }],
    subject: formulaire.objet,
    textContent: Object.entries(champs).filter(([, v]) => v).map(([nom, v]) => `${nom} : ${v}`).join("\n\n")
  };
  if (champs.email && EMAIL.test(champs.email)) message.replyTo = { email: champs.email, name: (champs.Client || champs.Prenom || "").slice(0, 70) };

  let envoi;
  try {
    envoi = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(message)
    });
  } catch {
    envoi = null;
  }
  if (!envoi || !envoi.ok) {
    console.error(JSON.stringify({ message: "envoi Brevo refusé", statut: envoi ? envoi.status : "réseau", formulaire: donnees.get("form-name") }));
    return reponse(502, request, "Envoi non confirmé.");
  }
  return reponse(200, request);
}
