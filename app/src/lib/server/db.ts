import pg from 'pg';

/** Pool PostgreSQL. Toutes les sessions sont en UTC : les dates sont stockées en UTC et affichées en Europe/Paris. */
export function creerPool(chaineConnexion: string): pg.Pool {
	return new pg.Pool({ connectionString: chaineConnexion, max: 10, options: '-c TimeZone=UTC' });
}

export type Executeur = Pick<pg.PoolClient, 'query'>;

/** Exécute `travail` dans une transaction : validée si tout réussit, annulée sinon. */
export async function enTransaction<T>(pool: pg.Pool, travail: (client: pg.PoolClient) => Promise<T>): Promise<T> {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		const resultat = await travail(client);
		await client.query('COMMIT');
		return resultat;
	} catch (erreur) {
		await client.query('ROLLBACK');
		throw erreur;
	} finally {
		client.release();
	}
}
