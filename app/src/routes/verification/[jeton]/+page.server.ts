import { contexte } from '#lib/server/contexte.ts';
import type { Actions } from './$types';

// Confirmation par un bouton (POST) : les antivirus de messagerie qui ouvrent les liens ne consomment pas le jeton.
export const actions: Actions = {
	default: async ({ params }) => ({ verifie: await contexte().comptes.verifierEmail(params.jeton) })
};
