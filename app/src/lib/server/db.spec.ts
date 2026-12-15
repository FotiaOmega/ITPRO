import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { enTransaction } from './db';
import { baseVierge, migrer } from './tests/base-de-test';

let pool: pg.Pool;
beforeAll(async () => (pool = await baseVierge()));
afterAll(() => pool.end());

describe('migrations', () => {
	it('sont réversibles : tout annuler puis tout réappliquer', async () => {
		const tables = async () => (await pool.query("select tablename from pg_tables where schemaname='public' and tablename <> 'pgmigrations' order by 1")).rows.map((r) => r.tablename);
		const avant = await tables();
		expect(avant).toContain('journal_audit');
		await migrer('down');
		expect(await tables()).toEqual([]);
		await migrer('up');
		expect(await tables()).toEqual(avant);
	});
});

describe('base de données', () => {
	it('les sessions sont en UTC', async () => {
		expect((await pool.query('show timezone')).rows[0].TimeZone).toBe('UTC');
	});
	it('une transaction en échec est entièrement annulée', async () => {
		await expect(
			enTransaction(pool, async (c) => {
				await c.query("insert into journal_audit (action, ressource) values ('test.a', 'x')");
				throw new Error('échec simulé');
			})
		).rejects.toThrow('échec simulé');
		expect((await pool.query("select count(*)::int as n from journal_audit where ressource = 'x'")).rows[0].n).toBe(0);
	});
});
