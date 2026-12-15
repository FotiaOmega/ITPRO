import { expect, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOSSIER_COURRIELS } from '../playwright.config.ts';

export const MDP = 'cheval agrafe batterie';
export const adresse = () => `client-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@exemple.fr`;
export const ipAleatoire = () => `10.2.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

export function dernierLien(email: string, chemin: string) {
	const courriels = readdirSync(DOSSIER_COURRIELS)
		.sort()
		.map((f) => JSON.parse(readFileSync(join(DOSSIER_COURRIELS, f), 'utf8')))
		.filter((c) => c.a === email);
	const lien = courriels.at(-1)?.texte.match(new RegExp(`https?://\\S+/${chemin}/\\S+`))?.[0];
	if (!lien) throw new Error(`Aucun lien ${chemin} pour ${email}`);
	return new URL(lien).pathname;
}

export async function inscrireEtVerifier(page: Page, email: string) {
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

export async function connecter(page: Page, email: string, motDePasse = MDP) {
	await page.goto('/connexion');
	await page.getByLabel('Adresse e-mail').fill(email);
	await page.getByLabel('Mot de passe').fill(motDePasse);
	await page.getByRole('button', { name: 'Me connecter' }).click();
}
