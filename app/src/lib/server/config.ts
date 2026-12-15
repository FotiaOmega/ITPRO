/** Configuration lue uniquement depuis les variables d'environnement (aucun secret dans le dépôt). */
export type Configuration = {
	baseDeDonnees: string;
	origine: string;
	production: boolean;
	cleMollie: string;
	urlMollie: string;
	/** Seule destination externe autorisée pour une redirection (page de paiement hébergée). */
	origineCheckout: string;
};

type Env = Record<string, string | undefined>;

function obligatoire(env: Env, nom: string): string {
	const valeur = env[nom]?.trim();
	if (!valeur) throw new Error(`Variable d'environnement manquante : ${nom}`);
	return valeur;
}

export function lireConfiguration(env: Env = process.env): Configuration {
	const production = env.NODE_ENV === 'production';
	const origine = obligatoire(env, 'ORIGIN');
	if (production && !origine.startsWith('https://')) throw new Error('ORIGIN doit être en HTTPS en production');
	const cleMollie = obligatoire(env, 'MOLLIE_API_KEY');
	if (production && !cleMollie.startsWith('live_')) throw new Error('MOLLIE_API_KEY doit être une clé live_ en production');
	return { baseDeDonnees: obligatoire(env, 'DATABASE_URL'), origine, production, cleMollie, urlMollie: env.MOLLIE_API_URL ?? 'https://api.mollie.com/v2', origineCheckout: env.MOLLIE_CHECKOUT_ORIGIN ?? 'https://www.mollie.com' };
}

let cache: Configuration | undefined;
export const configuration = (): Configuration => (cache ??= lireConfiguration());
