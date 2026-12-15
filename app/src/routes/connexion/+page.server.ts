import { fail, redirect } from '@sveltejs/kit';
import { contexte } from '#lib/server/contexte.ts';
import { destinationSure, poserCookieSession } from '#lib/server/session-web.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.utilisateur) redirect(303, destinationSure(url.searchParams.get('suite')));
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const donnees = await request.formData();
		const email = String(donnees.get('email') ?? '');
		const r = await contexte().comptes.connecter(email, String(donnees.get('mot_de_passe') ?? ''));
		if (!r.ok) return fail(r.erreur === 'trop_de_tentatives' ? 429 : 400, { email, erreur: r.erreur });
		poserCookieSession(cookies, r.jeton, r.expire);
		redirect(303, destinationSure(url.searchParams.get('suite')));
	}
};
