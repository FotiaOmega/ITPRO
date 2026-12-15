import type pg from 'pg';
import { calculerDevisServeur, type ErreurDevis } from '../devis.ts';
import { enTransaction } from '../db.ts';
import { journal } from '../journal.ts';
import { etatCommande, type EtatCommande } from './etats.ts';
import type { Fournisseur, SessionDistante } from './stripe.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_SESSION = /^cs_[A-Za-z0-9_]+$/;

/** Événements Stripe qui changent ce que voit le client ; les autres sont acquittés sans effet. */
const EVENEMENTS_SESSION = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'checkout.session.expired']);
const EVENEMENTS_CHARGE = new Set(['charge.refunded', 'charge.dispute.created', 'charge.dispute.closed']);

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

export type ResultatWebhook = 'traite' | 'deja_traite' | 'ignore' | 'incoherent' | 'pas_pret' | 'signature_invalide';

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

/** Statut d'une tentative, déduit de la session relue chez Stripe. */
export function statutPaiement(s: SessionDistante): 'open' | 'processing' | 'paid' | 'failed' | 'expired' {
	if (s.paye) return 'paid';
	if (s.statut === 'expired') return 'expired';
	if (s.statut === 'complete') return s.etatPaymentIntent === 'requires_payment_method' || s.etatPaymentIntent === 'canceled' ? 'failed' : 'processing';
	return 'open';
}

/** Lignes envoyées à Stripe (facture) : prestations puis déplacement ; leur somme doit être le total de la commande. */
export function lignesFacture(c: Commande) {
	const lignes = c.lignes.map((l) => ({ nom: l.nom, prixCentimes: l.prixCentimes }));
	if (c.trajetCentimes > 0) lignes.push({ nom: c.commune ? `Déplacement — ${c.commune.nom} (${c.commune.cp})` : 'Déplacement', prixCentimes: c.trajetCentimes });
	if (lignes.reduce((t, l) => t + l.prixCentimes, 0) !== c.totalCentimes) throw new Error('Lignes de facture incohérentes avec le total');
	return lignes;
}

type Dependances = { pool: pg.Pool; fournisseur: Fournisseur; origine: string };
type Client = { id: string; email: string };

export function creerServicePaiements({ pool, fournisseur, origine }: Dependances) {
	/**
	 * Adresse de paiement d'une commande. La tentative est enregistrée AVANT l'appel à Stripe ; son identifiant
	 * sert de clé d'idempotence et ses paramètres (dont l'expiration) sont figés : un nouvel essai après une
	 * panne renvoie la même session, et une tentative encore ouverte est réutilisée au lieu d'en créer une autre.
	 */
	async function adressePaiement(commandeId: string, email: string): Promise<string> {
		const { commande, tentative } = await enTransaction(pool, async (c) => {
			const commande = versCommande((await c.query('select * from commandes where id = $1 for update', [commandeId])).rows[0]);
			const enCours = await c.query(
				`select * from paiements_stripe where commande_id = $1 and statut in ('creation', 'open')
				 and expire_le > now() + interval '5 minutes' order by cree_le desc limit 1`,
				[commandeId]
			);
			if (enCours.rows[0]) return { commande, tentative: enCours.rows[0] };
			const nouvelle = await c.query(
				`insert into paiements_stripe (commande_id, montant_centimes, expire_le)
				 values ($1, $2, date_trunc('second', now() + interval '60 minutes')) returning *`,
				[commandeId, commande.totalCentimes]
			);
			return { commande, tentative: nouvelle.rows[0] };
		});
		if (tentative.url_paiement) return tentative.url_paiement as string;

		const session = await fournisseur.creerSession({
			paiementId: tentative.id,
			commandeId,
			email,
			lignes: lignesFacture(commande),
			expireLe: tentative.expire_le,
			urlRetour: `${origine}/compte/commandes/${commandeId}`
		});
		if (!ID_SESSION.test(session.id)) throw new Error('Stripe : identifiant de session inattendu');
		await pool.query(
			`update paiements_stripe set session_id = $2, url_paiement = $3, maj_le = now(),
			 statut = case when statut = 'creation' then 'open' else statut end
			 where id = $1 and (session_id is null or session_id = $2)`,
			[tentative.id, session.id, session.url]
		);
		return session.url;
	}

	/** Lecture filtrée par propriétaire (anti-IDOR) : null si la commande n'existe pas ou appartient à un autre client. */
	async function commandePour(utilisateurId: string, commandeId: string): Promise<Commande | null> {
		if (!UUID.test(commandeId)) return null;
		const { rows } = await pool.query('select * from commandes where id = $1 and utilisateur_id = $2', [commandeId, utilisateurId]);
		return rows[0] ? versCommande(rows[0]) : null;
	}

	const payable = (statut: EtatCommande) => statut === 'en_attente_paiement' || statut === 'echouee';

	async function paiementEnCours(commandeId: string) {
		const { rows } = await pool.query("select 1 from paiements_stripe where commande_id = $1 and statut = 'processing'", [commandeId]);
		return rows.length > 0;
	}

	return {
		commandePour,

		/**
		 * Crée une commande à partir d'identifiants seulement ; le montant est recalculé ici.
		 * `cleClient` vient du formulaire : un double envoi renvoie la même commande et la même page de paiement.
		 */
		async commander(
			client: Client,
			selection: unknown,
			cleClient?: string
		): Promise<{ ok: true; commandeId: string; urlPaiement: string | null } | { ok: false; erreur: ErreurDevis | 'sur_devis' }> {
			const devis = calculerDevisServeur(selection);
			if (!devis.ok) return devis;
			if (devis.surDevis || devis.totalCentimes === null) return { ok: false, erreur: 'sur_devis' };
			const cle = cleClient && UUID.test(cleClient) ? cleClient : null;
			const insertion = await pool.query(
				`insert into commandes (utilisateur_id, catalogue, lignes, commune, tournee_reguliere, trajet_centimes, total_centimes, cle_client)
				 values ($1, $2, $3, $4, $5, $6, $7, $8)
				 on conflict (utilisateur_id, cle_client) where cle_client is not null do nothing returning id`,
				[client.id, devis.catalogue, JSON.stringify(devis.lignes), devis.commune && JSON.stringify(devis.commune), devis.tourneeReguliere, devis.trajetCentimes, devis.totalCentimes, cle]
			);
			if (!insertion.rows[0]) {
				const existante = versCommande((await pool.query('select * from commandes where utilisateur_id = $1 and cle_client = $2', [client.id, cle])).rows[0]);
				const reprendre = payable(existante.statut) && !(await paiementEnCours(existante.id));
				return { ok: true, commandeId: existante.id, urlPaiement: reprendre ? await adressePaiement(existante.id, client.email) : null };
			}
			const commandeId = insertion.rows[0].id as string;
			journal.info('commande créée', { commandeId, totalCentimes: devis.totalCentimes });
			return { ok: true, commandeId, urlPaiement: await adressePaiement(commandeId, client.email) };
		},

		async relancerPaiement(client: Client, commandeId: string) {
			const commande = await commandePour(client.id, commandeId);
			if (!commande) return { ok: false, erreur: 'introuvable' } as const;
			if (!payable(commande.statut)) return { ok: false, erreur: 'deja_payee' } as const;
			if (await paiementEnCours(commandeId)) return { ok: false, erreur: 'en_cours' } as const;
			return { ok: true, urlPaiement: await adressePaiement(commandeId, client.email) } as const;
		},

		/**
		 * Webhook Stripe : signature vérifiée sur le corps brut, puis la session est RELUE chez Stripe sous verrou
		 * de la commande (le contenu de l'événement n'est jamais stocké). L'événement est marqué traité dans la
		 * même transaction ; en cas d'erreur, rien n'est enregistré et Stripe réessaie.
		 */
		async traiterWebhook(corps: string, signature: string | null): Promise<ResultatWebhook> {
			const e = fournisseur.verifier(corps, signature);
			if (!e) return 'signature_invalide';
			const surSession = EVENEMENTS_SESSION.has(e.type) && e.objet.type === 'checkout.session';
			if (!surSession && !EVENEMENTS_CHARGE.has(e.type)) return 'ignore';

			let tentative: Record<string, unknown> | undefined;
			if (surSession) {
				tentative = (await pool.query('select * from paiements_stripe where session_id = $1', [e.objet.id])).rows[0];
				// Session créée chez Stripe mais pas encore enregistrée ici (panne entre les deux) : on la rattache par sa métadonnée.
				if (!tentative && e.objet.paiementId && UUID.test(e.objet.paiementId))
					tentative = (await pool.query('select * from paiements_stripe where id = $1 and session_id is null', [e.objet.paiementId])).rows[0];
				if (!tentative) return 'ignore';
			} else {
				if (!e.objet.paymentIntentId) return 'ignore';
				tentative = (await pool.query('select * from paiements_stripe where payment_intent_id = $1', [e.objet.paymentIntentId])).rows[0];
				// Paiement pas encore confirmé ici (événements dans le désordre) : erreur pour que Stripe renvoie plus tard.
				if (!tentative) return 'pas_pret';
			}
			const sessionId = (tentative.session_id as string | null) ?? e.objet.id;
			const commandeId = tentative.commande_id as string;

			return enTransaction(pool, async (c) => {
				// Verrou sur la commande : les événements simultanés d'une même commande sont appliqués l'un après l'autre.
				const commande = await c.query('select total_centimes from commandes where id = $1 for update', [commandeId]);
				const nouveau = await c.query('insert into evenements_stripe (id, type) values ($1, $2) on conflict do nothing returning id', [e.id, e.type]);
				if (!nouveau.rows[0]) return 'deja_traite' as const;

				const s = await fournisseur.lireSession(sessionId);
				if (!s || s.id !== sessionId || s.devise !== 'eur' || s.montantCentimes !== tentative.montant_centimes || s.commandeId !== commandeId || s.paiementId !== tentative.id) {
					journal.avertissement('événement Stripe incohérent ignoré', { evenement: e.id, commandeId });
					return 'incoherent' as const;
				}
				// Compare-and-set : un paiement confirmé ne redevient jamais « en attente » et un remboursement ne diminue pas.
				await c.query(
					`update paiements_stripe set session_id = coalesce(session_id, $2), payment_intent_id = coalesce(payment_intent_id, $3),
					 statut = case when statut = 'paid' then 'paid' else $4 end,
					 rembourse_centimes = greatest(rembourse_centimes, $5), litige = litige or $6, maj_le = now()
					 where id = $1`,
					[tentative.id, sessionId, s.paymentIntentId, statutPaiement(s), s.remboursCentimes, s.litige]
				);
				const tous = await c.query('select statut, montant_centimes, rembourse_centimes from paiements_stripe where commande_id = $1', [commandeId]);
				const etat = etatCommande(
					commande.rows[0].total_centimes,
					tous.rows.map((p) => ({ statut: p.statut, montantCentimes: p.montant_centimes, remboursCentimes: p.rembourse_centimes }))
				);
				await c.query('update commandes set statut = $2, maj_le = now() where id = $1', [commandeId, etat]);
				if (s.litige) journal.avertissement('litige ouvert sur un paiement', { commandeId, evenement: e.id });
				journal.info('paiement mis à jour', { evenement: e.type, commandeId, statutCommande: etat });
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
