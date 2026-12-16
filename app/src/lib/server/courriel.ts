import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import nodemailer from 'nodemailer';

export type Courriel = { a: string; sujet: string; texte: string };
export type Envoyer = (courriel: Courriel) => Promise<void>;

/**
 * Envoi par SMTP (fournisseur configuré par variables d'environnement), ou, hors production,
 * dépôt dans un dossier local (EMAIL_DOSSIER_TEST) pour le développement et les tests e2e.
 */
export function creerEnvoi(env: Record<string, string | undefined> = process.env): Envoyer {
	if (env.SMTP_URL) {
		const transport = nodemailer.createTransport(env.SMTP_URL);
		const expediteur = env.EMAIL_EXPEDITEUR ?? 'ITPRO68 <ne-pas-repondre@itpro68.com>';
		return async ({ a, sujet, texte }) => void (await transport.sendMail({ from: expediteur, to: a, subject: sujet, text: texte }));
	}
	if (env.NODE_ENV === 'production') throw new Error('Variable d’environnement manquante : SMTP_URL');
	const dossier = env.EMAIL_DOSSIER_TEST ?? '.courriels';
	mkdirSync(dossier, { recursive: true });
	return async (courriel) => writeFileSync(join(dossier, `${Date.now()}-${Math.random().toString(36).slice(2)}.json`), JSON.stringify(courriel));
}
