export type EtatCommande = 'en_attente_paiement' | 'payee' | 'echouee' | 'partiellement_remboursee' | 'remboursee';
export type EtatPaiement = { statut: string; montantCentimes: number; remboursCentimes: number };

const ECHECS = new Set(['failed', 'canceled', 'expired']);

/**
 * État d'une commande, recalculé à partir de l'ensemble de ses paiements (jamais d'un seul événement) :
 * l'ordre d'arrivée des webhooks n'a donc pas d'importance.
 */
export function etatCommande(totalCentimes: number, paiements: EtatPaiement[]): EtatCommande {
	const paye = paiements.find((p) => p.statut === 'paid' && p.montantCentimes === totalCentimes);
	if (paye) {
		if (paye.remboursCentimes >= totalCentimes) return 'remboursee';
		if (paye.remboursCentimes > 0) return 'partiellement_remboursee';
		return 'payee';
	}
	if (paiements.length && paiements.every((p) => ECHECS.has(p.statut))) return 'echouee';
	return 'en_attente_paiement';
}
