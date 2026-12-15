const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' });

export const formatEuros = (centimes: number) => euros.format(centimes / 100);
/** Dates stockées en UTC, toujours affichées à l'heure de Paris. */
export const formatDate = (d: Date | string) => date.format(new Date(d));

export const LIBELLES_STATUT: Record<string, string> = {
	en_attente_paiement: 'En attente de paiement',
	payee: 'Payée',
	echouee: 'Paiement non abouti',
	partiellement_remboursee: 'Partiellement remboursée',
	remboursee: 'Remboursée'
};
