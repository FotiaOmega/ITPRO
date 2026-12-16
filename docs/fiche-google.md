# Fiche Google Business Profile — textes prêts à copier

Document interne (non publié). À remplir sur https://business.google.com avec le compte Google de Guillaume.
Les prix viennent de `partage/catalogue.json` au moment de la rédaction : les reprendre de là s'ils changent.

## 1. Création : les choix à faire

| Champ | Valeur |
|---|---|
| Nom de l'établissement | `ITPRO68` — rien d'autre (ajouter « dépannage Bartenheim » dans le nom est interdit par Google et peut faire suspendre la fiche) |
| Catégorie principale | Taper « informatique » et choisir **Service de réparation d'ordinateurs** (ou l'intitulé le plus proche proposé) |
| Catégories secondaires | Service d'assistance informatique ; Consultant en informatique ; Formation en informatique (si proposée). Garder seulement celles que Google propose réellement. |
| Lieu que les clients peuvent visiter | **Non** : Guillaume se déplace. L'adresse du domicile reste masquée. |
| Zone desservie | Voir section 3 |
| Téléphone | 06 51 51 41 60 |
| Site web | L'adresse du site qui fonctionne aujourd'hui (`https://site.guigui68870.workers.dev`, ou `https://itpro68.fr` quand le domaine pointera sur Cloudflare) |
| Lien de réservation | `https://calendar.app.google/gSfFqUoC1kNNZ9mm9` |
| Validation | Google demande souvent une courte vidéo : filmer le véhicule ou le matériel, un justificatif à son nom (avis de situation SIRET 109 602 565 00011) et un repère du lieu, en un seul plan. |

## 2. Description (750 caractères maximum, sans lien)

> ITPRO68 dépanne les ordinateurs, tablettes, téléphones, box internet et imprimantes à domicile, autour de Bartenheim et dans le Haut-Rhin. Guillaume Kienlen se déplace chez vous en semaine en fin de journée et le samedi, ou vous aide à distance. Les forfaits et leur prix sont affichés avant de réserver : PC lent, Wi-Fi, sauvegarde des photos, mise en route d'un appareil neuf, protection contre les arnaques, aide pour un proche âgé. Cours à domicile pour apprendre à se servir de son téléphone ou de son ordinateur, à son rythme. Pour les petites entreprises : installation de postes, réseau et Wi-Fi, sauvegarde des devis et factures, suivi mensuel. Explications claires et sans jargon, aucun travail réalisé sans accord sur le prix.

Longueur : 737 caractères (vérifiée).

## 3. Zone desservie (20 zones maximum)

Bartenheim, Sierentz, Blotzheim, Kembs, Saint-Louis, Huningue, Village-Neuf, Hégenheim, Habsheim, Rixheim, Mulhouse, Sausheim, Altkirch, Illzach, Wittenheim, Riedisheim, Landser, Hésingue, puis **Haut-Rhin** (département) pour couvrir le reste : 19 zones, une place libre.

Ne pas ajouter Belfort ni le Bas-Rhin : Google classe mieux une zone resserrée, et ces secteurs ne sont servis que par tournées (voir `travel.tours` du catalogue).

## 4. Horaires

| Jour | Horaires |
|---|---|
| Lundi à vendredi | 17:30 – 20:30 |
| Samedi | 08:30 – 19:00 |
| Dimanche | Fermé |

Les mêmes que dans les données structurées de `site/index.html`. Mettre à jour les deux ensemble.

## 5. Services (section « Services », avec prix)

Particuliers

| Service | Prix | Texte court (300 caractères max) |
|---|---|---|
| Aide à distance | 35 € | Un problème réglé par prise en main à distance, sans déplacement : messagerie, imprimante, mise à jour, réglage. |
| Pack Sérénité Senior & Anti-Arnaques | 55 € | Vérification de l'ordinateur ou du téléphone, protection contre les faux messages et faux appels, explications à la personne. |
| Box internet, Wi-Fi et imprimante | 65 € | Installation ou réparation de la box, du Wi-Fi dans toute la maison et de l'imprimante. |
| Sauvegarde des photos et fichiers | 65 € | Mise en place d'une sauvegarde automatique pour ne plus risquer de perdre ses photos. |
| Mise en route d'un appareil neuf | 70 € | Ordinateur, tablette ou téléphone neuf prêt à l'emploi, avec transfert des données de l'ancien. |
| Nettoyage et accélération d'un PC lent | 75 € | Suppression des logiciels inutiles et des menaces, démarrage plus rapide. |
| Visite pour un proche (pack Aidant) | 75 € | Vous habitez loin : Guillaume passe chez votre parent et vous envoie un compte rendu. |
| Grand nettoyage complet | 89 € | Nettoyage logiciel complet, mises à jour, sauvegarde et vérification du matériel. |
| Déménagement numérique | 89 € | Box, Wi-Fi, imprimante et appareils remis en service dans le nouveau logement. |
| Pack Famille, plusieurs appareils | 99 € | Tous les appareils de la maison vérifiés et réglés en une seule visite. |
| Cours particulier à domicile (1 h) | 40 € | Apprendre à utiliser son téléphone, sa tablette ou son ordinateur, à son rythme. Carnet de 5 cours : 170 €. |
| Forfait Sérénité annuel (2 passages) | 129 € | Deux visites d'entretien par an. |
| Remplacement par un disque SSD | 90 € (hors pièce) | Un ancien PC qui redevient rapide, données conservées. |

Professionnels (TPE, artisans, commerces)

| Service | Prix | Texte court |
|---|---|---|
| Dépannage express à distance | 55 € | Intervention rapide à distance pour un poste bloqué. |
| Installation d'un poste de travail | 120 € | Poste prêt à travailler : logiciels, messagerie, imprimante, sauvegarde. |
| Sauvegarde des devis et factures | 160 € | Sauvegarde automatique et vérifiée des documents de l'entreprise. |
| Sécurité de la messagerie et des mots de passe | 200 € | Protection contre l'hameçonnage et gestion des mots de passe de l'équipe. |
| Réseau de bureau, Wi-Fi et NAS | 330 € | Réseau fiable et dossier partagé pour toute l'équipe. |
| Infogérance mensuelle | à partir de 59 €/mois | Suivi et dépannage des postes chaque mois (formules Essentiel 59 € et Sérénité 119 €). |

Les déplacements au-delà de 15 km s'ajoutent (10 à 20 €) : le dire dans la réponse aux demandes de devis, pas dans les services.

## 6. Attributs à cocher

- Rendez-vous en ligne : oui (lien de réservation)
- Services à domicile : oui
- Services en ligne / à distance : oui
- Moyens de paiement : virement, Wero, chèque, espèces (ce qui est indiqué sur le site)

Ne cocher aucun attribut qui ne correspond pas à la réalité.

## 7. Photos à prendre (avant la mise en ligne)

1. Logo ITPRO68 (carré).
2. Photo de couverture : Guillaume avec son matériel, en lumière du jour.
3. Une intervention en cours (écran et mains, sans aucune donnée du client visible).
4. Le véhicule, s'il porte le nom ou si la photo sert à la validation.
5. La clé de dépannage et les outils (sans écran affichant un mot de passe).

Jamais de visage, de nom, d'adresse ou d'écran d'un client sans son accord écrit.

## 8. Premiers posts (un par semaine le premier mois)

Post 1 — Lancement
> ITPRO68 dépanne vos ordinateurs, tablettes, box et imprimantes à domicile autour de Bartenheim, en fin de journée en semaine et le samedi. Le prix de chaque forfait est affiché avant de réserver. Bouton : Réserver.

Post 2 — Arnaques
> Un faux SMS de colis, un faux appel de votre banque ? Le pack Sérénité Senior & Anti-Arnaques (55 €) protège le téléphone et l'ordinateur et explique comment reconnaître ces messages. Bouton : En savoir plus.

Post 3 — Fiches gratuites
> 30 fiches pratiques à imprimer sont en accès libre sur le site : sauvegarder ses photos, reconnaître un faux message, régler son Wi-Fi… Bouton : En savoir plus (lien vers aide-informatique.html).

Post 4 — Cours
> Apprendre à se servir de son téléphone ou de son ordinateur chez soi, à son rythme : 40 € l'heure, ou 170 € le carnet de 5 cours. Bouton : Réserver.

## 9. Demander des avis

Une fois la fiche validée : menu **Demander des avis** → copier le lien court (`https://g.page/r/…/review`).

1. Le coller dans `partage/catalogue.json`, champ `config.googleReviewUrl` (il contient aujourd'hui `A_CONFIGURER_SUR_GOOGLE_BUSINESS`), puis lancer `npm run generer` et ouvrir une pull request. Le site affichera alors le vrai lien.
2. Message à envoyer par SMS ou WhatsApp le jour même de l'intervention :

> Bonjour, merci pour votre confiance aujourd'hui. Si vous êtes satisfait, un avis sur Google m'aide beaucoup à me faire connaître dans le secteur : [lien]. Bonne soirée, Guillaume — ITPRO68

Règles Google : ne jamais offrir de remise ou de cadeau contre un avis, ne jamais écrire d'avis soi-même ou par un proche, ne pas demander uniquement les avis positifs. Le parrainage (10 €) reste possible, mais séparé de la demande d'avis.

## 10. Répondre aux avis (sous 48 h)

Avis positif
> Merci [prénom] pour votre message. Ravi que [l'ordinateur / le Wi-Fi] fonctionne de nouveau. N'hésitez pas à m'appeler si besoin. Guillaume

Avis négatif
> Bonjour [prénom], je regrette que l'intervention ne vous ait pas satisfait. Je vous appelle pour trouver une solution. Guillaume

Ne jamais citer de détail sur le matériel, les données ou le domicile du client dans une réponse publique.
