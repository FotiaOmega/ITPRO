import { describe, expect, it } from 'vitest';
import { creerLimiteur } from './limiteur';

describe('limiteur de débit (fenêtre glissante par clé)', () => {
	it('accepte jusqu’à la limite puis refuse, avec un délai d’attente', () => {
		let t = 0;
		const limiteur = creerLimiteur({ limite: 3, fenetreMs: 60_000 }, () => t);
		expect([1, 2, 3].map(() => limiteur.autoriser('ip-a').autorise)).toEqual([true, true, true]);
		const refus = limiteur.autoriser('ip-a');
		expect(refus).toEqual({ autorise: false, attenteSecondes: 60 });
	});
	it('compte chaque clé séparément', () => {
		const limiteur = creerLimiteur({ limite: 1, fenetreMs: 1000 }, () => 0);
		expect(limiteur.autoriser('a').autorise).toBe(true);
		expect(limiteur.autoriser('b').autorise).toBe(true);
		expect(limiteur.autoriser('a').autorise).toBe(false);
	});
	it('libère après la fenêtre', () => {
		let t = 0;
		const limiteur = creerLimiteur({ limite: 1, fenetreMs: 1000 }, () => t);
		limiteur.autoriser('a');
		t = 1001;
		expect(limiteur.autoriser('a').autorise).toBe(true);
	});
	it('ne garde pas en mémoire les clés expirées', () => {
		let t = 0;
		const limiteur = creerLimiteur({ limite: 1, fenetreMs: 1000 }, () => t);
		for (let i = 0; i < 100; i++) limiteur.autoriser('k' + i);
		t = 5000;
		limiteur.autoriser('z');
		expect(limiteur.taille()).toBe(1);
	});
});
