import { fail, redirect } from '@sveltejs/kit';
import { calculerDevisServeur } from '#lib/server/devis.ts';
import { contexte } from '#lib/server/contexte.ts';
import { exigerConnexion } from '#lib/server/session-web.ts';
import type { Actions, PageServerLoad } from './$types';

/** Sélection lue dans l'adresse (venant du simulateur) : uniquement des identifiants, jamais de prix. */
function selection(url: URL) {
	const q = url.searchParams;
	return {
		catalogue: q.get('catalogue') ?? 'particuliers',
		packs: (q.get('packs') ?? '').split(',').filter(Boolean),
		commune: q.get('cp') ? { cp: q.get('cp'), nom: q.get('commune') ?? '' } : undefined,
		tournee: q.get('tournee') === 'individuelle' ? 'individuelle' : 'reguliere'
	};
}

export const load: PageServerLoad = ({ locals, url }) => {
	exigerConnexion(locals, url);
	return { devis: calculerDevisServeur(selection(url)) };
};

export const actions: Actions = {
	default: async ({ locals, url }) => {
		const utilisateur = exigerConnexion(locals, url);
		const r = await contexte().paiements.commander(utilisateur.id, selection(url));
		if (!r.ok) return fail(400, { erreur: r.erreur });
		redirect(303, r.urlPaiement, { external: [contexte().origineCheckout] });
	}
};
