import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Champ from './Champ.svelte';

const champ = (type?: string) => render(Champ, { props: { nom: 'essai', libelle: 'Essai', type, autocomplete: 'off' } }).body.match(/<input[^>]*>/)![0];

// Sur iPhone, une majuscule ou une correction automatique rend l'adresse e-mail fausse (D-041).
describe('champ de formulaire', () => {
	it('coupe la majuscule et la correction automatiques pour une adresse e-mail', () => {
		expect(champ('email')).toContain('autocapitalize="none"');
		expect(champ('email')).toContain('autocorrect="off"');
	});
	it('ne change rien aux autres champs', () => {
		for (const type of [undefined, 'password']) expect(champ(type)).not.toMatch(/autocapitalize|autocorrect/);
	});
});
