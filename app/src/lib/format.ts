const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' });
const jour = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', dateStyle: 'long' });

export const formatEuros = (centimes: number) => euros.format(centimes / 100);
/** Dates stockées en UTC, toujours affichées à l'heure de Paris. */
export const formatDate = (d: Date | string) => date.format(new Date(d));
/** Jour « AAAA-MM-JJ » en toutes lettres, ou texte vide s'il est absent ou impossible : ne lève jamais d'erreur. */
export function formatJour(texte: unknown) {
	const d = new Date(`${texte}T12:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texte ? jour.format(d) : '';
}

export const LIBELLES_STATUT: Record<string, string> = {
	en_attente_paiement: 'En attente de paiement',
	payee: 'Payée',
	echouee: 'Paiement non abouti',
	partiellement_remboursee: 'Partiellement remboursée',
	remboursee: 'Remboursée'
};
