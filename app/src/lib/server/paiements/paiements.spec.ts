import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import Stripe from 'stripe';
import type pg from 'pg';
import { baseVierge } from '../tests/base-de-test.ts';
import { creerServicePaiements } from './paiements.ts';
import { creerStripe, type DemandeSession, type Fournisseur, type SessionDistante } from './stripe.ts';

const SECRET = 'whsec_test_unitaire';
const sdk = new Stripe('sk_test_unitaire');
// Vérification de signature réelle (SDK Stripe) ; seuls les appels réseau sont simulés.
const { verifier } = creerStripe('sk_test_unitaire', SECRET);

let pool: pg.Pool;
let sessions: Map<string, SessionDistante>;
let demandes: Map<string, DemandeSession>;
let pannesCreation: number;
let service: ReturnType<typeof creerServicePaiements>;
let n = 0;
let jean: { id: string; email: string }, marie: { id: string; email: string };

const faux: Fournisseur = {
	async creerSession(d) {
		if (pannesCreation-- > 0) throw new Error('délai dépassé');
		// Idempotence Stripe : même clé (tentative) → même session, à condition que les paramètres soient identiques.
		const deja = [...sessions.values()].find((s) => s.paiementId === d.paiementId);
		if (deja) {
			expect(d).toEqual(demandes.get(deja.id));
			return { id: deja.id, url: `https://checkout.stripe.test/${deja.id}` };
		}
		const id = `cs_test_${++n}`;
		const total = d.lignes.reduce((t, l) => t + l.prixCentimes, 0);
		sessions.set(id, { id, statut: 'open', paye: false, montantCentimes: total, devise: 'eur', commandeId: d.commandeId, paiementId: d.paiementId, paymentIntentId: null, etatPaymentIntent: null, remboursCentimes: 0, litige: false });
		demandes.set(id, d);
		return { id, url: `https://checkout.stripe.test/${id}` };
	},
	async lireSession(id) {
		return sessions.get(id) ?? null;
	},
	verifier
};

const changer = (id: string, modif: Partial<SessionDistante>) => sessions.set(id, { ...sessions.get(id)!, ...modif });
const payer = (id: string) => changer(id, { statut: 'complete', paye: true, paymentIntentId: `pi_${id}`, etatPaymentIntent: 'succeeded' });

/** Événement signé comme par Stripe. */
function evenement(type: string, objet: Record<string, unknown>, id = `evt_${++n}`) {
	const corps = JSON.stringify({ id, object: 'event', type, data: { object: objet } });
	return { corps, signature: sdk.webhooks.generateTestHeaderString({ payload: corps, secret: SECRET }) };
}
const surSession = (type: string, s: SessionDistante, id?: string) => evenement(type, { object: 'checkout.session', id: s.id, payment_intent: s.paymentIntentId, metadata: { paiementId: s.paiementId } }, id);
const surCharge = (type: string, s: SessionDistante) => evenement(type, { object: 'charge', id: `ch_${s.id}`, payment_intent: s.paymentIntentId });
const envoyer = ({ corps, signature }: { corps: string; signature: string }) => service.traiterWebhook(corps, signature);

const selection = { catalogue: 'particuliers', packs: ['wifi'], commune: { cp: '68100', nom: 'Mulhouse' } };
const statut = async (commandeId: string) => (await service.commandePour(jean.id, commandeId))?.statut;

beforeEach(async () => {
	pool ??= await baseVierge();
	await pool.query('TRUNCATE utilisateurs, commandes, paiements_stripe, evenements_stripe CASCADE');
	const ajouter = async (email: string) => ({ email, id: (await pool.query("insert into utilisateurs (email, mot_de_passe_hache, email_verifie_le) values ($1, '$argon2id$x', now()) returning id", [email])).rows[0].id });
	jean = await ajouter('jean@exemple.fr');
	marie = await ajouter('marie@exemple.fr');
	sessions = new Map();
	demandes = new Map();
	pannesCreation = 0;
	service = creerServicePaiements({ pool, fournisseur: faux, origine: 'https://espace.itpro68.com' });
});
afterAll(() => pool?.end());

async function commandeEtSession() {
	const r = await service.commander(jean, selection);
	if (!r.ok) throw new Error(r.erreur);
	return { ...r, session: [...sessions.values()].at(-1)! };
}

describe('commander', () => {
	it('crée la commande au montant calculé par le serveur ; Stripe reçoit des lignes dont la somme est ce montant', async () => {
		const r = await service.commander(jean, { ...selection, totalCentimes: 1, prix: 1 });
		expect(r).toMatchObject({ ok: true, urlPaiement: expect.stringMatching(/^https:\/\/checkout\.stripe\.test\/cs_test_/) });
		expect((await pool.query('select total_centimes, statut from commandes')).rows[0]).toEqual({ total_centimes: 7500, statut: 'en_attente_paiement' });
		const d = [...demandes.values()][0];
		expect(d.lignes.reduce((t, l) => t + l.prixCentimes, 0)).toBe(7500);
		expect(d.lignes.at(-1)?.nom).toMatch(/^Déplacement — Mulhouse/);
		expect(d.email).toBe('jean@exemple.fr');
	});
	it('enregistre la tentative AVANT d’appeler Stripe (son identifiant est la clé d’idempotence)', async () => {
		pannesCreation = 1;
		await expect(service.commander(jean, selection)).rejects.toThrow();
		const { rows } = await pool.query('select statut, session_id from paiements_stripe');
		expect(rows).toEqual([{ statut: 'creation', session_id: null }]);
	});
	it('après une panne, le nouvel essai reprend la même tentative avec des paramètres identiques', async () => {
		pannesCreation = 1;
		const cle = crypto.randomUUID();
		await expect(service.commander(jean, selection, cle)).rejects.toThrow();
		const r = await service.commander(jean, selection, cle);
		expect(r.ok && r.urlPaiement).toMatch(/cs_test_/);
		expect((await pool.query('select count(*)::int n from paiements_stripe')).rows[0].n).toBe(1);
		expect((await pool.query('select count(*)::int n from commandes')).rows[0].n).toBe(1);
	});
	it('un double envoi du formulaire (même clé) renvoie la même commande et la même page de paiement', async () => {
		const cle = crypto.randomUUID();
		const [a, b] = await Promise.all([service.commander(jean, selection, cle), service.commander(jean, selection, cle)]);
		expect(a).toEqual(b);
		expect(sessions.size).toBe(1);
	});
	it('rejouer une commande déjà payée ne recrée pas de paiement', async () => {
		const cle = crypto.randomUUID();
		const r = await service.commander(jean, selection, cle);
		const s = [...sessions.values()][0];
		payer(s.id);
		await envoyer(surSession('checkout.session.completed', sessions.get(s.id)!));
		const rejeu = await service.commander(jean, selection, cle);
		expect(rejeu).toEqual({ ok: true, commandeId: r.ok && r.commandeId, urlPaiement: null });
		expect(sessions.size).toBe(1);
	});
	it('refuse une sélection invalide ou une prestation sur devis', async () => {
		expect(await service.commander(jean, { ...selection, packs: ['inconnu'] })).toEqual({ ok: false, erreur: 'pack_inconnu' });
		expect(await service.commander(jean, { ...selection, packs: ['diagnostic'] })).toEqual({ ok: false, erreur: 'sur_devis' });
		expect((await pool.query('select count(*)::int n from commandes')).rows[0].n).toBe(0);
	});
});

describe('webhook Stripe', () => {
	it('refuse une signature absente, fausse ou un corps modifié', async () => {
		const { commandeId, session } = await commandeEtSession();
		payer(session.id);
		const vrai = surSession('checkout.session.completed', sessions.get(session.id)!);
		expect(await service.traiterWebhook(vrai.corps, null)).toBe('signature_invalide');
		expect(await service.traiterWebhook(vrai.corps, 't=1,v1=00')).toBe('signature_invalide');
		expect(await service.traiterWebhook(vrai.corps.replace('completed', 'expired'), vrai.signature)).toBe('signature_invalide');
		expect(await statut(commandeId)).toBe('en_attente_paiement');
	});
	it('un paiement confirmé passe la commande en « payée », d’après la session relue chez Stripe', async () => {
		const { commandeId, session } = await commandeEtSession();
		payer(session.id);
		// L'objet de l'événement ne sert qu'à trouver la session : son contenu n'est pas cru.
		expect(await envoyer(evenement('checkout.session.completed', { object: 'checkout.session', id: session.id, payment_status: 'unpaid' }))).toBe('traite');
		expect(await statut(commandeId)).toBe('payee');
	});
	it('le même événement reçu 3 fois en même temps n’est appliqué qu’une fois', async () => {
		const { session } = await commandeEtSession();
		payer(session.id);
		const e = surSession('checkout.session.completed', sessions.get(session.id)!);
		const r = await Promise.all([envoyer(e), envoyer(e), envoyer(e)]);
		expect(r.sort()).toEqual(['deja_traite', 'deja_traite', 'traite']);
		expect((await pool.query('select count(*)::int n from evenements_stripe')).rows[0].n).toBe(1);
	});
	it('un événement ancien arrivé après un plus récent ne fait pas reculer l’état', async () => {
		const { commandeId, session } = await commandeEtSession();
		payer(session.id);
		const ancien = surSession('checkout.session.completed', sessions.get(session.id)!);
		await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!));
		changer(session.id, { remboursCentimes: 7500 });
		await envoyer(surCharge('charge.refunded', sessions.get(session.id)!));
		expect(await statut(commandeId)).toBe('remboursee');
		await envoyer(ancien);
		expect(await statut(commandeId)).toBe('remboursee');
	});
	it('un remboursement signalé avant la confirmation du paiement est renvoyé plus tard par Stripe', async () => {
		const { commandeId, session } = await commandeEtSession();
		payer(session.id);
		changer(session.id, { remboursCentimes: 2000 });
		const remboursement = surCharge('charge.refunded', sessions.get(session.id)!);
		expect(await envoyer(remboursement)).toBe('pas_pret');
		await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!));
		expect(await envoyer(remboursement)).toBe('traite');
		expect(await statut(commandeId)).toBe('partiellement_remboursee');
	});
	it('une session créée chez Stripe mais non enregistrée ici (panne) est rattachée par sa métadonnée', async () => {
		const { commandeId, session } = await commandeEtSession();
		await pool.query('update paiements_stripe set session_id = null, url_paiement = null');
		payer(session.id);
		expect(await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!))).toBe('traite');
		expect(await statut(commandeId)).toBe('payee');
		expect((await pool.query('select session_id from paiements_stripe')).rows[0].session_id).toBe(session.id);
	});
	it('une session qui ne correspond pas à la commande (montant, devise ou référence) est ignorée', async () => {
		const { commandeId, session } = await commandeEtSession();
		payer(session.id);
		changer(session.id, { montantCentimes: 100 });
		expect(await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!))).toBe('incoherent');
		changer(session.id, { montantCentimes: 7500, devise: 'usd' });
		expect(await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!))).toBe('incoherent');
		changer(session.id, { devise: 'eur', commandeId: '00000000-0000-0000-0000-000000000000' });
		expect(await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!))).toBe('incoherent');
		expect(await statut(commandeId)).toBe('en_attente_paiement');
	});
	it('ignore les types non gérés et les sessions inconnues', async () => {
		expect(await envoyer(evenement('customer.created', { object: 'customer', id: 'cus_1' }))).toBe('ignore');
		expect(await envoyer(evenement('checkout.session.completed', { object: 'checkout.session', id: 'cs_inconnue', metadata: {} }))).toBe('ignore');
		expect(await envoyer(evenement('checkout.session.completed', { object: 'checkout.session', id: 'cs_inconnue', metadata: { paiementId: crypto.randomUUID() } }))).toBe('ignore');
	});
	it('une erreur en relisant la session n’enregistre pas l’événement (Stripe réessaiera)', async () => {
		const { session } = await commandeEtSession();
		const e = surSession('checkout.session.completed', sessions.get(session.id)!);
		const lire = faux.lireSession;
		faux.lireSession = async () => { throw new Error('réseau'); };
		await expect(envoyer(e)).rejects.toThrow();
		faux.lireSession = lire;
		expect((await pool.query('select count(*)::int n from evenements_stripe')).rows[0].n).toBe(0);
	});
	it('paiement différé refusé, puis nouvelle tentative payée', async () => {
		const { commandeId, session } = await commandeEtSession();
		changer(session.id, { statut: 'complete', paymentIntentId: `pi_${session.id}`, etatPaymentIntent: 'requires_payment_method' });
		await envoyer(surSession('checkout.session.async_payment_failed', sessions.get(session.id)!));
		expect(await statut(commandeId)).toBe('echouee');
		const relance = await service.relancerPaiement(jean, commandeId);
		expect(relance.ok).toBe(true);
		const seconde = [...sessions.values()].at(-1)!;
		expect(seconde.id).not.toBe(session.id);
		payer(seconde.id);
		await envoyer(surSession('checkout.session.completed', sessions.get(seconde.id)!));
		expect(await statut(commandeId)).toBe('payee');
	});
	it('paiement différé en cours : pas de nouvelle tentative possible', async () => {
		const { commandeId, session } = await commandeEtSession();
		changer(session.id, { statut: 'complete', paymentIntentId: `pi_${session.id}`, etatPaymentIntent: 'processing' });
		await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!));
		expect(await statut(commandeId)).toBe('en_attente_paiement');
		expect(await service.relancerPaiement(jean, commandeId)).toEqual({ ok: false, erreur: 'en_cours' });
	});
	it('une session encore ouverte est réutilisée au lieu d’en créer une autre', async () => {
		const { commandeId } = await commandeEtSession();
		const relance = await service.relancerPaiement(jean, commandeId);
		expect(relance.ok).toBe(true);
		expect(sessions.size).toBe(1);
	});
	it('un litige est enregistré sur le paiement', async () => {
		const { session } = await commandeEtSession();
		payer(session.id);
		await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!));
		changer(session.id, { litige: true });
		expect(await envoyer(surCharge('charge.dispute.created', sessions.get(session.id)!))).toBe('traite');
		expect((await pool.query('select litige from paiements_stripe')).rows[0].litige).toBe(true);
	});
});

describe('anti-IDOR : une commande n’est visible et modifiable que par son propriétaire', () => {
	it('lecture', async () => {
		const { commandeId } = await commandeEtSession();
		expect(await service.commandePour(jean.id, commandeId)).not.toBeNull();
		expect(await service.commandePour(marie.id, commandeId)).toBeNull();
		expect(await service.commandePour(jean.id, 'pas-un-uuid')).toBeNull();
	});
	it('liste', async () => {
		await commandeEtSession();
		expect(await service.commandesDe(jean.id)).toHaveLength(1);
		expect(await service.commandesDe(marie.id)).toHaveLength(0);
	});
	it('relance de paiement', async () => {
		const { commandeId } = await commandeEtSession();
		expect(await service.relancerPaiement(marie, commandeId)).toEqual({ ok: false, erreur: 'introuvable' });
	});
	it('la clé d’un autre client ne donne pas accès à sa commande', async () => {
		const cle = crypto.randomUUID();
		const a = await service.commander(jean, selection, cle);
		const b = await service.commander(marie, selection, cle);
		expect(a.ok && b.ok && a.commandeId !== b.commandeId).toBe(true);
	});
	it('une commande déjà payée ne peut pas être payée deux fois', async () => {
		const { commandeId, session } = await commandeEtSession();
		payer(session.id);
		await envoyer(surSession('checkout.session.completed', sessions.get(session.id)!));
		expect(await service.relancerPaiement(jean, commandeId)).toEqual({ ok: false, erreur: 'deja_payee' });
	});
});
