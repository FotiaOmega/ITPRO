import { describe, expect, it } from 'vitest';
import { formatDate, formatEuros } from './format.ts';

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
});
