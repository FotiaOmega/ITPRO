/** Messages affichés aux visiteurs, en clair, pour chaque code d'erreur. */
export const MESSAGES: Record<string, string> = {
	email_invalide: 'Cette adresse e-mail ne semble pas valide. Vérifiez-la.',
	mot_de_passe_trop_court: 'Choisissez un mot de passe d’au moins 10 caractères. Une courte phrase facile à retenir convient très bien.',
	mot_de_passe_trop_long: 'Ce mot de passe est trop long (128 caractères au maximum).',
	mot_de_passe_faible: 'Le mot de passe ne doit pas être votre adresse e-mail.',
	mots_de_passe_differents: 'Les deux mots de passe ne sont pas identiques.',
	identifiants_invalides: 'Adresse e-mail ou mot de passe incorrect.',
	email_non_verifie: 'Votre adresse n’est pas encore confirmée. Nous venons de vous renvoyer le lien par e-mail.',
	trop_de_tentatives: 'Trop d’essais. Patientez 15 minutes ou utilisez « Mot de passe oublié ».',
	lien_invalide: 'Ce lien n’est plus valable (déjà utilisé ou expiré). Faites une nouvelle demande.'
};
