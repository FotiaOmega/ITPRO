import { error } from '@sveltejs/kit';
import { contexte } from '#lib/server/contexte.ts';
import type { RequestHandler } from './$types';

// Webhook Mollie (corps « id=tr_… »). Réponse 200 même pour un identifiant inconnu (recommandation Mollie) ;
// 500 en cas d'incident interne pour que Mollie réessaie.
export const POST: RequestHandler = async ({ request }) => {
	if (request.headers.get('content-type') !== 'application/x-itpro-webhook-mollie') error(415);
	const corps = (await request.text()).slice(0, 200);
	const id = new URLSearchParams(corps).get('id') ?? '';
	await contexte().paiements.traiterWebhook(id);
	return new Response(null, { status: 200 });
};
