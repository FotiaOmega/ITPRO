import { contexte } from '#lib/server/contexte.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request }) => {
		const email = String((await request.formData()).get('email') ?? '');
		await contexte().comptes.demanderReinitialisation(email);
		return { envoye: true };
	}
};
