/** Configuration lue uniquement depuis les variables d'environnement (aucun secret dans le dépôt). */
export type Configuration = {
	baseDeDonnees: string;
	origine: string;
	production: boolean;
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
	return { baseDeDonnees: obligatoire(env, 'DATABASE_URL'), origine, production };
}

let cache: Configuration | undefined;
export const configuration = (): Configuration => (cache ??= lireConfiguration());
