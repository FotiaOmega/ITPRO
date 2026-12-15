import { redirect } from '@sveltejs/kit';
import { contexte, COOKIE_SESSION } from '#lib/server/contexte.ts';
import { effacerCookieSession } from '#lib/server/session-web.ts';
import type { Actions, PageServerLoad } from './$types';

// La déconnexion ne se fait que par POST (un simple lien ne doit pas pouvoir déconnecter).
export const load: PageServerLoad = () => redirect(303, '/compte');

export const actions: Actions = {
	default: async ({ cookies }) => {
		const jeton = cookies.get(COOKIE_SESSION);
		if (jeton) await contexte().comptes.deconnecter(jeton);
		effacerCookieSession(cookies);
		redirect(303, '/connexion');
	}
};
