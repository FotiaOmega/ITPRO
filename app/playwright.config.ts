import { defineConfig } from '@playwright/test';

const port = 4174;
export const DOSSIER_COURRIELS = 'test-results/courriels';
const URL_TEST = process.env.DATABASE_URL_TEST ?? 'postgres://itpro:itpro_local@127.0.0.1:5432/itpro_test';

export default defineConfig({
	testDir: 'e2e',
	workers: 1,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? 'github' : 'list',
	use: { baseURL: `http://127.0.0.1:${port}`, trace: 'off', extraHTTPHeaders: { 'x-forwarded-for': '10.1.1.1' } },
	webServer: [{ command: 'node e2e/faux-stripe.mjs', url: 'http://127.0.0.1:4175/sante', reuseExistingServer: false, env: { WEBHOOK_URL: `http://127.0.0.1:${port}/webhooks/stripe` } }, {
		command: `npm run build && DATABASE_URL=${URL_TEST} npm run migrer && node serveur.js`,
		url: `http://127.0.0.1:${port}/sante`,
		reuseExistingServer: false,
		timeout: 120_000,
		env: {
			PORT: String(port),
			HOST: '127.0.0.1',
			ORIGIN: `http://127.0.0.1:${port}`,
			DATABASE_URL: URL_TEST,
			// Derrière le proxy de l'hébergeur, l'IP réelle vient de cet en-tête ; les tests s'en servent pour simuler des visiteurs.
			ADDRESS_HEADER: 'x-forwarded-for',
			XFF_DEPTH: '1',
			EMAIL_DOSSIER_TEST: DOSSIER_COURRIELS,
			STRIPE_SECRET_KEY: 'sk_test_e2e',
			STRIPE_WEBHOOK_SECRET: 'whsec_e2e',
			STRIPE_API_URL: 'http://127.0.0.1:4175',
			STRIPE_CHECKOUT_ORIGIN: 'http://127.0.0.1:4175'
		}
	}]
});
