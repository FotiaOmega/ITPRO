import { describe, expect, it } from 'vitest';
import { destinationSure } from './session-web.ts';

describe('destinationSure (pas de redirection ouverte)', () => {
	it.each([
		['/compte', '/compte'],
		['/compte/factures', '/compte/factures'],
		[null, '/compte'],
		['//site-malveillant.example', '/compte'],
		['https://site-malveillant.example', '/compte'],
		['/\\site-malveillant.example', '/compte'],
		['/compte?x=1', '/compte'],
		['javascript:alert(1)', '/compte']
	])('%s → %s', (entree, attendu) => {
		expect(destinationSure(entree)).toBe(attendu);
	});
});
