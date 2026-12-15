import { error, fail, redirect } from '@sveltejs/kit';
import { contexte } from '#lib/server/contexte.ts';
import { exigerConnexion } from '#lib/server/session-web.ts';
import type { Actions, PageServerLoad } from './$types';

// Une commande d'un autre client répond exactement comme une commande inexistante (404).
export const load: PageServerLoad = async ({ locals, url, params }) => {
	const utilisateur = exigerConnexion(locals, url);
	const commande = await contexte().paiements.commandePour(utilisateur.id, params.id);
	if (!commande) error(404, 'Commande introuvable');
	return { commande };
};

export const actions: Actions = {
	payer: async ({ locals, url, params }) => {
		const utilisateur = exigerConnexion(locals, url);
		const r = await contexte().paiements.relancerPaiement(utilisateur.id, params.id);
		if (!r.ok) return r.erreur === 'introuvable' ? error(404, 'Commande introuvable') : fail(409, { erreur: r.erreur });
		redirect(303, r.urlPaiement, { external: [contexte().origineCheckout] });
	}
};
