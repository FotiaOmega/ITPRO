import { describe, expect, it } from 'vitest';
import { lireConfiguration } from './config';

const base = { DATABASE_URL: 'postgres://u:p@localhost:5432/db', ORIGIN: 'https://espace.itpro68.com', NODE_ENV: 'production', STRIPE_SECRET_KEY: 'rk_live_abc', STRIPE_WEBHOOK_SECRET: 'whsec_abc' };

describe('lireConfiguration', () => {
	it('lit une configuration complète', () => {
		expect(lireConfiguration(base)).toMatchObject({ baseDeDonnees: base.DATABASE_URL, origine: base.ORIGIN, production: true });
	});
	it('refuse une variable obligatoire absente, sans afficher sa valeur', () => {
		expect(() => lireConfiguration({ ...base, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
	});
	it('exige HTTPS en production', () => {
		expect(() => lireConfiguration({ ...base, ORIGIN: 'http://espace.itpro68.com' })).toThrow(/HTTPS/);
	});
	it('exige une clé Stripe live en production, et une clé secrète (jamais publiable)', () => {
		expect(() => lireConfiguration({ ...base, STRIPE_SECRET_KEY: 'rk_test_abc' })).toThrow(/live/);
		expect(() => lireConfiguration({ ...base, STRIPE_SECRET_KEY: 'pk_live_abc' })).toThrow(/clé secrète/);
		expect(() => lireConfiguration({ ...base, STRIPE_SECRET_KEY: undefined })).toThrow(/STRIPE_SECRET_KEY/);
	});
	it('exige le secret de signature des webhooks', () => {
		expect(() => lireConfiguration({ ...base, STRIPE_WEBHOOK_SECRET: undefined })).toThrow(/STRIPE_WEBHOOK_SECRET/);
		expect(() => lireConfiguration({ ...base, STRIPE_WEBHOOK_SECRET: 'abc' })).toThrow(/whsec_/);
	});
	it('interdit le faux Stripe en production', () => {
		expect(() => lireConfiguration({ ...base, STRIPE_API_URL: 'http://127.0.0.1:4175' })).toThrow(/tests/);
		expect(lireConfiguration(base).origineCheckout).toBe('https://checkout.stripe.com');
	});
	it('accepte HTTP en local', () => {
		expect(lireConfiguration({ ...base, NODE_ENV: 'development', ORIGIN: 'http://localhost:5173', STRIPE_SECRET_KEY: 'rk_test_abc' }).production).toBe(false);
	});
});
