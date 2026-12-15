import { describe, expect, it } from 'vitest';
import { calculerDevisServeur } from './devis.ts';

const devis = (entree: unknown) => calculerDevisServeur(entree);

describe('calculerDevisServeur — mêmes totaux que le simulateur du site', () => {
	it.each([
		['particuliers', ['wifi'], { cp: '68870', nom: 'Bartenheim' }, 'reguliere', 6500],
		['particuliers', ['wifi'], { cp: '68100', nom: 'Mulhouse' }, 'reguliere', 7500],
		['particuliers', ['wifi'], { cp: '90000', nom: 'Belfort' }, 'reguliere', 8000],
		['particuliers', ['wifi'], { cp: '90000', nom: 'Belfort' }, 'individuelle', 10000],
		['particuliers', ['wifi'], { cp: '67000', nom: 'Strasbourg' }, 'individuelle', 11000],
		['particuliers', ['senior', 'wifi', 'sauvegarde'], { cp: '68300', nom: 'Saint-Louis' }, 'reguliere', 18500],
		['pro', ['demi_journee'], { cp: '68100', nom: 'Mulhouse' }, 'reguliere', 30500]
	])('%s %j %j %s → %i centimes', (catalogue, packs, commune, tournee, total) => {
		expect(devis({ catalogue, packs, commune, tournee })).toMatchObject({ ok: true, totalCentimes: total });
	});

	it('pack à distance : pas de commune nécessaire', () => {
		expect(devis({ catalogue: 'particuliers', packs: ['distance'] })).toMatchObject({ ok: true, totalCentimes: 3500, trajetCentimes: 0 });
	});

	it('détaille les lignes avec les prix du catalogue serveur', () => {
		const r = devis({ catalogue: 'particuliers', packs: ['wifi'], commune: { cp: '68100', nom: 'Mulhouse' } });
		expect(r).toMatchObject({ lignes: [{ id: 'wifi', prixCentimes: 6500 }], trajetCentimes: 1000 });
	});
});

describe('calculerDevisServeur — jamais de confiance dans le client', () => {
	it('ignore tout prix, total ou remise envoyé par le client', () => {
		const r = devis({ catalogue: 'particuliers', packs: ['wifi'], commune: { cp: '68870', nom: 'Bartenheim' }, total: 1, prix: { wifi: 1 }, totalCentimes: 1, remise: 100 });
		expect(r).toMatchObject({ ok: true, totalCentimes: 6500 });
	});
	it('refuse un pack inconnu ou appartenant à l’autre catalogue', () => {
		expect(devis({ catalogue: 'particuliers', packs: ['pack-invente'] })).toEqual({ ok: false, erreur: 'pack_inconnu' });
		expect(devis({ catalogue: 'particuliers', packs: ['demi_journee'] })).toEqual({ ok: false, erreur: 'pack_inconnu' });
	});
	it('refuse une sélection vide, trop longue ou mal formée', () => {
		expect(devis({ catalogue: 'particuliers', packs: [] })).toEqual({ ok: false, erreur: 'selection_invalide' });
		expect(devis({ catalogue: 'particuliers', packs: Array(21).fill('wifi') })).toEqual({ ok: false, erreur: 'selection_invalide' });
		expect(devis({ catalogue: 'particuliers', packs: 'wifi' })).toEqual({ ok: false, erreur: 'selection_invalide' });
		expect(devis({ catalogue: 'autre', packs: ['wifi'] })).toEqual({ ok: false, erreur: 'selection_invalide' });
		expect(devis(null)).toEqual({ ok: false, erreur: 'selection_invalide' });
	});
	it('refuse des packs incompatibles entre eux', () => {
		expect(devis({ catalogue: 'particuliers', packs: ['wifi', 'diagnostic'], commune: { cp: '68870', nom: 'Bartenheim' } })).toEqual({ ok: false, erreur: 'packs_incompatibles' });
	});
	it('exige une commune connue pour une intervention sur place', () => {
		expect(devis({ catalogue: 'particuliers', packs: ['wifi'] })).toEqual({ ok: false, erreur: 'commune_requise' });
		expect(devis({ catalogue: 'particuliers', packs: ['wifi'], commune: { cp: '75001', nom: 'Paris' } })).toEqual({ ok: false, erreur: 'commune_inconnue' });
	});
	it('une prestation sur devis ne peut pas être chiffrée en ligne', () => {
		expect(devis({ catalogue: 'particuliers', packs: ['diagnostic'], commune: { cp: '68870', nom: 'Bartenheim' } })).toMatchObject({ ok: true, surDevis: true, totalCentimes: null });
	});
});
