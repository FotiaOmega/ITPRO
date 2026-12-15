import { contexte } from '#lib/server/contexte.ts';
import { exigerConnexion } from '#lib/server/session-web.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const utilisateur = exigerConnexion(locals, url);
	return { email: utilisateur.email, commandes: await contexte().paiements.commandesDe(utilisateur.id) };
};
