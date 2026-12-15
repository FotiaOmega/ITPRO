/**
 * Journal structuré (une ligne JSON par événement) qui retire toute donnée personnelle.
 * Règle du projet : aucune donnée personnelle dans les journaux. Ne journaliser que des identifiants techniques.
 */

const CHAMPS_SENSIBLES =
	/^(e-?mail|courriel|nom|prenom|prénom|telephone|téléphone|tel|phone|adresse|address|motdepasse|mot_de_passe|password|jeton|token|secret|cookie|authorization|iban|carte|message|commentaire|ip)$/i;

const MOTIFS: [RegExp, string][] = [
	[/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]'],
	[/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g, '[iban]'],
	[/\b(?:\d[ -]?){13,19}\b/g, '[carte]'],
	[/(?:\+33[ .-]?|\b0)[1-9](?:[ .-]?\d{2}){4}\b/g, '[téléphone]']
];

export function masquer(valeur: unknown, profondeur = 0): unknown {
	if (profondeur > 6) return '[profondeur]';
	if (typeof valeur === 'string') return MOTIFS.reduce((t, [motif, remplacement]) => t.replace(motif, remplacement), valeur);
	if (valeur instanceof Error) return { nom: valeur.name, message: masquer(valeur.message), pile: masquer(valeur.stack ?? '') };
	if (Array.isArray(valeur)) return valeur.map((v) => masquer(v, profondeur + 1));
	if (valeur && typeof valeur === 'object') {
		return Object.fromEntries(
			Object.entries(valeur).map(([cle, v]) => [cle, CHAMPS_SENSIBLES.test(cle.replace(/[-_]/g, '')) || CHAMPS_SENSIBLES.test(cle) ? '[masqué]' : masquer(v, profondeur + 1)])
		);
	}
	return valeur;
}

type Niveau = 'debug' | 'info' | 'avertissement' | 'erreur';
export type Journal = Record<Niveau, (message: string, contexte?: Record<string, unknown>) => void>;

export function creerJournal(ecrire: (ligne: string) => void = (l) => process.stdout.write(l + '\n'), maintenant = () => new Date()): Journal {
	const emettre = (niveau: Niveau) => (message: string, contexte: Record<string, unknown> = {}) =>
		ecrire(JSON.stringify({ niveau, message: masquer(message), horodatage: maintenant().toISOString(), ...(masquer(contexte) as object) }));
	return { debug: emettre('debug'), info: emettre('info'), avertissement: emettre('avertissement'), erreur: emettre('erreur') };
}

export const journal = creerJournal();
