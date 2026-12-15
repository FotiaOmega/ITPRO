import { exigerConnexion } from '#lib/server/session-web.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const utilisateur = exigerConnexion(locals, url);
	return { email: utilisateur.email };
};
