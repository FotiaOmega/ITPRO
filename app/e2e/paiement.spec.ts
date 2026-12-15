import { expect, test, type Page } from '@playwright/test';
import { adresse, connecter, inscrireEtVerifier, ipAleatoire } from './outils.ts';

test.beforeEach(({ context }) => context.setExtraHTTPHeaders({ 'x-forwarded-for': ipAleatoire() }));

const COMMANDE = '/compte/commande?catalogue=particuliers&packs=wifi&cp=68100&commune=Mulhouse';

async function clientConnecte(page: Page) {
	const email = adresse();
	await inscrireEtVerifier(page, email);
	await connecter(page, email);
	await expect(page).toHaveURL('/compte');
	return email;
}

test('paiement réussi : montant serveur, page Mollie, webhook, commande payée', async ({ page }) => {
	await clientConnecte(page);
	await page.goto(COMMANDE + '&total=1&prix=1');
	await expect(page.getByRole('table')).toContainText('75,00');
	await page.getByRole('button', { name: /Payer 75,00/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Payer 75.00 €');
	await page.getByRole('button', { name: 'Payer' }).click();
	await expect(page).toHaveURL(/\/compte\/commandes\/[0-9a-f-]{36}$/);
	await expect(page.locator('.statut')).toContainText('Payée');
	await page.goto('/compte');
	await expect(page.getByRole('main')).toContainText('Payée');
});

test('paiement refusé puis réessayé avec succès', async ({ page }) => {
	await clientConnecte(page);
	await page.goto(COMMANDE);
	await page.getByRole('button', { name: /Payer/ }).click();
	await page.getByRole('button', { name: 'Refuser' }).click();
	await expect(page.locator('.statut')).toContainText('Paiement non abouti');
	await page.getByRole('button', { name: /Payer 75,00/ }).click();
	await page.getByRole('button', { name: 'Payer' }).click();
	await expect(page.locator('.statut')).toContainText('Payée');
});

test('remboursement signalé par Mollie', async ({ page, request }) => {
	await clientConnecte(page);
	await page.goto(COMMANDE);
	await page.getByRole('button', { name: /Payer/ }).click();
	const id = new URL(page.url()).pathname.split('/').pop();
	await page.getByRole('button', { name: 'Payer' }).click();
	await expect(page.locator('.statut')).toContainText('Payée');
	await request.post(`http://127.0.0.1:4175/rembourser/${id}?montant=75.00`);
	await page.reload();
	await expect(page.locator('.statut')).toContainText('Remboursée');
});

test('anti-IDOR : la commande d’un autre client répond 404', async ({ page, browser }) => {
	await clientConnecte(page);
	await page.goto(COMMANDE);
	await page.getByRole('button', { name: /Payer/ }).click();
	await page.getByRole('button', { name: 'Refuser' }).click();
	const urlCommande = new URL(page.url()).pathname;

	const autre = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': ipAleatoire() } });
	const page2 = await autre.newPage();
	await clientConnecte(page2);
	expect((await page2.goto(urlCommande))?.status()).toBe(404);
	const relance = await page2.request.post(`${urlCommande}?/payer`, { headers: { origin: 'http://127.0.0.1:4174', 'content-type': 'application/x-www-form-urlencoded' }, data: '' });
	expect(relance.status()).toBe(404);
	await autre.close();
});

test('un webhook forgé (identifiant inventé) ne change rien et répond 200', async ({ request }) => {
	const r = await request.post('/webhooks/mollie', { headers: { 'content-type': 'application/x-www-form-urlencoded' }, data: 'id=tr_invente' });
	expect(r.status()).toBe(200);
});

test('prestation sur devis : pas de paiement en ligne', async ({ page }) => {
	await clientConnecte(page);
	await page.goto('/compte/commande?catalogue=particuliers&packs=diagnostic&cp=68870&commune=Bartenheim');
	await expect(page.getByRole('main')).toContainText('devis personnalisé');
	await expect(page.getByRole('button', { name: /Payer/ })).toHaveCount(0);
});
