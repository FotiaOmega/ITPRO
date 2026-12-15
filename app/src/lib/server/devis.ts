/**
 * Calcul des devis côté serveur : seule source de vérité pour tout montant payé ou facturé.
 * Le client n'envoie que des identifiants (packs, commune, type de déplacement) ; tout prix reçu est ignoré.
 * Mêmes données et même code que le simulateur du site (dossier partage/).
 */
import catalogue from '../../../../partage/catalogue.json' with { type: 'json' };
import communes from '../../../../partage/communes.json' with { type: 'json' };
import { calculerDevis, distanceKm, resoudreCommune, type LigneCommune, type Pack, type Trajets } from '../../../../partage/tarifs.js';

const trajets = catalogue.travel as unknown as Trajets;
const annuaire = communes as unknown as LigneCommune[];
const CATALOGUES: Record<string, Pack[]> = { particuliers: catalogue.particuliers as Pack[], pro: catalogue.pro as Pack[] };
const MAX_PACKS = 20;

export type ErreurDevis = 'selection_invalide' | 'pack_inconnu' | 'packs_incompatibles' | 'commune_requise' | 'commune_inconnue';
export type DevisServeur =
	| {
			ok: true;
			catalogue: 'particuliers' | 'pro';
			lignes: { id: string; nom: string; prixCentimes: number | null }[];
			commune: { nom: string; cp: string; dept: string; km: number } | null;
			tourneeReguliere: boolean;
			trajetCentimes: number;
			surDevis: boolean;
			totalCentimes: number | null;
	  }
	| { ok: false; erreur: ErreurDevis };

const euros = (montant: number) => Math.round(montant * 100);
const texte = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;

export function calculerDevisServeur(entree: unknown): DevisServeur {
	if (!entree || typeof entree !== 'object') return { ok: false, erreur: 'selection_invalide' };
	const { catalogue: nomCatalogue, packs, commune, tournee } = entree as Record<string, unknown>;
	if ((nomCatalogue !== 'particuliers' && nomCatalogue !== 'pro') || !Array.isArray(packs) || packs.length === 0 || packs.length > MAX_PACKS)
		return { ok: false, erreur: 'selection_invalide' };
	if (!packs.every((id) => texte(id, 40))) return { ok: false, erreur: 'selection_invalide' };

	const offre = CATALOGUES[nomCatalogue];
	const ids = [...new Set(packs as string[])];
	const choisis = ids.map((id) => offre.find((p) => p.id === id));
	if (choisis.some((p) => !p)) return { ok: false, erreur: 'pack_inconnu' };
	if (choisis.some((p) => (p!.conflictsWith ?? []).some((autre) => ids.includes(autre)))) return { ok: false, erreur: 'packs_incompatibles' };

	const surPlace = choisis.some((p) => !p!.remote);
	let lieu: { nom: string; cp: string; dept: string; km: number } | null = null;
	if (surPlace) {
		if (!commune || typeof commune !== 'object') return { ok: false, erreur: 'commune_requise' };
		const { cp, nom } = commune as Record<string, unknown>;
		if (!texte(cp, 5) || !texte(nom, 80)) return { ok: false, erreur: 'commune_requise' };
		const trouvee = resoudreCommune(trajets.communesRapides, annuaire, cp as string, nom as string);
		if (!trouvee) return { ok: false, erreur: 'commune_inconnue' };
		lieu = { nom: trouvee.nom, cp: trouvee.cp, dept: trouvee.dept, km: distanceKm(trajets, trouvee.lat, trouvee.lon) };
	}

	const tourneeReguliere = tournee !== 'individuelle';
	const d = calculerDevis(offre, trajets, ids, lieu, tourneeReguliere);
	return {
		ok: true,
		catalogue: nomCatalogue,
		lignes: d.packs.map((p) => ({ id: p.id, nom: p.name, prixCentimes: p.quote ? null : euros(p.price) })),
		commune: lieu,
		tourneeReguliere,
		trajetCentimes: euros(d.trajet),
		surDevis: d.surDevis,
		totalCentimes: d.total === null ? null : euros(d.total)
	};
}
