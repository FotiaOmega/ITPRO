import { fail } from '@sveltejs/kit';
import { contexte } from '#lib/server/contexte.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, params }) => {
		const donnees = await request.formData();
		const motDePasse = String(donnees.get('mot_de_passe') ?? '');
		if (motDePasse !== String(donnees.get('confirmation') ?? '')) return fail(400, { erreur: 'mots_de_passe_differents' });
		const r = await contexte().comptes.reinitialiser(params.jeton, motDePasse);
		return r.ok ? { change: true } : fail(400, { erreur: r.erreur });
	}
};
