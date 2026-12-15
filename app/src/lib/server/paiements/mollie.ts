/**
 * Client minimal de l'API Mollie v2 (paiement sur page hébergée : aucun numéro de carte ne transite par ITPRO).
 * Seuls les champs utiles sont lus ; la clé API vient de l'environnement.
 */
export type PaiementFournisseur = { id: string; statut: string; montantCentimes: number; remboursCentimes: number; commandeId: string | null };
export type Fournisseur = {
	creer(demande: { montantCentimes: number; description: string; urlRetour: string; urlWebhook: string; metadonnees: { commandeId: string } }): Promise<{ id: string; urlPaiement: string }>;
	lire(id: string): Promise<PaiementFournisseur | null>;
};

const versValeur = (centimes: number) => (centimes / 100).toFixed(2);
const versCentimes = (valeur: string | undefined) => (valeur ? Math.round(Number(valeur) * 100) : 0);

export function creerMollie(cleApi: string, urlApi = 'https://api.mollie.com/v2'): Fournisseur {
	const appeler = async (chemin: string, init: RequestInit = {}) =>
		fetch(`${urlApi}${chemin}`, {
			...init,
			headers: { Authorization: `Bearer ${cleApi}`, 'Content-Type': 'application/json', ...init.headers },
			signal: AbortSignal.timeout(10_000)
		});

	return {
		async creer({ montantCentimes, description, urlRetour, urlWebhook, metadonnees }) {
			const r = await appeler('/payments', {
				method: 'POST',
				body: JSON.stringify({
					amount: { currency: 'EUR', value: versValeur(montantCentimes) },
					description,
					redirectUrl: urlRetour,
					webhookUrl: urlWebhook,
					locale: 'fr_FR',
					metadata: metadonnees
				})
			});
			if (!r.ok) throw new Error(`Mollie : création refusée (HTTP ${r.status})`);
			const p = await r.json();
			return { id: p.id, urlPaiement: p._links.checkout.href };
		},
		async lire(id) {
			const r = await appeler(`/payments/${encodeURIComponent(id)}`);
			if (r.status === 404) return null;
			if (!r.ok) throw new Error(`Mollie : lecture impossible (HTTP ${r.status})`);
			const p = await r.json();
			return {
				id: p.id,
				statut: p.status,
				montantCentimes: p.amount?.currency === 'EUR' ? versCentimes(p.amount.value) : -1,
				remboursCentimes: versCentimes(p.amountRefunded?.value),
				commandeId: typeof p.metadata?.commandeId === 'string' ? p.metadata.commandeId : null
			};
		}
	};
}
