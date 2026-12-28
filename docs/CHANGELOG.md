# Journal des modifications

## 2026-12-28

### Ajouté
- Page « Création de site internet » (D-044) : ce que comprend la création, l'hébergement et la gestion, une partie pour les communes et les questions fréquentes. Aucun prix : tout se fait sur devis. Liens depuis les menus de l'accueil et de la page Entreprises, un encart sur l'accueil et une ligne « Sur devis » sous les packs Entreprises.

## 2026-12-24

### Référencement (D-043)
- Accueil : le titre commence par « ITPRO68 » et cite Bartenheim. Le nom du site donné aux moteurs est « ITPRO68 », sans phrase ajoutée.
- Trois nouvelles pages pour des prestations déjà proposées : cours d'informatique à domicile, dépannage à distance, installation d'un ordinateur neuf. Elles sont liées depuis l'accueil et présentes dans le plan du site.

## 2026-12-23

### Référencement (D-042)
- Chaque page a une seule adresse, sans « .html ». Les liens du site, le plan du site, les adresses de référence et de partage et les données structurées donnent tous l'adresse servie directement : un clic dans le site ne passe plus par une redirection.
- Les anciennes adresses en « .html » restent valables : redirection permanente (301), paramètres compris.

## 2026-12-22

### Espace client (D-041)
- Connexion depuis un iPhone : le portail refusait la demande de code envoyée par Safari, à cause d'un en-tête trop strict (`Referrer-Policy: no-referrer`). Le code est maintenant envoyé.
- Une date ou une heure absente ou impossible n'empêche plus d'afficher le dossier. Sans date, la visite indique « Date à préciser » ; sans heure, elle indique le jour seul.
- Si Safari recharge l'onglet pendant la lecture du code dans Mail, la page reprend à la saisie du code. Ni l'adresse e-mail ni le code ne sont gardés dans le navigateur.
- À la fin des 30 minutes, un message explique que la session est terminée et comment retrouver son dossier. Une horloge d'appareil en avance ne ferme plus le dossier dès l'ouverture.
- iPhone : plus de majuscule ni de correction automatiques dans le champ e-mail ; installation sur l'écran d'accueil avec l'icône et le nom ITPRO68. Les consignes affichées ne supposent plus un navigateur visible.
- Toutes les réponses écrites par le portail portent `Cache-Control: private, no-store` et les en-têtes de sécurité du site. Le portail et les adresses techniques du Worker portent `X-Robots-Tag: noindex, nofollow` ; le `robots.txt` du portail laisse les moteurs lire cette consigne.

### Conformité (D-040)
- Nouvelle page « Conditions générales et mentions légales » (`conditions.html`) : mentions légales, devis, paiement, droit de rétractation de 14 jours et formulaire officiel, intervention avant ce délai, garanties légales, médiation, Club et professionnels. Lien dans le pied de page de toutes les pages.
- Mention de TVA unique partout : « TVA non applicable, art. 293 B du CGI » (pages, simulateur, PDF et impression du pré-devis, accusé de réception, application). Elle se règle à un seul endroit, `mentionTva` dans `partage/catalogue.json`.
- Mentions légales harmonisées sur toutes les pages et dans l'espace client : statut, adresse, SIREN, SIRET, code APE, hébergeur, directeur de la publication.
- Politique de confidentialité complétée : sous-traitants et transferts hors de l'Union européenne (Cloudflare, Brevo, OpenAI, Google), durées par catégorie, fonctionnement de Turnstile, exercice des droits.
- Page Garantie : zone de déplacement offerte précisée, garanties légales, droit de rétractation et médiation.
- Sous chaque formulaire et sous l'adresse e-mail de l'espace client : qui collecte, pourquoi, combien de temps et quels droits. Avant l'envoi : la demande n'engage pas, délai de 14 jours et demande expresse d'intervention anticipée.
- À compléter dans `partage/catalogue.json` : le médiateur de la consommation (nom, site, adresse) et la durée du journal d'envoi de Brevo.

### Sécurité
- Formulaires (D-030) : si le secret `TURNSTILE_SECRET` manque, le Worker répond 503 et journalise le nom du secret, au lieu d'accepter les demandes sans contrôle anti-robot.
- Simulateur (D-024) : le nom, l'entreprise, le téléphone, le parrain et le message du visiteur ne passent plus dans l'adresse du lien WhatsApp. Un bouton « Copier le récapitulatif » permet de les coller dans la conversation.

### Corrigé
- Formulaires du site et connexion à l'espace client (D-030) : si le script anti-robot de Cloudflare ne répond pas en 10 secondes, le message s'affiche et le bouton redevient utilisable ; un nouvel essai fonctionne sans recharger la page.
- File des demandes (D-024) : vingt demandes toujours refusées par Brevo n'empêchent plus les suivantes de partir ni de déclencher leur alerte ; un envoi sans réponse est abandonné au bout de 10 secondes, 30 à la reprise.
- Formulaires (D-024) : une demande gardée en file n'est plus annoncée comme transmise ; le visiteur lit qu'elle est enregistrée et que l'envoi reprend automatiquement.
- Formulaires : la durée des limites anti-abus court depuis la première demande et n'est plus prolongée par les suivantes ; si les compteurs sont illisibles à cause d'une panne de stockage, aucun accusé de réception ne part.
- `.gitignore` : fichiers de clés privées et `.dev.vars` ignorés.

## 2026-12-18

### Corrigé
- Menus mobiles des pages Garantie et Confidentialité : liens vers des ancres existantes ; le menu fonctionne aussi sans script (D-039).
- Vérification de publication : ancres, identifiants uniques et références ARIA contrôlés avant chaque mise en ligne.
- Prix membre du Club (D-038) : arrondi à l'euro le plus proche, la moitié vers le haut, en arithmétique entière (165 € → 116 € et non 115 €).
- Comparateur de prestations : il fonctionne pour toutes les paires, y compris les cours, le carnet de cours et le déménagement (descriptions ajoutées au catalogue).
- Rixheim : le déplacement est annoncé à 0 € partout, comme dans le simulateur (15 km).

### Modifié
- Club ITPRO68 (D-033) : déplacement offert jusqu'à 30 km autour de Bartenheim pour les membres, tarif normal au-delà et en tournée ; la phrase « même au-delà de 15 km » est supprimée. Le prix membre du simulateur ajoute désormais le déplacement éventuel. Accueil (section Club, simulateur, zones, FAQ) aligné.

### Ajouté
- Page Garantie (`garantie.html`, D-034) : ce qui est promis, comment on constate que c'est résolu, ce qui n'est pas couvert, ce qui reste dû ; liens depuis les 8 encarts « Garantie ITPRO68 » et le pied de page de toutes les pages.
- Section témoignages, masquée tant qu'aucun avis réel n'est saisi (`config.reviews`), et mention d'assurance, masquée tant que `config.assurance` est vide.
- `docs/avis-clients.md` : messages types (SMS et e-mail) de demande d'avis après une intervention.

## 2026-12-17

### Corrigé
- Formulaires (Worker) : une entrée illisible dans la file d'attente, ou une panne passagère de KV sur une demande, ne bloque plus la reprise des autres demandes ; l'entrée illisible est retirée (D-032, 2 tests).

### Modifié
- Journaux du Worker (D-032) : Workers Logs activé pour les seuls messages JSON du code (erreurs Brevo, anti-robot, demande bloquée), gardés 7 jours ; journaux automatiques des appels et traces coupés (adresse IP).
- CI : le paquet de publication Cloudflare (`npm run build:cloudflare`) est vérifié sur chaque pull request, avant la fusion qui déclenche la mise en ligne.
- CLAUDE.md et commentaires : paiement Stripe uniquement (Mollie retiré, D-020), plus de référence à une publication Netlify ; attributs `data-netlify` / `netlify-honeypot` retirés des formulaires.
- Réseaux sociaux (interne) : ordre de création et tableau de suivi des comptes, section TikTok (compte Entreprise, nom, bio de 80 caractères, lien, musique), autres présences gratuites (Bing Places, PagesJaunes, YouTube Shorts avec bannière `couverture-youtube.png`, WhatsApp Business, Apple Business Connect), marche à suivre pour relier les comptes au site (`sameAs`, pied de page).
- Page « Aide démarches » et liens vers elle sur tout le site : présentée comme une aide à l'accès aux sites officiels (Ameli, impôts, retraite, ANTS : compte, connexion, FranceConnect, documents), en précisant que les déclarations et démarches ne sont pas faites à la place du client.

### Ajouté
- Dependabot (`.github/dependabot.yml`) : mises à jour mensuelles, au plus deux pull requests par dossier (petites mises à jour d'un côté, versions majeures de l'autre) ; `@types/node` reste sur la version de Node (22) et TypeScript 7 est écarté tant que SvelteKit ne l'accepte pas.
- Réseaux sociaux (interne) : `docs/reseaux-sociaux.md` (Facebook, Instagram, LinkedIn, fiche Google : textes, rythme, dix premières publications, dix scripts de vidéos tirés des fiches) et images aux bonnes dimensions dans `docs/reseaux/`.
- Boîte contact@itpro68.com (interne) : `docs/boite-mail.md`, envoi depuis Gmail par le relais Brevo, signature, libellés et filtres.
- Anti-robot Cloudflare Turnstile sur les formulaires de rappel, de rendez-vous et de devis Pro (D-030) : défi affiché seulement si nécessaire, jeton vérifié par le Worker.
- Accusé de réception : la réponse du client va à contact@itpro68.com, la boîte personnelle de Guillaume n'est plus visible.
- Alerte « demande bloquée » (D-031) : e-mail à Guillaume, envoyé par Cloudflare sans passer par Brevo, quand une demande attend depuis plus d'une heure.

## 2026-12-16

### Modifié
- Adresse de contact affichée sur tout le site : contact@itpro68.com (au lieu de guillaume@kienlen.com), y compris données structurées, mentions légales, confidentialité et security.txt.

### Ajouté
- Adresse contact@itpro68.com (D-029) : transférée vers la boîte de Guillaume ; les e-mails du site et l'accusé de réception partent de cette adresse (domaine authentifié dans Brevo).
- Domaine itpro68.com (D-028) : site publié sur https://itpro68.com (www redirigé), toutes les adresses itpro68.fr remplacées, PDF des fiches régénérés.
- Formulaires fiables (D-024) : accusé de réception e-mail au client, file d'attente des demandes dont l'envoi échoue (reprise toutes les 15 minutes, 7 jours au plus), limite de 10 demandes par heure et par adresse IP.
- Club ITPRO68 (D-025) : abonnement 19 €/mois sur l'accueil et prix membre (−30 %) dans le simulateur.
- Cours particuliers (D-026) : cours à domicile 40 € et carnet de 5 cours 170 €, dans le simulateur.
- Infogérance entreprise (D-026) : abonnement mensuel 59 € / 119 €, en section sur la page Entreprises.
- Pack Déménagement Numérique (D-027) : 89 €, dans le simulateur.
- Modèles de démarchage (mairies/clubs seniors et commerces) en interne (docs/).

### Modifié
- Direction artistique sobre sur tout le site (D-023) : suppression des surtitres, pastilles, halos, puces ornementales, flèches de boutons, bordures colorées, cartes de contenu et mots « simple » / « vrai ». Fiches pratiques : liste en simple tableau de liens, recto et verso sans boîtes.

## 2026-12-15

### Modifié
- Hébergement préparé pour Cloudflare (Worker avec ressources statiques, D-022) : règles générées depuis `netlify.toml`, formulaires envoyés sur `/envoyer`, reçus par le Worker et transmis par e-mail (Brevo), page de confirmation `merci.html`, politique de confidentialité et mentions légales mises à jour.

### Retiré
- Copie hors ligne du site (ZIP et copie dans le navigateur), devenue obsolète (D-021).

### Ajouté
- 10 nouvelles fiches pratiques (30 au total) : mises à jour, Bluetooth, batterie, publicités, code reçu par SMS, application disparue, pièce jointe, clé USB, capture d'écran, photos du téléphone. Livret PDF de 60 pages et version courte de 30 pages régénérés automatiquement.
- Paiement Stripe (D-020, P-04) : page de paiement hébergée Checkout, facture Stripe émise au paiement avec la mention « TVA non applicable, art. 293 B du CGI », webhooks signés et idempotents, remboursements et litiges suivis, protection contre le double envoi du formulaire. Remplace Mollie.
- CLAUDE.md, audit et feuille de route (docs/).
- Outillage qualité : lint (ESLint, html-validate), tests unitaires (Vitest), tests e2e et accessibilité (Playwright, axe), CI GitHub Actions avec recherche de secrets.
- Vérification automatique avant publication (fichiers privés, CSP, liens, redirections).

- Module de calcul des devis `tarifs.js`, testé, réutilisable côté serveur ; tests e2e des totaux du simulateur.
- Politique de confidentialité complète (`confidentialite.html`), liée depuis chaque formulaire et chaque page.
- En-tête HSTS ; contrôle automatique que les tarifs du ZIP hors ligne restent ceux du site.

- Socle de l'application `app/` (SvelteKit, PostgreSQL, migrations réversibles, journal sans données personnelles, limitation de débit, CSP stricte), testé en CI.
- Calcul des devis côté serveur, à partir des mêmes données et du même code que le simulateur.
- Espace client : inscription avec confirmation d'adresse, connexion, déconnexion, mot de passe oublié.
- Paiement en ligne par Mollie depuis l'espace client : commande au montant calculé par le serveur, suivi des paiements, échecs et remboursements.

### Modifié
- Les tarifs se modifient dans `partage/catalogue.json` (fichiers du site générés).
- Plus aucun pack payant pré-coché dans les simulateurs (site et ZIP hors ligne).
- Le simulateur délègue son calcul à `tarifs.js` (totaux affichés inchangés) ; la copie hors ligne inclut ce module.
- Le site public est servi depuis `site/` (URL inchangées).
- Champs anti-spam : attribut `type` explicite ; corrections mineures de lint dans `outils.js` et `simulateur.js` (aucun changement visible).
