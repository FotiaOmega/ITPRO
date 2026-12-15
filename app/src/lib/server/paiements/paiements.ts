import type pg from 'pg';
import { calculerDevisServeur, type ErreurDevis } from '../devis.ts';
import { enTransaction } from '../db.ts';
import { journal } from '../journal.ts';
import { etatCommande, type EtatCommande } from './etats.ts';
import type { Fournisseur } from './mollie.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_PAIEMENT = /^tr_[A-Za-z0-9]{1,64}$/;

export type Commande = {
	id: string;
	statut: EtatCommande;
	catalogue: string;
	lignes: { id: string; nom: string; prixCentimes: number }[];
	commune: { nom: string; cp: string } | null;
	trajetCentimes: number;
	totalCentimes: number;
	creeLe: Date;
};

const versCommande = (r: Record<string, unknown>): Commande => ({
	id: r.id as string,
	statut: r.statut as EtatCommande,
	catalogue: r.catalogue as string,
	lignes: r.lignes as Commande['lignes'],
	commune: r.commune as Commande['commune'],
	trajetCentimes: r.trajet_centimes as number,
	totalCentimes: r.total_centimes as number,
	creeLe: r.cree_le as Date
});

type Dependances = { pool: pg.Pool; fournisseur: Fournisseur; origine: string };

export function creerServicePaiements({ pool, fournisseur, origine }: Dependances) {
	async function nouveauPaiement(commandeId: string, totalCentimes: number) {
		const { id, urlPaiement } = await fournisseur.creer({
			montantCentimes: totalCentimes,
			description: `ITPRO68 — commande ${commandeId.slice(0, 8)}`,
			urlRetour: `${origine}/compte/commandes/${commandeId}`,
			urlWebhook: `${origine}/webhooks/mollie`,
			metadonnees: { commandeId }
		});
		if (!ID_PAIEMENT.test(id)) throw new Error('Mollie : identifiant de paiement inattendu');
		await pool.query('insert into paiements (id, commande_id, statut, montant_centimes) values ($1, $2, $3, $4)', [id, commandeId, 'open', totalCentimes]);
		return urlPaiement;
	}

	/** Lecture filtrée par propriétaire (anti-IDOR) : null si la commande n'existe pas ou appartient à un autre client. */
	async function commandePour(utilisateurId: string, commandeId: string): Promise<Commande | null> {
		if (!UUID.test(commandeId)) return null;
		const { rows } = await pool.query('select * from commandes where id = $1 and utilisateur_id = $2', [commandeId, utilisateurId]);
		return rows[0] ? versCommande(rows[0]) : null;
	}

	return {
		commandePour,
		/** Crée une commande à partir d'identifiants seulement ; le montant est recalculé ici. */
		async commander(utilisateurId: string, selection: unknown): Promise<{ ok: true; commandeId: string; urlPaiement: string } | { ok: false; erreur: ErreurDevis | 'sur_devis' }> {
			const devis = calculerDevisServeur(selection);
			if (!devis.ok) return devis;
			if (devis.surDevis || devis.totalCentimes === null) return { ok: false, erreur: 'sur_devis' };
			const { rows } = await pool.query(
				`insert into commandes (utilisateur_id, catalogue, lignes, commune, tournee_reguliere, trajet_centimes, total_centimes)
				 values ($1, $2, $3, $4, $5, $6, $7) returning id`,
				[utilisateurId, devis.catalogue, JSON.stringify(devis.lignes), devis.commune && JSON.stringify(devis.commune), devis.tourneeReguliere, devis.trajetCentimes, devis.totalCentimes]
			);
			const commandeId = rows[0].id as string;
			journal.info('commande créée', { commandeId, totalCentimes: devis.totalCentimes });
			return { ok: true, commandeId, urlPaiement: await nouveauPaiement(commandeId, devis.totalCentimes) };
		},

		async relancerPaiement(utilisateurId: string, commandeId: string) {
			const commande = await commandePour(utilisateurId, commandeId);
			if (!commande) return { ok: false, erreur: 'introuvable' } as const;
			if (commande.statut !== 'echouee' && commande.statut !== 'en_attente_paiement') return { ok: false, erreur: 'deja_payee' } as const;
			return { ok: true, urlPaiement: await nouveauPaiement(commandeId, commande.totalCentimes) } as const;
		},

		/**
		 * Webhook Mollie. Le contenu reçu n'est jamais cru : seul l'identifiant sert à relire le paiement
		 * chez Mollie avec la clé secrète. Idempotent et indépendant de l'ordre d'arrivée.
		 */
		async traiterWebhook(idRecu: string): Promise<'traite' | 'deja_traite' | 'ignore'> {
			if (!ID_PAIEMENT.test(idRecu)) return 'ignore';
			const connu = await pool.query('select commande_id, montant_centimes from paiements where id = $1', [idRecu]);
			if (!connu.rows[0]) return 'ignore';
			const distant = await fournisseur.lire(idRecu);
			const { commande_id: commandeId, montant_centimes: montant } = connu.rows[0];
			if (!distant || distant.montantCentimes !== montant || distant.commandeId !== commandeId) {
				journal.avertissement('webhook incohérent ignoré', { paiementId: idRecu, commandeId });
				return 'ignore';
			}
			return enTransaction(pool, async (client) => {
				// Verrou sur la commande : les webhooks simultanés d'une même commande sont traités l'un après l'autre.
				const commande = await client.query('select total_centimes from commandes where id = $1 for update', [commandeId]);
				const nouveau = await client.query(
					'insert into evenements_paiement (paiement_id, statut, rembourse_centimes) values ($1, $2, $3) on conflict do nothing returning id',
					[idRecu, distant.statut, distant.remboursCentimes]
				);
				if (!nouveau.rows[0]) return 'deja_traite' as const;
				await client.query('update paiements set statut = $2, rembourse_centimes = $3, maj_le = now() where id = $1', [idRecu, distant.statut, distant.remboursCentimes]);
				const tous = await client.query('select statut, montant_centimes, rembourse_centimes from paiements where commande_id = $1', [commandeId]);
				const etat = etatCommande(
					commande.rows[0].total_centimes,
					tous.rows.map((p) => ({ statut: p.statut, montantCentimes: p.montant_centimes, remboursCentimes: p.rembourse_centimes }))
				);
				await client.query('update commandes set statut = $2, maj_le = now() where id = $1', [commandeId, etat]);
				journal.info('paiement mis à jour', { paiementId: idRecu, commandeId, statutPaiement: distant.statut, statutCommande: etat });
				return 'traite' as const;
			});
		},

		async commandesDe(utilisateurId: string): Promise<Commande[]> {
			const { rows } = await pool.query('select * from commandes where utilisateur_id = $1 order by cree_le desc', [utilisateurId]);
			return rows.map(versCommande);
		}
	};
}

export type ServicePaiements = ReturnType<typeof creerServicePaiements>;
