import { describe, expect, it } from 'vitest';
import { etatCommande } from './etats.ts';

const p = (statut: string, montant = 6500, rembourse = 0) => ({ statut, montantCentimes: montant, remboursCentimes: rembourse });

describe('etatCommande (déduit des tentatives de paiement, total 65 €)', () => {
	it.each([
		[[], 'en_attente_paiement'],
		[[p('open')], 'en_attente_paiement'],
		[[p('pending')], 'en_attente_paiement'],
		[[p('failed')], 'echouee'],
		[[p('canceled'), p('expired')], 'echouee'],
		[[p('failed'), p('open')], 'en_attente_paiement'],
		[[p('paid')], 'payee'],
		[[p('failed'), p('paid')], 'payee'],
		[[p('paid', 6500, 2000)], 'partiellement_remboursee'],
		[[p('paid', 6500, 6500)], 'remboursee']
	])('%j → %s', (paiements, attendu) => {
		expect(etatCommande(6500, paiements)).toBe(attendu);
	});

	it('un paiement d’un montant différent du total ne vaut pas paiement de la commande', () => {
		expect(etatCommande(6500, [p('paid', 100)])).toBe('en_attente_paiement');
	});
});
