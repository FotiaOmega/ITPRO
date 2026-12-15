// Types globaux de SvelteKit pour l'application ITPRO68.
declare global {
	namespace App {
		interface Error {
			message: string;
			requeteId?: string;
		}
		interface Locals {
			requeteId: string;
			utilisateur: import('#lib/server/comptes/comptes.ts').Utilisateur | null;
			/** Réponse contenant des données personnelles : interdire la mise en cache. */
			pasDeCache?: boolean;
		}
	}
}

export {};
