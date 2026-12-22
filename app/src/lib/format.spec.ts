import { describe, expect, it } from 'vitest';
import { formatDate, formatEuros, formatJour } from './format.ts';

describe('format', () => {
	it('euros à la française', () => {
		expect(formatEuros(7500).replace(/\s/g, ' ')).toBe('75,00 €');
	});
	it('affiche l’heure de Paris, y compris au changement d’heure', () => {
		expect(formatDate('2026-03-29T00:30:00Z')).toContain('01:30');
		expect(formatDate('2026-03-29T01:30:00Z')).toContain('03:30');
		expect(formatDate('2026-10-25T00:30:00Z')).toContain('02:30');
		expect(formatDate('2026-10-25T01:30:00Z')).toContain('02:30');
	});
	it('écrit un jour en toutes lettres, sans décalage de fuseau', () => {
		expect(formatJour('2026-12-30')).toBe('30 décembre 2026');
		expect(formatJour('2024-02-29')).toBe('29 février 2024');
	});
	it('rend un texte vide pour un jour absent ou impossible, sans lever d’erreur', () => {
		for (const jour of [undefined, null, '', 'demain', '2026-02-30', '2026-13-01', '2026-12', '2026-12-30T10:00', 20261230]) expect(formatJour(jour)).toBe('');
	});
});
