import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import catalogue from '../../../../partage/catalogue.json' with { type: 'json' };
import EspaceClient from './EspaceClient.svelte';

const { config } = catalogue;
// Rendu serveur : l'écran de départ, avec l'en-tête et le pied de page communs à tous les écrans du portail.
const pied = render(EspaceClient).body.split('<footer')[1].replace(/<!--[\s\S]*?-->/g, '');
const texte = pied.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

describe('pied de page de l’espace client (lot 3, D-040)', () => {
	it('nomme l’éditeur et l’hébergeur du catalogue', () => {
		for (const attendu of ['Guillaume Kienlen (EI)', config.siret, config.hebergeur]) expect(texte).toContain(attendu);
	});
	it('mène aux mentions légales, aux conditions et à la confidentialité', () => {
		expect(pied).toContain('href="https://itpro68.com/conditions#mentions-legales"');
		expect(pied).toContain('href="https://itpro68.com/conditions"');
		expect(pied).toContain('href="https://itpro68.com/confidentialite"');
	});
});
