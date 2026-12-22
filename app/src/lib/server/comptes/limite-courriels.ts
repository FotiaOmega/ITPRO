import { createHash } from 'node:crypto';
import { creerLimiteur } from '../limiteur.ts';

export type UsageCourriel = 'inscription' | 'reinitialisation';

/**
 * Plafond d'e-mails envoyés à une même adresse, par usage : 1 par minute et 5 par heure.
 * Sans lui, n'importe qui pouvait faire envoyer des dizaines de messages par minute à la boîte d'un tiers
 * (« mot de passe oublié », inscription sur une adresse déjà connue). L'adresse est normalisée puis hachée :
 * elle n'est jamais gardée en clair en mémoire. En mémoire, donc pour une instance unique (comme `limiteur.ts`).
 */
export function creerLimiteCourriels(maintenant: () => number = () => Date.now()) {
	const parMinute = creerLimiteur({ limite: 1, fenetreMs: 60_000 }, maintenant);
	const parHeure = creerLimiteur({ limite: 5, fenetreMs: 3_600_000 }, maintenant);
	return {
		/** Vrai si l'envoi est permis (et alors compté). Le refus ne doit jamais changer la réponse au visiteur. */
		permettre(usage: UsageCourriel, email: string): boolean {
			const cle = `${usage}:${createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`;
			return parMinute.autoriser(cle).autorise && parHeure.autoriser(cle).autorise;
		}
	};
}
