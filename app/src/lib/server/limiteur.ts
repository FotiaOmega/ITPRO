/**
 * Limiteur de débit en mémoire (fenêtre glissante). Suffisant pour une instance unique ;
 * à remplacer par un stockage partagé si l'application tourne sur plusieurs instances.
 */
export function creerLimiteur({ limite, fenetreMs }: { limite: number; fenetreMs: number }, maintenant = () => Date.now()) {
	const appels = new Map<string, number[]>();
	let dernierNettoyage = 0;

	function nettoyer(t: number) {
		if (t - dernierNettoyage < fenetreMs) return;
		dernierNettoyage = t;
		for (const [cle, liste] of appels) if (liste[liste.length - 1] <= t - fenetreMs) appels.delete(cle);
	}

	return {
		autoriser(cle: string): { autorise: true } | { autorise: false; attenteSecondes: number } {
			const t = maintenant();
			nettoyer(t);
			const liste = (appels.get(cle) ?? []).filter((x) => x > t - fenetreMs);
			if (liste.length >= limite) {
				appels.set(cle, liste);
				return { autorise: false, attenteSecondes: Math.ceil((liste[0] + fenetreMs - t) / 1000) };
			}
			liste.push(t);
			appels.set(cle, liste);
			return { autorise: true };
		},
		taille: () => appels.size
	};
}
