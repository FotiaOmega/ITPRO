import { expect, test } from '@playwright/test';

const ip = () => `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

test('les pages portent les en-têtes de sécurité et une CSP stricte', async ({ request }) => {
	const r = await request.get('/');
	expect(r.status()).toBe(200);
	const h = r.headers();
	expect(h['content-security-policy']).toContain("script-src 'self'");
	expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
	expect(h['strict-transport-security']).toBe('max-age=31536000');
	expect(h['x-content-type-options']).toBe('nosniff');
	expect(h['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
});

test('la page d’accueil s’affiche sans erreur ni violation CSP', async ({ page }) => {
	const erreurs: string[] = [];
	page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
	page.on('pageerror', (e) => erreurs.push(e.message));
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Espace client ITPRO68');
	await page.getByRole('link', { name: 'Me connecter' }).click();
	await expect(page.locator('#svelte-announcer')).toHaveCount(1);
	expect(erreurs).toEqual([]);
});

test('un formulaire envoyé depuis un autre site est refusé (CSRF)', async ({ request }) => {
	const r = await request.post('/', {
		headers: { origin: 'https://site-malveillant.example', 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-for': ip() },
		data: 'a=1'
	});
	expect(r.status()).toBe(403);
});

test('au-delà de 30 envois par minute, la même adresse est freinée (429)', async ({ request }) => {
	const adresse = ip();
	const statuts: number[] = [];
	const memeSite = { origin: 'http://127.0.0.1:4174' };
	for (let i = 0; i < 31; i++) statuts.push((await request.post('/sante', { headers: { ...memeSite, 'x-forwarded-for': adresse } })).status());
	expect(statuts.slice(0, 30).every((s) => s !== 429)).toBe(true);
	expect(statuts[30]).toBe(429);
	expect((await request.post('/sante', { headers: { ...memeSite, 'x-forwarded-for': ip() } })).status()).not.toBe(429);
});

test('le webhook Stripe a son propre quota : 40 appels de suite ne sont pas freinés par la limite des visiteurs', async ({ request }) => {
	const adresse = ip();
	const statuts: number[] = [];
	for (let i = 0; i < 40; i++)
		statuts.push((await request.post('/webhooks/stripe', { headers: { 'content-type': 'application/json', 'x-forwarded-for': adresse }, data: '{}' })).status());
	// Sans signature valide, chaque appel est refusé (400), mais jamais par la limite de débit (429).
	expect(statuts.every((s) => s === 400)).toBe(true);
});

test('une page inconnue renvoie 404 sans détail technique', async ({ page }) => {
	const r = await page.goto('/inexistante');
	expect(r?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
	expect(await page.content()).not.toMatch(/at .*\.js:\d+|node_modules/);
});

test('la sonde de santé répond sans information interne', async ({ request }) => {
	const r = await request.get('/sante');
	expect(await r.json()).toEqual({ etat: 'ok' });
});
