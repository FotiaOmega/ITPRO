import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DOSSIER_COURRIELS } from '../playwright.config.ts';

const MDP = 'cheval agrafe batterie';
const adresse = () => `client-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@exemple.fr`;

function dernierLien(email: string, chemin: string) {
	const courriels = readdirSync(DOSSIER_COURRIELS)
		.sort()
		.map((f) => JSON.parse(readFileSync(join(DOSSIER_COURRIELS, f), 'utf8')))
		.filter((c) => c.a === email);
	const lien = courriels.at(-1)?.texte.match(new RegExp(`https?://\\S+/${chemin}/\\S+`))?.[0];
	if (!lien) throw new Error(`Aucun lien ${chemin} pour ${email}`);
	return new URL(lien).pathname;
}

async function inscrireEtVerifier(page: Page, email: string) {
	await page.goto('/inscription');
	await page.getByLabel('Adresse e-mail').fill(email);
	await page.getByLabel('Mot de passe', { exact: true }).fill(MDP);
	await page.getByLabel('Mot de passe, une seconde fois').fill(MDP);
	await page.getByRole('button', { name: 'Créer mon espace' }).click();
	await expect(page.getByRole('status')).toContainText(email);
	await page.goto(dernierLien(email, 'verification'));
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
	await expect(page.getByRole('status')).toContainText('confirmée');
}

async function connecter(page: Page, email: string, motDePasse = MDP) {
	await page.goto('/connexion');
	await page.getByLabel('Adresse e-mail').fill(email);
	await page.getByLabel('Mot de passe').fill(motDePasse);
	await page.getByRole('button', { name: 'Me connecter' }).click();
}

test.beforeAll(() => rmSync(DOSSIER_COURRIELS, { recursive: true, force: true }));
// Chaque test simule un visiteur distinct (adresse IP transmise par le proxy de l'hébergeur).
test.beforeEach(({ context }) => context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.2.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` }));

test('parcours complet : inscription, confirmation, connexion, espace, déconnexion', async ({ page, context }) => {
	const email = adresse();
	await inscrireEtVerifier(page, email);
	await connecter(page, email);
	await expect(page).toHaveURL('/compte');
	await expect(page.getByRole('main')).toContainText(email);
	const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
	expect(axe.violations.map((v) => v.id)).toEqual([]);

	const cookie = (await context.cookies()).find((c) => c.name === 'itpro_session')!;
	expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
	const reponse = await page.request.get('/compte');
	expect(reponse.headers()['cache-control']).toBe('no-store');

	await page.getByRole('button', { name: 'Me déconnecter' }).click();
	await expect(page).toHaveURL('/connexion');
	await page.goto('/compte');
	await expect(page).toHaveURL('/connexion?suite=%2Fcompte');
});

test('l’espace client est inaccessible sans connexion', async ({ page }) => {
	await page.goto('/compte');
	await expect(page).toHaveURL('/connexion?suite=%2Fcompte');
});

test('après connexion, une destination externe est ignorée (pas de redirection ouverte)', async ({ page }) => {
	const email = adresse();
	await inscrireEtVerifier(page, email);
	await page.goto('/connexion?suite=//site-malveillant.example');
	await page.getByLabel('Adresse e-mail').fill(email);
	await page.getByLabel('Mot de passe').fill(MDP);
	await page.getByRole('button', { name: 'Me connecter' }).click();
	await expect(page).toHaveURL('/compte');
});

test('mauvais mot de passe : message générique, champ e-mail conservé', async ({ page }) => {
	const email = adresse();
	await inscrireEtVerifier(page, email);
	await connecter(page, email, 'mauvais mot de passe');
	await expect(page.getByRole('alert')).toHaveText('Adresse e-mail ou mot de passe incorrect.');
	await expect(page.getByLabel('Adresse e-mail')).toHaveValue(email);
});

test('mot de passe oublié : nouveau mot de passe, ancien refusé', async ({ page }) => {
	const email = adresse();
	await inscrireEtVerifier(page, email);
	await page.goto('/mot-de-passe-oublie');
	await page.getByLabel('Adresse e-mail de votre espace client').fill(email);
	await page.getByRole('button', { name: 'Recevoir un lien' }).click();
	await expect(page.getByRole('status')).toBeVisible();
	await page.goto(dernierLien(email, 'reinitialisation'));
	await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('nouvelle phrase secrete');
	await page.getByLabel('Nouveau mot de passe, une seconde fois').fill('nouvelle phrase secrete');
	await page.getByRole('button', { name: 'Enregistrer' }).click();
	await expect(page.getByRole('status')).toContainText('changé');
	await connecter(page, email);
	await expect(page.getByRole('alert')).toBeVisible();
	await connecter(page, email, 'nouvelle phrase secrete');
	await expect(page).toHaveURL('/compte');
});

for (const schema of ['light', 'dark'] as const) for (const chemin of ['/', '/inscription', '/connexion', '/mot-de-passe-oublie']) {
	test(`${chemin} (${schema}) respecte WCAG 2.2 AA selon axe`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: schema });
		await page.goto(chemin);
		const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
		expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ') + ' ' + n.failureSummary).join(' | ')}`)).toEqual([]);
	});
}
