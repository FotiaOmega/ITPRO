import { describe, expect, it } from 'vitest';
import { creerLimiteCourriels } from './limite-courriels.ts';

describe('plafond d’e-mails par adresse', () => {
	it('un envoi par minute et par usage, quelle que soit l’écriture de l’adresse', () => {
		let t = 0;
		const limite = creerLimiteCourriels(() => t);
		expect(limite.permettre('reinitialisation', 'jean@exemple.fr')).toBe(true);
		expect(limite.permettre('reinitialisation', '  JEAN@Exemple.fr ')).toBe(false);
		// Un autre usage ou une autre adresse ont leur propre compteur.
		expect(limite.permettre('inscription', 'jean@exemple.fr')).toBe(true);
		expect(limite.permettre('reinitialisation', 'marie@exemple.fr')).toBe(true);
		t += 60_001;
		expect(limite.permettre('reinitialisation', 'jean@exemple.fr')).toBe(true);
	});
	it('cinq envois par heure au plus, puis reprise une heure après le premier', () => {
		let t = 0;
		const limite = creerLimiteCourriels(() => t);
		const essais: boolean[] = [];
		for (let i = 0; i < 7; i++) {
			essais.push(limite.permettre('reinitialisation', 'jean@exemple.fr'));
			t += 61_000;
		}
		expect(essais).toEqual([true, true, true, true, true, false, false]);
		t = 3_600_001;
		expect(limite.permettre('reinitialisation', 'jean@exemple.fr')).toBe(true);
	});
});
