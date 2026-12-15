import { describe, expect, it } from 'vitest';
import { creerJournal, masquer } from './journal';

describe('masquer (aucune donnée personnelle dans les journaux)', () => {
	it.each([
		['contact jean.dupont@example.fr merci', 'contact [email] merci'],
		['appel 06 51 51 41 60 ou +33 6 51 51 41 60', 'appel [téléphone] ou [téléphone]'],
		['tel 0651514160', 'tel [téléphone]'],
		['carte 4111 1111 1111 1111', 'carte [carte]'],
		['IBAN FR76 3000 6000 0112 3456 7890 189', 'IBAN [iban]']
	])('%s', (entree, attendu) => {
		expect(masquer(entree)).toBe(attendu);
	});

	it('masque les champs sensibles par leur nom, même imbriqués', () => {
		expect(
			masquer({ email: 'a@b.fr', nom: 'Dupont', adresse: '1 rue X', motDePasse: 'x', jeton: 'y', ok: 3, sous: { telephone: '0601020304' } })
		).toEqual({ email: '[masqué]', nom: '[masqué]', adresse: '[masqué]', motDePasse: '[masqué]', jeton: '[masqué]', ok: 3, sous: { telephone: '[masqué]' } });
	});

	it('laisse intacts les identifiants techniques et montants', () => {
		expect(masquer({ commandeId: 'c_123', montantCentimes: 6500, statut: 'payee' })).toEqual({ commandeId: 'c_123', montantCentimes: 6500, statut: 'payee' });
	});

	it('masque le message et la pile d’une erreur', () => {
		const e = masquer(new Error('échec pour a@b.fr')) as { message: string };
		expect(e.message).toBe('échec pour [email]');
	});
});

describe('creerJournal', () => {
	it('écrit une ligne JSON horodatée en UTC, masquée', () => {
		const lignes: string[] = [];
		const journal = creerJournal((l) => lignes.push(l), () => new Date('2026-03-29T01:30:00Z'));
		journal.info('connexion', { email: 'a@b.fr', utilisateurId: 'u1' });
		expect(JSON.parse(lignes[0])).toEqual({ niveau: 'info', message: 'connexion', horodatage: '2026-03-29T01:30:00.000Z', email: '[masqué]', utilisateurId: 'u1' });
	});
});
