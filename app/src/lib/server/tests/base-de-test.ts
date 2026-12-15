import { runner } from 'node-pg-migrate';
import { fileURLToPath } from 'node:url';
import { creerPool } from '../db';

export const URL_TEST = process.env.DATABASE_URL_TEST ?? 'postgres://itpro:itpro_local@127.0.0.1:5432/itpro_test';
const dossier = fileURLToPath(new URL('../../../../migrations', import.meta.url));

export const migrer = (direction: 'up' | 'down', count = Infinity) =>
	runner({ databaseUrl: URL_TEST, dir: dossier, direction, count, migrationsTable: 'pgmigrations', log: () => {}, singleTransaction: true });

/** Base de test vierge et migrée. */
export async function baseVierge() {
	const pool = creerPool(URL_TEST);
	await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
	await migrer('up');
	return pool;
}
