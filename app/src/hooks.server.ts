import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { randomUUID } from 'node:crypto';
import { journal } from '#lib/server/journal.ts';
import { creerLimiteur } from '#lib/server/limiteur.ts';
import { contexte, COOKIE_SESSION } from '#lib/server/contexte.ts';

// Toute requête qui modifie quelque chose est limitée par adresse IP (anti force brute / spam).
const limiteurEcritures = creerLimiteur({ limite: 30, fenetreMs: 60_000 });
// Webhook Stripe : quota à part. Chaque appel est déjà authentifié par sa signature ; le compter avec les visiteurs
// ferait refuser des événements de paiement (429) dès que le quota commun est atteint, surtout derrière un proxy.
const CHEMIN_WEBHOOK_STRIPE = '/webhooks/stripe';
const limiteurWebhooks = creerLimiteur({ limite: 300, fenetreMs: 60_000 });

// Derrière un proxy, sans ADDRESS_HEADER, tous les visiteurs ont l'adresse du proxy et partagent un seul compteur.
let adresseVerifiee = false;
function verifierAdresseConfiguree() {
	if (adresseVerifiee) return;
	adresseVerifiee = true;
	if (process.env.NODE_ENV === 'production' && !process.env.ADDRESS_HEADER) {
		journal.avertissement('ADDRESS_HEADER absent : la limite de débit compte l’adresse de la connexion directe (celle du proxy s’il y en a un)');
	}
}

const ENTETES_SECURITE: Record<string, string> = {
	'Strict-Transport-Security': 'max-age=31536000',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
	'Cross-Origin-Opener-Policy': 'same-origin'
};

/** Adresse du visiteur ; sans en-tête du proxy (appel direct), toutes ces requêtes partagent un même compteur. */
function adresseClient(event: { getClientAddress: () => string }) {
	try {
		return event.getClientAddress();
	} catch {
		return 'adresse-inconnue';
	}
}

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.requeteId = randomUUID();

	if (event.request.method !== 'GET' && event.request.method !== 'HEAD') {
		verifierAdresseConfiguree();
		const limiteur = event.url.pathname === CHEMIN_WEBHOOK_STRIPE ? limiteurWebhooks : limiteurEcritures;
		const decision = limiteur.autoriser(adresseClient(event));
		if (!decision.autorise) {
			journal.avertissement('limite de débit atteinte', { requeteId: event.locals.requeteId, route: event.route.id });
			return new Response('Trop de demandes. Réessayez dans une minute.', {
				status: 429,
				headers: { 'Retry-After': String(decision.attenteSecondes), 'Content-Type': 'text/plain; charset=utf-8' }
			});
		}
	}

	const jeton = event.cookies.get(COOKIE_SESSION);
	event.locals.utilisateur = jeton ? await contexte().comptes.lireSession(jeton) : null;
	// Pages d'un client connecté : jamais en cache (données personnelles).
	if (event.locals.utilisateur) event.locals.pasDeCache = true;

	const reponse = await resolve(event);
	for (const [nom, valeur] of Object.entries(ENTETES_SECURITE)) reponse.headers.set(nom, valeur);
	reponse.headers.set('X-Request-Id', event.locals.requeteId);
	if (event.locals.pasDeCache) reponse.headers.set('Cache-Control', 'no-store');
	return reponse;
};

// Erreur inattendue : détail dans le journal (masqué), message générique pour le visiteur.
export const handleError: HandleServerError = (capture) => {
	const requeteId = capture.event.locals.requeteId ?? randomUUID();
	if (capture.kind === 'framework' || capture.kind === 'validation') return { message: capture.error.message, requeteId };
	if (capture.kind === 'app') return { ...capture.error, requeteId };
	journal.erreur('erreur serveur', { requeteId, route: capture.event.route.id, erreur: capture.error });
	return { message: 'Une erreur est survenue. Réessayez ou appelez Guillaume au 06 51 51 41 60.', requeteId };
};
