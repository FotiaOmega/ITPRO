import { error } from '@sveltejs/kit';
import { contexte } from '#lib/server/contexte.ts';
import type { RequestHandler } from './$types';

const TAILLE_MAX = 512 * 1024;

// Webhook Stripe (JSON signé). La signature est vérifiée sur le corps brut, tel que reçu.
// 400 : signature invalide ; 503 : commande pas encore prête, Stripe renverra l'événement ; 500 (erreur) : idem.
export const POST: RequestHandler = async ({ request }) => {
	if (Number(request.headers.get('content-length') ?? 0) > TAILLE_MAX) error(413);
	const corps = await request.text();
	if (corps.length > TAILLE_MAX) error(413);
	const r = await contexte().paiements.traiterWebhook(corps, request.headers.get('stripe-signature'));
	if (r === 'signature_invalide') return new Response(null, { status: 400 });
	if (r === 'pas_pret') return new Response(null, { status: 503 });
	return new Response(null, { status: 200 });
};
