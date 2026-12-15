import { fail, redirect } from '@sveltejs/kit';
import { contexte } from '#lib/server/contexte.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.utilisateur) redirect(303, '/compte');
};

export const actions: Actions = {
	default: async ({ request }) => {
		const donnees = await request.formData();
		const email = String(donnees.get('email') ?? '');
		const motDePasse = String(donnees.get('mot_de_passe') ?? '');
		if (motDePasse !== String(donnees.get('confirmation') ?? '')) return fail(400, { email, erreur: 'mots_de_passe_differents' });
		const r = await contexte().comptes.inscrire(email, motDePasse);
		if (!r.ok) return fail(400, { email, erreur: r.erreur });
		return { envoye: true, email };
	}
};
