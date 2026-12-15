import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { baseVierge } from '../tests/base-de-test.ts';
import { creerServicePaiements } from './paiements.ts';
import type { Fournisseur, PaiementFournisseur } from './mollie.ts';

let pool: pg.Pool;
let distant: Map<string, PaiementFournisseur>;
let service: ReturnType<typeof creerServicePaiements>;
let compteur = 0;
let jean: string, marie: string;

const faux: Fournisseur = {
	async creer({ montantCentimes, metadonnees }) {
		const id = `tr_test${++compteur}`;
		distant.set(id, { id, statut: 'open', montantCentimes, remboursCentimes: 0, commandeId: metadonnees.commandeId });
		return { id, urlPaiement: `https://paiement.exemple/${id}` };
	},
	async lire(id) {
		return distant.get(id) ?? null;
	}
};
const changer = (id: string, modif: Partial<PaiementFournisseur>) => distant.set(id, { ...distant.get(id)!, ...modif });
const selection = { catalogue: 'particuliers', packs: ['wifi'], commune: { cp: '68100', nom: 'Mulhouse' } };

beforeEach(async () => {
	pool ??= await baseVierge();
	await pool.query('TRUNCATE utilisateurs, commandes, paiements, evenements_paiement CASCADE');
	const ajouter = async (email: string) => (await pool.query("insert into utilisateurs (email, mot_de_passe_hache, email_verifie_le) values ($1, '$argon2id$x', now()) returning id", [email])).rows[0].id;
	jean = await ajouter('jean@exemple.fr');
	marie = await ajouter('marie@exemple.fr');
	distant = new Map();
	service = creerServicePaiements({ pool, fournisseur: faux, origine: 'https://espace.itpro68.fr' });
});
afterAll(() => pool?.end());

async function commandeEtPaiement() {
	const r = await service.commander(jean, selection);
	if (!r.ok) throw new Error(r.erreur);
	const paiementId = (await pool.query('select id from paiements where commande_id = $1', [r.commandeId])).rows[0].id;
	return { ...r, paiementId };
}

describe('commander', () => {
	it('crée une commande au montant calculé par le serveur et un paiement Mollie du même montant', async () => {
		const r = await service.commander(jean, { ...selection, totalCentimes: 1, prix: 1 });
		expect(r).toMatchObject({ ok: true, urlPaiement: expect.stringMatching(/^https:\/\/paiement\.exemple\/tr_/) });
		const { rows } = await pool.query('select total_centimes, statut from commandes');
		expect(rows[0]).toEqual({ total_centimes: 7500, statut: 'en_attente_paiement' });
		expect([...distant.values()][0].montantCentimes).toBe(7500);
	});
	it('refuse une sélection invalide ou une prestation sur devis', async () => {
		expect(await service.commander(jean, { ...selection, packs: ['inconnu'] })).toEqual({ ok: false, erreur: 'pack_inconnu' });
		expect(await service.commander(jean, { ...selection, packs: ['diagnostic'] })).toEqual({ ok: false, erreur: 'sur_devis' });
		expect((await pool.query('select count(*)::int n from commandes')).rows[0].n).toBe(0);
	});
});

describe('webhook (authentifié en relisant le paiement chez Mollie)', () => {
	it('un paiement payé passe la commande en « payée »', async () => {
		const { commandeId, paiementId } = await commandeEtPaiement();
		changer(paiementId, { statut: 'paid' });
		await service.traiterWebhook(paiementId);
		expect((await service.commandePour(jean, commandeId))?.statut).toBe('payee');
	});
	it('rejouer le même webhook ne produit qu’un seul événement (idempotence)', async () => {
		const { paiementId } = await commandeEtPaiement();
		changer(paiementId, { statut: 'paid' });
		await Promise.all([service.traiterWebhook(paiementId), service.traiterWebhook(paiementId), service.traiterWebhook(paiementId)]);
		expect((await pool.query('select count(*)::int n from evenements_paiement')).rows[0].n).toBe(1);
	});
	it('un identifiant inconnu ou inventé est ignoré sans erreur', async () => {
		await expect(service.traiterWebhook('tr_inconnu')).resolves.toBe('ignore');
		await expect(service.traiterWebhook("x'; drop table commandes; --")).resolves.toBe('ignore');
	});
	it('un paiement Mollie qui ne correspond pas à la commande (montant ou métadonnée) est ignoré', async () => {
		const { commandeId, paiementId } = await commandeEtPaiement();
		changer(paiementId, { statut: 'paid', montantCentimes: 100 });
		expect(await service.traiterWebhook(paiementId)).toBe('ignore');
		changer(paiementId, { montantCentimes: 7500, commandeId: '00000000-0000-0000-0000-000000000000' });
		expect(await service.traiterWebhook(paiementId)).toBe('ignore');
		expect((await service.commandePour(jean, commandeId))?.statut).toBe('en_attente_paiement');
	});
	it('remboursement partiel puis total', async () => {
		const { commandeId, paiementId } = await commandeEtPaiement();
		changer(paiementId, { statut: 'paid' });
		await service.traiterWebhook(paiementId);
		changer(paiementId, { remboursCentimes: 2000 });
		await service.traiterWebhook(paiementId);
		expect((await service.commandePour(jean, commandeId))?.statut).toBe('partiellement_remboursee');
		changer(paiementId, { remboursCentimes: 7500 });
		await service.traiterWebhook(paiementId);
		expect((await service.commandePour(jean, commandeId))?.statut).toBe('remboursee');
	});
	it('échec puis nouvelle tentative payée', async () => {
		const { commandeId, paiementId } = await commandeEtPaiement();
		changer(paiementId, { statut: 'failed' });
		await service.traiterWebhook(paiementId);
		expect((await service.commandePour(jean, commandeId))?.statut).toBe('echouee');
		const relance = await service.relancerPaiement(jean, commandeId);
		if (!relance.ok) throw new Error();
		const second = [...distant.keys()].at(-1)!;
		changer(second, { statut: 'paid' });
		await service.traiterWebhook(second);
		expect((await service.commandePour(jean, commandeId))?.statut).toBe('payee');
	});
});

describe('anti-IDOR : une commande n’est visible et modifiable que par son propriétaire', () => {
	it('lecture', async () => {
		const { commandeId } = await commandeEtPaiement();
		expect(await service.commandePour(jean, commandeId)).not.toBeNull();
		expect(await service.commandePour(marie, commandeId)).toBeNull();
		expect(await service.commandePour(jean, 'pas-un-uuid')).toBeNull();
	});
	it('liste', async () => {
		await commandeEtPaiement();
		expect(await service.commandesDe(jean)).toHaveLength(1);
		expect(await service.commandesDe(marie)).toHaveLength(0);
	});
	it('relance de paiement', async () => {
		const { commandeId, paiementId } = await commandeEtPaiement();
		changer(paiementId, { statut: 'failed' });
		await service.traiterWebhook(paiementId);
		expect(await service.relancerPaiement(marie, commandeId)).toEqual({ ok: false, erreur: 'introuvable' });
	});
	it('une commande déjà payée ne peut pas être payée deux fois', async () => {
		const { commandeId, paiementId } = await commandeEtPaiement();
		changer(paiementId, { statut: 'paid' });
		await service.traiterWebhook(paiementId);
		expect(await service.relancerPaiement(jean, commandeId)).toEqual({ ok: false, erreur: 'deja_payee' });
	});
});
