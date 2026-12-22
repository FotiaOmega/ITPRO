import { describe, expect, it } from 'vitest';
import type Stripe from 'stripe';
import catalogue from '../../../../../partage/catalogue.json' with { type: 'json' };
import { MENTION_TVA, parametresSession, versSessionDistante } from './stripe.ts';

const demande = {
	paiementId: '11111111-1111-4111-8111-111111111111',
	commandeId: '22222222-2222-4222-8222-222222222222',
	email: 'jean@exemple.fr',
	lignes: [{ nom: 'Wi-Fi', prixCentimes: 5500 }, { nom: 'Déplacement — Mulhouse (68100)', prixCentimes: 2000 }],
	expireLe: new Date('2026-12-15T12:00:00Z'),
	urlRetour: 'https://espace.itpro68.com/compte/commandes/22222222-2222-4222-8222-222222222222'
};

describe('parametresSession', () => {
	const p = parametresSession(demande) as unknown as Record<string, unknown>;
	it('paiement unique en euros, montants en centimes, page hébergée', () => {
		expect(p).toMatchObject({ mode: 'payment', client_reference_id: demande.commandeId, customer_email: demande.email, expires_at: 1797336000, locale: 'fr' });
		expect(p.line_items).toEqual([
			{ quantity: 1, price_data: { currency: 'eur', unit_amount: 5500, product_data: { name: 'Wi-Fi' } } },
			{ quantity: 1, price_data: { currency: 'eur', unit_amount: 2000, product_data: { name: 'Déplacement — Mulhouse (68100)' } } }
		]);
	});
	it('ne fixe jamais les moyens de paiement (réglés dans le tableau de bord Stripe)', () => {
		expect(JSON.stringify(p)).not.toContain('payment_method_types');
	});
	it('émet une facture avec la mention de franchise de TVA et collecte l’adresse de facturation', () => {
		expect(MENTION_TVA).toBe(catalogue.config.mentionTva);
		expect(p.invoice_creation).toEqual({ enabled: true, invoice_data: { footer: MENTION_TVA, metadata: { commandeId: demande.commandeId, paiementId: demande.paiementId } } });
		expect(p.billing_address_collection).toBe('required');
	});
	it('des paramètres identiques pour une même demande (exigence de l’idempotence Stripe)', () => {
		expect(parametresSession({ ...demande })).toEqual(parametresSession(demande));
	});
});

describe('versSessionDistante', () => {
	it('lit le remboursement et le litige sur la dernière charge du PaymentIntent', () => {
		const s = versSessionDistante({
			id: 'cs_test_1', status: 'complete', payment_status: 'paid', amount_total: 7500, currency: 'eur', client_reference_id: demande.commandeId,
			metadata: { paiementId: demande.paiementId },
			payment_intent: { id: 'pi_1', status: 'succeeded', latest_charge: { id: 'ch_1', amount_refunded: 2000, disputed: true } }
		} as unknown as Stripe.Checkout.Session);
		expect(s).toEqual({ id: 'cs_test_1', statut: 'complete', paye: true, montantCentimes: 7500, devise: 'eur', commandeId: demande.commandeId, paiementId: demande.paiementId, paymentIntentId: 'pi_1', etatPaymentIntent: 'succeeded', remboursCentimes: 2000, litige: true });
	});
	it('session ouverte sans PaymentIntent', () => {
		const s = versSessionDistante({ id: 'cs_test_2', status: 'open', payment_status: 'unpaid', amount_total: 7500, currency: 'eur', client_reference_id: null, metadata: null, payment_intent: null } as unknown as Stripe.Checkout.Session);
		expect(s).toMatchObject({ paye: false, paymentIntentId: null, remboursCentimes: 0, litige: false, commandeId: null, paiementId: null });
	});
});
