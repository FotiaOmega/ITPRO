import { describe, expect, it } from 'vitest';
import { lireConfiguration } from './config';

const base = { DATABASE_URL: 'postgres://u:p@localhost:5432/db', ORIGIN: 'https://espace.itpro68.fr', NODE_ENV: 'production' };

describe('lireConfiguration', () => {
	it('lit une configuration complète', () => {
		expect(lireConfiguration(base)).toMatchObject({ baseDeDonnees: base.DATABASE_URL, origine: base.ORIGIN, production: true });
	});
	it('refuse une variable obligatoire absente, sans afficher sa valeur', () => {
		expect(() => lireConfiguration({ ...base, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
	});
	it('exige HTTPS en production', () => {
		expect(() => lireConfiguration({ ...base, ORIGIN: 'http://espace.itpro68.fr' })).toThrow(/HTTPS/);
	});
	it('accepte HTTP en local', () => {
		expect(lireConfiguration({ ...base, NODE_ENV: 'development', ORIGIN: 'http://localhost:5173' }).production).toBe(false);
	});
});
