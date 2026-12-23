# Feuille de route

Statuts : À faire / En cours / Fait. Ordre : risque et dépendances d'abord.
Aucune tâche ne démarre sans validation. Chaque tâche = une branche = une pull request.

---

## Résultat de l'audit (2026-12-15)

### Existant
- Site vitrine statique (22 pages HTML, 9 scripts JS, ~4 400 lignes de JS), hébergé sur Netlify.
- Simulateur de devis (packs, incompatibilités, frais de trajet par commune, PDF côté client).
- Formulaires de rappel et de demande de devis via Netlify Forms.
- Fiches de dépannage, quiz anti-arnaques, pages locales SEO, sitemap, données structurées, mode hors ligne.
- Accessibilité déjà travaillée : taille de texte, mode simplifié, thème clair/sombre, rôles ARIA.
- Aucun test, aucun lint, aucune CI, aucun `package.json`, aucun back-end, aucune base.

### Failles et risques probables
| # | Domaine | Constat | Gravité aujourd'hui | Gravité future |
|---|---|---|---|---|
| R1 | Prix | Total calculé dans le navigateur et envoyé en texte libre (`Prestations_et_Tarif`), modifiable par le visiteur. | Faible (prix « à confirmer ») | Critique si réutilisé pour un paiement |
| R2 | Authentification / sessions | Inexistantes. | — | Critique : à concevoir (Argon2id, cookies HttpOnly/Secure/SameSite, CSRF, limitation de tentatives) |
| R3 | Autorisations (IDOR) | Aucune ressource privée aujourd'hui. | — | Critique : devis, factures, RDV devront être filtrés par propriétaire |
| R4 | Paiement / webhooks | Inexistants. | — | Critique : signature + idempotence obligatoires |
| R5 | Données personnelles | Nom, téléphone, commune, message stockés chez Netlify (US). Mention RGPD incomplète : pas de base légale, durée de conservation, liste des sous-traitants, transfert hors UE, droit de réclamation CNIL. | Moyenne (conformité) | Élevée |
| R6 | Anti-spam | Honeypot seul, aucune limitation de débit ; validation uniquement côté client. | Faible à moyenne | Moyenne |
| R7 | Secrets | Aucun secret trouvé dans le dépôt. Coordonnées publiques volontaires (téléphone, e-mail, SIRET, adresse de domiciliation). | Faible | À surveiller (ajouter un scan de secrets en CI) |
| R8 | Injections / XSS | Aucun `innerHTML`/`eval` ; CSP stricte avec hash valide sur les 22 pages ; liens `mailto`/`sms`/WhatsApp encodés. | Faible | Faible si conservé |
| R9 | En-têtes | Pas de `Strict-Transport-Security` explicite dans `netlify.toml` (Netlify peut l'ajouter : à vérifier en production). | Faible | Faible |
| R10 | Qualité / régressions | Aucune CI ni test : chaque commit part directement en production. | Moyenne | Élevée |
| R11 | Contenu | ZIP et PDF binaires versionnés et regénérés à la main (risque de désynchronisation). | Faible | Faible |
| R13 | Consommation | Le pack « Nettoyage & Accélération PC Lent » (75 €) est pré-coché dans `index.html` : il s'ajoute à tout devis particulier, même à une intervention à distance, si le visiteur ne le décoche pas. Un supplément payant ne peut pas résulter d'une case pré-cochée (art. L.121-17 du Code de la consommation). | Moyenne (juridique, confiance) | Élevée avec paiement en ligne |
| R12 | Planning | Réservation via lien Google Agenda : aucun contrôle de conflit ni de temps de trajet entre deux interventions. | Moyenne (métier) | Moyenne |

### Manques fonctionnels
- Paiement en ligne (carte « bientôt disponible » dans les mentions).
- Espace client (compte, historique, devis, factures, RDV).
- CRM (fiches clients, historique d'interventions, matériel) et facturation légale (numérotation continue, immutabilité, avoirs, mentions obligatoires, archivage 10 ans, facturation électronique).
- Planning interne avec détection de conflits et temps de trajet réels.
- Rappels automatiques (SMS / e-mail) avant rendez-vous.
- Synchronisation d'agenda (Google / ICS).
- RGPD : politique de confidentialité complète, registre de traitements, durées de conservation, export et suppression des données, CGV.
- Accessibilité : pas d'audit RGAA formel ni de test automatisé (axe).
- SEO : déjà riche ; manque un contrôle automatisé (liens morts, sitemap, balises) et des mesures de performance en CI.

---

## Phase 0 — Socle, sécurité et qualité

### S-01 — Outillage qualité et CI
- Objectif : pouvoir prouver que rien ne casse avant chaque mise en ligne.
- Critères d'acceptation :
  - `package.json` avec scripts `lint`, `test`, `test:e2e`, `build` (même vide), `check` ; versions verrouillées (`package-lock.json`).
  - Lint : ESLint (règle interdisant `innerHTML`, `eval`, `document.write`), html-validate, Prettier en vérification.
  - Vitest et Playwright installés ; un test fumée par page (statut 200, pas d'erreur console, pas de violation CSP).
  - GitHub Actions exécute lint + tests + e2e sur chaque pull request ; scan de secrets (gitleaks).
  - CLAUDE.md mis à jour avec les commandes réelles.
- Tests attendus : la CI échoue volontairement sur un `innerHTML` ajouté puis retiré (démonstration dans la PR).
- Statut : Fait (2026-12-15).
- Réalisé : site déplacé dans `site/` (publish Netlify) pour ne plus publier docs/ et outillage ; build = `scripts/verifier-publication.mjs` ; 6 tests unitaires ; 138 tests e2e (22 pages × 2 appareils sans erreur ni violation CSP, redirections, 404, fichiers privés non servis, axe sans violation sur 22 pages × 2 thèmes). Démonstration CSP : un script inline ajouté fait échouer le test. gitleaks : aucune fuite sur l'historique. Prettier non ajouté (reformaterait tout le site : à décider séparément).

### S-02 — Tests de caractérisation du simulateur
- Objectif : figer le comportement actuel du calcul (packs, incompatibilités, trajet, tournée, offert) avant toute refonte.
- Critères d'acceptation :
  - Logique de calcul extraite dans un module pur sans DOM, réutilisable plus tard côté serveur.
  - Tableau de cas : chaque pack seul, combinaisons, conflits `conflictsWith`, « sur devis », zones de trajet, commune inconnue.
  - Aucun changement visible pour le visiteur (tests e2e identiques avant/après).
- Tests attendus : unitaires Vitest sur le module ; e2e Playwright parcours devis complet particulier et pro.
- Statut : Fait (2026-12-15).
- Réalisé : module pur `site/tarifs.js` (distance, frais de trajet, devis, libellé, incompatibilités, date de tournée) utilisé par `simulateur.js` ; 30 tests unitaires (dont identifiant inconnu ignoré, doublon compté une fois, passage d'année) ; 17 cas e2e figeant les totaux affichés avant refonte, identiques après ; test garantissant que la copie hors ligne contient tous les scripts du simulateur.

### S-03 — Conformité RGPD des formulaires existants
- Objectif : informer correctement les personnes dont on collecte les données.
- Critères d'acceptation :
  - Page `confidentialite.html` : responsable, finalités, base légale, destinataires et sous-traitants (Netlify, Google), transfert hors UE et garanties, durées de conservation, droits, contact, réclamation CNIL.
  - Mention courte + lien sous chaque formulaire.
  - Purge documentée des soumissions Netlify au-delà de la durée retenue.
- Tests attendus : e2e vérifiant la présence du lien sous chaque formulaire ; test de lien non cassé.
- Statut : Fait (2026-12-15) — durées de conservation à confirmer (D-016).
- Réalisé : `site/confidentialite.html` (responsable, finalités, bases légales, destinataires, transfert hors UE, durées, stockage local, droits, CNIL) ; lien sous les 4 formulaires, dans la modale et le pied de page des 23 pages ; sitemap ; 14 tests e2e.
- Action manuelle de Guillaume : supprimer chaque mois dans Netlify (Forms → Submissions) les demandes de plus de 3 mois ; vérifier que l'accord de traitement des données (DPA) Netlify est accepté sur le compte.

### S-04 — Durcissement des en-têtes et contenu
- Objectif : fermer les petits écarts relevés.
- Critères d'acceptation : HSTS vérifié ou ajouté ; `googleReviewUrl` réel ou lien masqué ; génération reproductible du ZIP/PDF (script) ou retrait du dépôt.
- Tests attendus : test e2e des en-têtes sur l'aperçu Netlify ; test qu'aucun lien ne contient `A_CONFIGURER`.
- Statut : Fait (2026-12-15), sauf génération automatique du ZIP.
- Réalisé : en-tête HSTS (1 an, sans `includeSubDomains` faute de connaître les sous-domaines) testé en e2e ; aucune page n'expose le lien d'avis Google non configuré (repli existant dans `app.js`, testé) ; test qui échoue si les tarifs du ZIP hors ligne divergent de `site/services.js`.
- Constat : le ZIP est une copie retouchée à la main (formulaires masqués, mentions hors connexion) figée à la v12 ; il ne contient ni `tarifs.js` ni la politique de confidentialité, mais reste cohérent et fonctionnel. Un générateur automatique est reporté (tâche X-05).
- Fait (16/12/2026) : `googleReviewUrl` renseigné dans `partage/catalogue.json` avec le lien de la fiche Google Business.

### S-08 — Retirer la pré-sélection du pack Nettoyage (R13)
- Objectif : aucun pack payant coché sans action du visiteur.
- Critères d'acceptation : aucune case `.srv-check` cochée au chargement (sauf choix explicite venant d'un lien `?pack=` ou d'un brouillon) ; le récapitulatif affiche « — » au départ.
- Tests attendus : e2e « aucune case cochée au chargement » ; mise à jour des cas de caractérisation de S-02 (retrait de « nettoyage » des totaux attendus).
- Statut : Fait (2026-12-15), validé par Guillaume.
- Réalisé : plus aucun pack pré-coché sur `index.html` (Nettoyage, 75 €) ni sur `pro.html` (Journée samedi) ; correction reportée dans le ZIP hors ligne ; tests e2e « aucune case cochée au chargement » et « ?pack= ne coche que le pack demandé » ; test unitaire sur le ZIP.

### S-05 — Choix de la stack back-end (décision D-010)
- Objectif : trancher framework, base, hébergement (UE), e-mail transactionnel, stockage des PDF.
- Critères d'acceptation : décision écrite dans docs/decisions.md, validée par Guillaume ; CLAUDE.md mis à jour.
- Tests attendus : sans objet (décision).
- Statut : Fait (2026-12-15) : D-010, D-012, D-013 validées par Guillaume.

### S-06 — Squelette back-end sécurisé
- Objectif : base saine pour toutes les fonctions privées.
- Critères d'acceptation :
  - Migrations versionnées et réversibles ; base de test isolée.
  - Configuration uniquement par variables d'environnement (`.env.example` sans valeur réelle).
  - Journalisation structurée sans donnée personnelle (filtre testé).
  - Protection CSRF, limitation de débit, en-têtes de sécurité, gestion d'erreurs sans fuite.
  - Horodatages stockés en UTC, affichés en Europe/Paris.
- Tests attendus : test de migration aller-retour ; test que le logger masque e-mail et téléphone ; test CSRF refusé sans jeton.
- Statut : Fait (2026-12-15).
- Réalisé : application SvelteKit 3 dans `app/` ; configuration par variables d'environnement validée (HTTPS exigé en production) ; journal JSON masquant e-mails, téléphones, cartes, IBAN et champs sensibles ; pool PostgreSQL en UTC et transactions ; première migration (journal d'audit) avec test aller-retour ; limitation de débit des écritures (30/min/IP) ; CSP stricte (seul le style de l'annonceur d'accessibilité est autorisé par hash) et en-têtes de sécurité ; erreurs génériques avec référence ; CSRF (contrôle d'origine natif) ; job CI avec PostgreSQL. 20 tests unitaires/base, 6 tests e2e.
- Limite connue : le limiteur est en mémoire (une seule instance). En production derrière un proxy, définir `ADDRESS_HEADER=x-forwarded-for` et `XFF_DEPTH` selon l'hébergeur.

### S-07 — Catalogue de tarifs côté serveur
- Objectif : une seule source de vérité des prix, côté serveur.
- Critères d'acceptation : le serveur calcule le total à partir des identifiants de packs et de la commune ; `services.js` est généré depuis cette source ou consomme une API ; le module de S-02 est partagé.
- Tests attendus : unitaires sur le calcul serveur ; test qu'un total falsifié envoyé par le client est ignoré.
- Statut : Fait (2026-12-15).
- Réalisé : dossier `partage/` (catalogue, communes, calcul) comme source unique ; fichiers du site générés et vérifiés au build ; liste de communes rapides du simulateur déplacée dans le catalogue ; `calculerDevisServeur` (centimes, packs inconnus ou incompatibles refusés, commune obligatoire et vérifiée, tout prix envoyé par le client ignoré) ; 15 tests serveur reprenant les totaux du simulateur ; tests de génération et de résolution de commune.
- Changement de pratique : les tarifs se modifient dans `partage/catalogue.json` puis `npm run generer` (et non plus dans `site/services.js`).

## Phase 1 — Paiement

### P-01 — Paiement hébergé (Stripe Checkout ou Mollie selon D-012)
- Objectif : payer une prestation ou un acompte sans jamais toucher un numéro de carte.
- Critères d'acceptation : session de paiement créée côté serveur à partir de S-07 ; redirection vers la page hébergée ; page de retour qui n'accorde rien tant que le webhook n'a pas confirmé.
- Tests attendus : unitaire du montant recalculé ; e2e en mode test du fournisseur ; test qu'un montant modifié côté client n'a aucun effet.
- Statut : Fait (2026-12-15).
- Réalisé : tables `commandes`, `paiements`, `evenements_paiement` ; page `/compte/commande` (sélection reçue sous forme d'identifiants dans l'adresse, montant recalculé, tout prix ajouté ignoré) ; paiement Mollie sur page hébergée ; redirection externe limitée à l'origine du checkout Mollie (liste blanche SvelteKit + CSP `form-action`) ; prestations « sur devis » non payables en ligne. Client Mollie minimal sans dépendance.
- Reste : bouton « Payer en ligne » dans le simulateur du site, qui renverra vers `/compte/commande?...` (dépend du moment du paiement, question ouverte) ; vérifier l'origine exacte du checkout Mollie avec une clé de test réelle.

### P-02 — Webhooks de paiement
- Objectif : enregistrer de façon fiable les paiements, échecs et remboursements.
- Critères d'acceptation : vérification de signature ; table d'événements traités (idempotence par identifiant d'événement) ; rejouer le même événement ne change rien ; journalisation sans donnée personnelle.
- Tests attendus : signature invalide → 400 ; événement dupliqué → un seul effet ; événements hors ordre gérés.
- Statut : Fait (2026-12-15).
- Réalisé : Mollie ne signe pas ses webhooks (il n'envoie que l'identifiant) : l'authenticité vient de la relecture du paiement par l'API avec la clé secrète, avec vérification du montant et de la commande. Idempotence par contrainte unique (paiement, statut, montant remboursé) sous verrou de commande ; testé avec 3 webhooks simultanés. Identifiant inconnu ou mal formé : ignoré, réponse 200. Mini-serveur `serveur.js` pour ce seul chemin (le contrôle CSRF de SvelteKit refuse à juste titre les formulaires sans Origin).

### P-03 — Statuts de commande et remboursements
- Objectif : suivre devis → commande → payée → intervention réalisée → facturée ; remboursement partiel ou total.
- Critères d'acceptation : machine à états testée ; un remboursement déclenche un avoir (F-03).
- Tests attendus : unitaires des transitions autorisées et interdites.
- Statut : Fait (2026-12-15), sauf l'avoir automatique (dépend de F-03).
- Réalisé : état de commande recalculé à partir de tous ses paiements (ordre d'arrivée des webhooks indifférent) : en attente, payée, échec, partiellement remboursée, remboursée ; nouvelle tentative après échec ; double paiement refusé. 11 tests de la machine à états, 23 tests du service, 6 tests e2e (dont anti-IDOR et faux Mollie).

## Phase 2 — Espace client


### P-04 — Remplacer Mollie par Stripe (D-020)
- Contenu : module `paiements/stripe.ts` (Checkout Session, `invoice_creation`), webhook signé `/webhooks/stripe` avec table d'événements idempotente, migration réversible (colonnes `cs_…`/`pi_…`), CSP, faux Stripe local pour les e2e, retrait de Mollie et du contournement de `serveur.js`.
- Critères d'acceptation : mêmes tests que P-01 à P-03 (montant serveur, anti-IDOR, webhook rejoué 3 fois = 1 effet) + signature invalide refusée (400) + événement inconnu ignoré (200).
- Statut : Fait (2026-12-15). Reste à faire par Guillaume avant la mise en ligne : clé restreinte rk_live_ et secret de webhook dans le coffre de l'hébergeur, point de terminaison `/webhooks/stripe` déclaré dans le tableau de bord (événements listés en D-020), préfixe de numérotation des factures, mentions légales (SIRET, adresse) dans les réglages de facturation Stripe.
### C-01 — Comptes et authentification
- Objectif : inscription, connexion, vérification d'e-mail, mot de passe oublié, déconnexion.
- Critères d'acceptation : Argon2id ; cookies HttpOnly + Secure + SameSite ; rotation de session à la connexion ; limitation des tentatives ; messages ne révélant pas l'existence d'un compte ; option lien magique (à décider) adaptée au public senior.
- Tests attendus : unitaires du hachage ; e2e parcours complet ; test de force brute bloquée ; test de fixation de session.
- Statut : Fait (2026-12-15). Réalisé avant P-01 : le paiement et l'anti-IDOR ont besoin d'un propriétaire identifié.
- Réalisé : tables `utilisateurs`, `sessions`, `jetons_email` (seules les empreintes SHA-256 des jetons sont stockées) ; Argon2id (19 Mio, t=2, p=1) ; mot de passe d'au moins 10 caractères, sans règle de composition ; adresse à confirmer (lien 48 h, confirmé par un bouton pour résister aux antivirus qui ouvrent les liens) ; connexion avec message générique, temps constant pour un compte inconnu, blocage 15 min après 5 échecs ; session de 30 jours en cookie HttpOnly, SameSite=Lax, Secure en HTTPS ; déconnexion par POST ; mot de passe oublié (lien 1 h, usage unique, ferme toutes les sessions) ; inscription d'une adresse existante sans révélation ; pas de redirection ouverte ; pages sans JavaScript requis, accessibles (axe, thèmes clair et sombre). 16 tests de service, 8 tests de redirection, 13 tests e2e de comptes.
- Reste à décider : fournisseur d'e-mails transactionnels (D-018). Option « lien de connexion par e-mail » non retenue pour l'instant.

### C-02 — Tableau de bord client
- Objectif : voir ses rendez-vous, devis, factures, paiements ; télécharger ses PDF.
- Critères d'acceptation : chaque lecture/écriture filtrée par propriétaire ; interface accessible (mêmes réglages texte/contraste que le site).
- Tests attendus : test anti-IDOR par ressource (client A ne lit ni ne modifie rien du client B, réponse 404) ; e2e de navigation ; axe sans violation.
- Statut : À faire.

### C-03 — Droits RGPD en libre-service
- Objectif : export des données et demande de suppression.
- Critères d'acceptation : export JSON/PDF ; suppression ou anonymisation en respectant l'obligation de conserver les factures 10 ans.
- Tests attendus : test que l'export ne contient que les données du demandeur ; test que les factures restent après anonymisation.
- Statut : À faire.

## Phase 3 — CRM et facturation

### F-01 — Fiches clients et historique
- Objectif : clients particuliers et pros, coordonnées, matériel, notes d'intervention, origine (parrainage).
- Critères d'acceptation : accès réservé à l'administrateur ; recherche ; import des demandes Netlify Forms existantes.
- Tests attendus : unitaires ; test qu'un client ne peut pas accéder à l'administration.
- Statut : À faire.

### F-02 — Devis
- Objectif : devis numérotés, validité, acceptation en ligne, conversion en facture.
- Critères d'acceptation : montants recalculés serveur ; version figée à l'acceptation.
- Tests attendus : unitaires de conversion devis → facture ; test anti-IDOR.
- Statut : À faire.

### F-03 — Factures et avoirs légaux
- Objectif : facturation conforme.
- Critères d'acceptation :
  - Numérotation chronologique continue sans trou, attribuée de façon atomique à l'émission.
  - Facture émise immuable (aucune mise à jour ni suppression possible, y compris en base) ; correction uniquement par avoir.
  - Mentions obligatoires : identité EI, SIRET, adresse, date, n°, désignation, quantités, prix, « TVA non applicable, art. 293 B du CGI » ; pour les pros : échéance, pénalités de retard, indemnité forfaitaire de 40 €.
  - PDF archivé de façon inaltérable 10 ans.
- Tests attendus : test de concurrence (N émissions simultanées → N numéros consécutifs) ; test que la modification/suppression est refusée ; test des mentions dans le PDF.
- Statut : À faire.

### F-04 — Facturation électronique
- Objectif : réception (obligatoire depuis le 1er septembre 2026) et émission B2B (obligatoire au 1er septembre 2027 pour les micro et petites entreprises) via une plateforme agréée.
- Critères d'acceptation : choix de la plateforme validé ; export Factur-X des factures pro.
- Tests attendus : validation du Factur-X produit.
- Statut : À faire.

### F-05 — Attestations fiscales services à la personne (si applicable)
- Objectif : attestation annuelle de crédit d'impôt pour les particuliers, voire avance immédiate URSSAF.
- Critères d'acceptation : uniquement si ITPRO68 est déclaré SAP (question ouverte).
- Tests attendus : unitaires du montant annuel par client.
- Statut : À faire (conditionnel).

## Phase 4 — Planning

### PL-01 — Disponibilités et créneaux
- Objectif : définir horaires de travail, congés, durée par pack.
- Critères d'acceptation : stockage UTC, affichage Europe/Paris ; changements d'heure gérés.
- Tests attendus : unitaires autour des passages heure d'été/hiver (fin mars, fin octobre).
- Statut : À faire.

### PL-02 — Détection de conflits
- Objectif : interdire deux interventions qui se chevauchent, trajet compris.
- Critères d'acceptation : contrôle serveur transactionnel (pas de double réservation simultanée).
- Tests attendus : unitaires de chevauchement ; test de concurrence de deux réservations sur le même créneau.
- Statut : À faire.

### PL-03 — Temps de trajet
- Objectif : intégrer le temps de route réel entre deux interventions.
- Critères d'acceptation : fournisseur choisi (D-013) ; cache des trajets ; repli sur estimation à vol d'oiseau si le service est indisponible ; aucune adresse dans les journaux.
- Tests attendus : unitaires avec fournisseur simulé ; test du repli.
- Statut : À faire.

### PL-04 — Réservation en ligne
- Objectif : remplacer le lien Google Agenda par une réservation interne proposant uniquement des créneaux réalisables.
- Critères d'acceptation : créneau bloqué provisoirement puis confirmé (par paiement ou validation manuelle, selon décision).
- Tests attendus : e2e de réservation ; test anti-IDOR sur annulation/modification.
- Statut : À faire.

### PL-05 — Rappels automatiques
- Objectif : e-mail et/ou SMS la veille et quelques heures avant.
- Critères d'acceptation : envoi idempotent (pas de double rappel) ; désinscription ; fuseau Europe/Paris.
- Tests attendus : unitaires du calendrier d'envoi ; test d'idempotence du job.
- Statut : À faire.

### PL-06 — Synchronisation d'agenda
- Objectif : voir les interventions dans l'agenda de Guillaume (périmètre à décider : flux ICS en lecture seule ou synchronisation bidirectionnelle Google).
- Critères d'acceptation : selon D-013 ; jeton du flux ICS révocable et secret.
- Tests attendus : validation du format ICS ; test du jeton révoqué.
- Statut : À faire.

## Phase 5 — Finitions

### X-01 — Accessibilité
- Objectif : audit RGAA, correction, test axe en CI sur toutes les pages publiques et privées.
- Tests attendus : axe sans violation sérieuse ; navigation clavier e2e sur le devis.
- Statut : À faire.

### X-02 — SEO et performance
- Objectif : sitemap généré, vérification des liens, budget de performance (Lighthouse CI).
- Tests attendus : liens internes sans 404 ; score minimum défini en CI.
- Réalisé (D-042, 2026-12-23) : adresses publiques sans « .html » ; la CI vérifie que chaque lien interne des pages et chaque adresse du plan du site répondent directement, sans redirection.
- Reste : génération du plan du site, budget de performance.
- Statut : En cours.

### X-03 — Documents légaux
- Objectif : CGV (prestations, paiement, rétractation pour vente hors établissement), politique de confidentialité finalisée, registre des traitements.
- Tests attendus : liens présents sur chaque page.
- Réalisé (D-040, 2026-12-22) : page `conditions.html`, mentions légales et mention de TVA tirées du catalogue, politique de confidentialité complétée, informations sous les formulaires.
- Reste : médiateur, durée du journal Brevo et téléphone de l'hébergeur à fournir ; registre des traitements ; relecture par un professionnel du droit.
- Statut : En cours.

### X-05 — Générer le ZIP hors ligne automatiquement
- Objectif : reconstruire `itpro68-hors-ligne.zip` depuis `site/` par un script, avec les retouches hors connexion (formulaires remplacés par des liens, mention « copie hors connexion »).
- Critères d'acceptation : `npm run zip` reproductible (même sortie à entrées identiques) ; contenu à jour (tarifs.js, confidentialité).
- Tests attendus : test de reproductibilité ; e2e du simulateur ouvert en `file://` depuis le ZIP extrait.
- Statut : Abandonné (D-021, 2026-12-15) : la copie hors ligne est supprimée.

### X-04 — Exploitation
- Objectif : sauvegardes testées (restauration), supervision, alertes, journal d'audit administrateur.
- Tests attendus : restauration réussie sur environnement de test, documentée.
- Statut : À faire.
