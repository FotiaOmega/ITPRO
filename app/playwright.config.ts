import { defineConfig } from '@playwright/test';

const port = 4174;
const URL_TEST = process.env.DATABASE_URL_TEST ?? 'postgres://itpro:itpro_local@127.0.0.1:5432/itpro_test';

export default defineConfig({
	testDir: 'e2e',
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? 'github' : 'list',
	use: { baseURL: `http://127.0.0.1:${port}`, trace: 'off' },
	webServer: {
		command: 'npm run build && node build',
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
			XFF_DEPTH: '1'
		}
	}
});
