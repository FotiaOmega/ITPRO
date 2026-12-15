import { configuration } from './config.ts';
import { creerEnvoi } from './courriel.ts';
import { creerPool } from './db.ts';
import { creerServiceComptes, type ServiceComptes } from './comptes/comptes.ts';
import { creerStripe } from './paiements/stripe.ts';
import { creerServicePaiements, type ServicePaiements } from './paiements/paiements.ts';

/** Services partagés par l'application, créés à la première utilisation (aucune connexion au build). */
let services: { comptes: ServiceComptes; paiements: ServicePaiements; securise: boolean; origineCheckout: string } | undefined;

export function contexte() {
	if (!services) {
		const config = configuration();
		const pool = creerPool(config.baseDeDonnees);
		services = {
			comptes: creerServiceComptes({ pool, envoyer: creerEnvoi(), origine: config.origine }),
			paiements: creerServicePaiements({ pool, fournisseur: creerStripe(config.cleStripe, config.secretWebhookStripe, config.urlStripe), origine: config.origine }),
			securise: config.origine.startsWith('https://'),
			origineCheckout: config.origineCheckout
		};
	}
	return services;
}

export const COOKIE_SESSION = 'itpro_session';
