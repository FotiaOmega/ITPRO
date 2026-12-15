/** Configuration lue uniquement depuis les variables d'environnement (aucun secret dans le dépôt). */
export type Configuration = {
	baseDeDonnees: string;
	origine: string;
	production: boolean;
	cleStripe: string;
	secretWebhookStripe: string;
	/** Adresse de l'API Stripe : à remplacer seulement pour les tests (faux Stripe local). */
	urlStripe: string | undefined;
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
	const cleStripe = obligatoire(env, 'STRIPE_SECRET_KEY');
	if (!/^(sk|rk)_(test|live)_/.test(cleStripe)) throw new Error('STRIPE_SECRET_KEY doit être une clé secrète Stripe (rk_… restreinte de préférence)');
	if (production && !/^(sk|rk)_live_/.test(cleStripe)) throw new Error('STRIPE_SECRET_KEY doit être une clé live en production');
	const secretWebhookStripe = obligatoire(env, 'STRIPE_WEBHOOK_SECRET');
	if (!secretWebhookStripe.startsWith('whsec_')) throw new Error('STRIPE_WEBHOOK_SECRET doit commencer par whsec_');
	if (production && (env.STRIPE_API_URL || env.STRIPE_CHECKOUT_ORIGIN)) throw new Error('STRIPE_API_URL et STRIPE_CHECKOUT_ORIGIN sont réservés aux tests');
	return {
		baseDeDonnees: obligatoire(env, 'DATABASE_URL'),
		origine,
		production,
		cleStripe,
		secretWebhookStripe,
		urlStripe: env.STRIPE_API_URL || undefined,
		origineCheckout: env.STRIPE_CHECKOUT_ORIGIN ?? 'https://checkout.stripe.com'
	};
}

let cache: Configuration | undefined;
export const configuration = (): Configuration => (cache ??= lireConfiguration());
