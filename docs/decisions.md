# Décisions

Format : identifiant — décision — raison — statut (Constaté = déjà présent dans le dépôt ; Proposé = à valider ; Validé = confirmé par Guillaume).

## Choix déjà visibles dans le dépôt (audit du 2026-12-15)

### D-001 — Site 100 % statique, sans framework ni dépendance
- Décision : HTML/CSS/JS vanilla servis tels quels, aucun bundler ni `package.json`.
- Raison probable : simplicité, coût nul, rapidité de chargement, pas de maintenance de dépendances.
- Conséquence : aucune logique serveur possible ; tout ce qui touche à l'argent, aux comptes ou au planning exige un back-end (voir D-010).
- Statut : Constaté.

### D-002 — Hébergement Netlify
- Décision : publication de la racine du dépôt sur Netlify, configuration dans `netlify.toml`.
- Raison probable : offre gratuite, HTTPS automatique, Netlify Forms intégré.
- Point d'attention : Netlify Inc. est établi aux États-Unis (transfert hors UE à documenter dans la politique de confidentialité).
- Statut : Constaté.

### D-003 — Formulaires via Netlify Forms
- Décision : demandes de rappel et de devis envoyées à Netlify Forms (`fetch` POST sur `/`), anti-spam par honeypot `bot-field` uniquement.
- Point d'attention : données personnelles (nom, téléphone, commune, message) stockées chez Netlify ; validation côté navigateur seulement.
- Statut : Constaté.

### D-004 — Tarifs codés côté client dans `services.js`
- Décision : `window.ITPRO68_DATA` est la « source de vérité » des tarifs, frais de trajet et règles d'incompatibilité.
- Point d'attention : acceptable tant que le prix affiché est une estimation « à confirmer ». Incompatible avec un paiement en ligne (règle « recalcul serveur »).
- Statut : Constaté.

### D-005 — CSP stricte avec hash du script inline
- Décision : `script-src 'self'` + un seul hash sha256 pour le script inline de thème présent sur les 22 pages (vérifié identique), `frame-ancestors 'none'`, `object-src 'none'`.
- Raison : bloquer l'injection de scripts.
- Statut : Constaté. Toute modification du script inline impose de recalculer le hash.

### D-006 — Aucune insertion HTML dynamique
- Décision : aucun `innerHTML`, `eval`, `new Function`, `document.write` dans les scripts (vérifié) ; le DOM est construit via `textContent` / API DOM.
- Raison : prévenir le XSS.
- Statut : Constaté. À garder comme règle de lint (S-01).

### D-007 — Devis PDF généré dans le navigateur
- Décision : `simulateur.js` produit un PDF vectoriel (WinAnsi) côté client, sans bibliothèque.
- Statut : Constaté. Ce document reste une estimation, pas une pièce comptable.

### D-008 — Prise de rendez-vous déléguée à Google Agenda
- Décision : lien de réservation `calendar.app.google` (configuré dans `services.js`).
- Point d'attention : pas de contrôle des conflits ni des temps de trajet côté ITPRO.
- Statut : Constaté.

### D-009 — Mode hors ligne par service worker « réseau d'abord »
- Décision : `hors-ligne.js` ne sert le cache qu'en cas d'échec réseau, sur une liste blanche de fichiers publics, après action du visiteur.
- Statut : Constaté.

### D-011 — Régime fiscal : franchise en base de TVA
- Décision : « TVA non applicable, art. 293 B du CGI » affiché. Entrepreneur individuel (SIRET 109 602 565 00011).
- Conséquence : factures HT = TTC avec la mention obligatoire ; à prévoir dans le moteur de facturation (et gérer un éventuel dépassement de seuil).
- Statut : Constaté.

## Décisions prises pendant la phase 0

### D-014 — Site public isolé dans `site/`
- Décision : tous les fichiers servis sont déplacés dans `site/` ; `netlify.toml` déclare `publish = "site"` et la commande de build `node scripts/verifier-publication.mjs`.
- Raison : Netlify publiait la racine du dépôt ; sans cela, CLAUDE.md, docs/ (dont l'audit des failles), tests et package.json seraient devenus publics.
- Conséquence : URL publiques inchangées. Le build refuse la mise en ligne si un fichier privé, un script inline hors CSP, un lien local cassé ou une redirection invalide est détecté.
- Point à vérifier : aucun réglage « Publish directory » dans l'interface Netlify ne doit contredire netlify.toml (le fichier a priorité).
- Statut : Validé (« fais au mieux », 2026-12-15).

### D-015 — Outillage qualité
- Décision : npm + ESLint (règles anti-`innerHTML`/`eval`) + html-validate + Vitest + Playwright + axe-core ; CI GitHub Actions ; gitleaks.
- Raison : outils standards, sans dépendance d'exécution côté site.
- Statut : Validé (« fais au mieux », 2026-12-15).

### D-016 — Durées de conservation (proposition par défaut)
- Décision : demande sans suite 3 ans après le dernier contact ; copie Netlify Forms 3 mois maximum ; client 3 ans après la dernière intervention ; pièces comptables 10 ans.
- Raison : alignées sur les recommandations de la CNIL (prospection : 3 ans) et l'article L123-22 du Code de commerce ; 3 mois chez Netlify limite le transfert hors UE.
- Statut : Validé (Guillaume, 2026-12-15).

### D-017 — Source unique des tarifs dans `partage/`
- Décision : catalogue, communes et calcul vivent dans `partage/` ; le site reçoit des copies générées, le serveur importe l'original. Le build Netlify refuse une copie périmée.
- Raison : garantir que le prix payé (serveur) est exactement le prix affiché (simulateur), sans double saisie.
- Statut : Validé (« fais au mieux », 2026-12-15). Remplace D-004.

### D-018 — Authentification des clients
- Décision : e-mail + mot de passe (Argon2id), sans lien magique pour l'instant ; mot de passe d'au moins 10 caractères, phrases encouragées, pas de règles de composition (recommandation NIST/ANSSI) ; session de 30 jours.
- Envoi d'e-mails : par SMTP, fournisseur interchangeable (`SMTP_URL`). **Proposé : Brevo** (société française, hébergement UE, offre gratuite suffisante). À confirmer.
- Statut : Validé (« fais au mieux », 2026-12-15) sauf choix du fournisseur d'e-mails (Proposé).

### D-019 — Point d'entrée `serveur.js` pour le webhook Mollie
- Décision : l'application démarre par `node serveur.js` (et non `node build`). Ce mini-serveur marque uniquement `POST /webhooks/mollie` d'un type de contenu dédié avant de passer la main à SvelteKit.
- Raison : SvelteKit refuse tout POST de formulaire sans Origin (protection CSRF), sans exemption par route ; désactiver la protection globalement serait dangereux. La route ne fait aucune confiance au contenu.
- Statut : Validé (« fais au mieux », 2026-12-15). **Contournement retiré par D-020** (2026-12-15) : les webhooks Stripe sont en JSON, non visés par le contrôle CSRF ; `serveur.js` reste le point d'entrée, sans traitement particulier.

## Décisions validées après l'audit

### D-010 — Stack back-end, base de données et hébergement
- Besoin : espace client, paiement, CRM/facturation, planning.
- Décision : application dans `app/` : SvelteKit (TypeScript, rendu serveur, formulaires fonctionnant sans JavaScript, protection CSRF intégrée) avec l'adaptateur Node ; PostgreSQL 16 via `pg` ; migrations SQL versionnées et réversibles avec node-pg-migrate ; Argon2id via `@node-rs/argon2`. Hébergement UE (Scaleway ou Clever Cloud, choisi au déploiement : l'application ne dépend que de variables d'environnement). Le site vitrine reste sur Netlify.
- Raisons : réutilise `tarifs.js` et l'outillage actuel ; rendu serveur accessible aux seniors même sans JavaScript ; PostgreSQL apporte transactions et contraintes (numérotation sans trou, anti double réservation) ; hébergement UE évite le transfert hors UE des données clients et factures.
- Statut : Validé (Guillaume, 2026-12-15).

### D-012 — Fournisseur de paiement (Stripe Checkout ou Mollie)
- Décision : Mollie (société européenne ; carte, virement, Wero sur page hébergée). Aucun numéro de carte ne transite par ITPRO.
- Point technique : un webhook Mollie ne contient que l'identifiant du paiement et n'est pas signé ; l'authenticité est garantie en relisant le paiement par l'API Mollie avec la clé secrète (jamais en faisant confiance au contenu reçu), plus un identifiant de session imprévisible dans l'URL du webhook. Idempotence par identifiant de paiement et transition d'état.
- Statut : Validé (Guillaume, 2026-12-15). **Remplacé par D-020** (Stripe), le 2026-12-15.

### D-013 — Calcul des temps de trajet et synchronisation d'agenda
- Décision : OpenRouteService avec repli sur l'estimation actuelle ; flux ICS en lecture seule vers l'agenda de Guillaume.
- Statut : Validé (Guillaume, 2026-12-15).

### D-020 — Stripe remplace Mollie (Payments + Invoicing, sans Connect ni Tax)
- Demande : Guillaume, 2026-12-15 (produits demandés : Payments, Connect, Invoicing, Tax).
- Décisions confirmées : Stripe **remplace** Mollie (un seul prestataire) ; **pas de Connect** (ITPRO68 n'encaisse pour personne d'autre) ; **pas de Stripe Tax** : franchise en base de TVA, mention « TVA non applicable, art. 293 B du CGI » sur chaque facture.
- Paiement : Checkout Sessions, page hébergée par Stripe (aucune donnée de carte chez ITPRO). Montant recalculé par `calculerDevisServeur` puis envoyé en `price_data` (centimes, EUR) ; le prix du client est ignoré. Ne jamais passer `payment_method_types` (moyens de paiement réglés dans le tableau de bord). SDK Node `stripe` officiel, `new Stripe(clé)` par instance, version d'API figée.
- Webhook : signature `Stripe-Signature` vérifiée sur le corps brut avec `STRIPE_WEBHOOK_SECRET` ; idempotence par identifiant d'événement (`evt_…`, contrainte UNIQUE) et transition d'état sous verrou. Événements traités : `checkout.session.completed` et `checkout.session.async_payment_succeeded` (si `payment_status` ≠ `unpaid`), `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`. La page de retour n'est jamais la source de vérité. Le corps JSON n'est pas visé par le contrôle CSRF de SvelteKit : le contournement de `serveur.js` (D-019) devient inutile et sera retiré.
- Factures : Stripe Invoicing via `invoice_creation` sur la session Checkout (facture finalisée = immuable ; correction = avoir, « credit note »). Numérotation séquentielle au niveau du compte, préfixe à fixer dans le tableau de bord. Mentions obligatoires (SIRET, adresse, mention 293 B) en pied de facture. Nom et adresse du client collectés par Checkout (`billing_address_collection: required`). Reste à vérifier pour F-04 : conformité à la facturation électronique française (réception sept. 2026, émission micro-entreprises sept. 2027).
- Clés : clé secrète **restreinte** (`rk_test_…` puis `rk_live_…`, droits minimaux : Checkout Sessions, Invoices, Credit notes, Refunds en écriture ; Events en lecture) et secret de webhook, en variables d'environnement uniquement (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`). La clé publiable n'est pas nécessaire avec la page hébergée. Bacs à sable Stripe séparés pour le développement et la CI.
- CSP de l'application : `form-action` et redirection externe vers `https://checkout.stripe.com`.
- Planificateur Stripe (`stripe tools plan`, 2026-12-15, guide accepté) : parcours « Stripe seul → navigateur → pas de biens numériques → Checkout hébergé » (`checkout_type: hosted`, `origin_context: web`) ; modèle « one-time-payment-with-checkout ». Écart assumé : pas de Product/Price créés d'avance, car nos prix sont calculés à chaque devis (`price_data` en ligne). Les factures passent par `invoice_creation` de Checkout plutôt que par les factures hébergées envoyées (branche « send invoices » non retenue : le client paie en réservant).
- Exigences de production retenues du plan : clé d'idempotence stable par opération (paramètres identiques à chaque nouvel essai) ; enregistrer l'opération avant l'appel et chaque identifiant Stripe dès réception ; au webhook, relire l'objet chez Stripe par son identifiant (ne pas stocker le contenu de l'événement), vérifier référence et montant, marquer l'événement traité dans la même transaction, répondre en erreur si la commande n'est pas encore prête (Stripe réessaie) ; transition d'état par compare-and-set, sans trier par `event.created`. Tests : requête rejouée, rejeu après succès, webhook en double, webhook ancien après un récent, webhook arrivé avant l'enregistrement.
- Réalisation (P-04, 2026-12-15) : SDK `stripe` 23.3.0 (API 2026-11-18.endive). Vérifié contre l'API réelle : paramètres acceptés, page servie par `https://checkout.stripe.com`, même session renvoyée pour une même clé d'idempotence, facture avec la mention 293 B. Constat : le SDK Node ne passe pas par un proxy HTTP d'environnement ; sans incidence chez l'hébergeur (accès direct à Stripe).
- Statut : Validé (Guillaume, 2026-12-15) ; réalisé en P-04.

### D-021 — Suppression de la copie hors ligne ; 30 fiches pratiques
- Demande : Guillaume, 2026-12-15 (« le site hors ligne on s'en fout, supprime, mais fais plus de fiches »).
- Décision : retrait du ZIP téléchargeable et de l'option « Garder une copie dans ce navigateur ». Le ZIP était une copie manuelle déjà périmée (simulateur, textes, politique de confidentialité absente). `site/hors-ligne.js` reste publié à la même adresse, réduit à un service worker qui efface la copie enregistrée et se désinstalle chez les visiteurs qui l'avaient activée ; le supprimer pas avant plusieurs mois.
- Fiches : 10 nouvelles (21 à 30 : mises à jour, Bluetooth, batterie, publicités, code reçu par SMS, application disparue, pièce jointe, clé USB, capture d'écran, photos du téléphone), ajoutées après les 20 existantes pour garder les renvois « fiche 12 », « fiche 19 » justes. Les deux PDF (60 et 30 pages) sont régénérés depuis la page par `npm run pdf:fiches`.
- Statut : Validé (Guillaume, 2026-12-15).

### D-022 — Hébergement sur Cloudflare (Worker) ; formulaires par e-mail via Brevo
- Contexte : 2026-12-15, l'offre gratuite Netlify bloque toute publication (« account credit usage exceeded ») jusqu'au 13 janvier 2027. Guillaume choisit de migrer (« crée le compte Cloudflare »).
- Décision : Cloudflare, gratuit pour un usage commercial : un Worker « site » avec ressources statiques (formule recommandée par Cloudflare, créée par Guillaume), relié au dépôt GitHub par Workers Builds (publication automatique à chaque fusion dans `main` : `npm run build:cloudflare` puis `npx wrangler deploy`, configuration `wrangler.jsonc`, sortie `dist-cloudflare/`). `netlify.toml` reste la source unique des règles, converties par `scripts/generer-cloudflare.mjs` ; un test garantit que la CSP est identique et qu'aucune redirection ne boucle (Cloudflare sert `/page` pour `page.html`).
- Formulaires : Netlify Forms remplacé par le Worker (`worker/formulaires.js`, POST `/envoyer`, seule adresse qui passe par le code : `run_worker_first`) : contrôle d'origine, type de contenu, taille, liste blanche des champs, objet fixé côté serveur, champ piège, aucune donnée personnelle journalisée ; transmission à Guillaume par l'API transactionnelle de Brevo (D-018), sans stockage chez l'hébergeur. Sans JavaScript, renvoi vers `merci.html`.
- Données personnelles : politique de confidentialité et mentions légales mises à jour (Cloudflare, Inc. pour l'hébergement ; Brevo pour l'envoi). À faire par Guillaume : vérifier l'adresse postale de l'hébergeur et accepter les accords de traitement des données de Cloudflare et de Brevo dans leurs tableaux de bord.
- Limite constatée : depuis cette session cloud, l'envoi direct de fichiers à Cloudflare échoue (le proxy remplace le jeton d'envoi temporaire) ; d'où la liaison GitHub, plus simple de toute façon.
- Statut : Hébergement validé (Guillaume, 2026-12-15). Brevo : proposé, en attente de création du compte.

### D-023 — Direction artistique sobre : 20 signes « faits par une IA » interdits
- Demande : Guillaume, 2026-12-16. Périmètre : tout le site, fiches pratiques en premier. Pas de lien Figma fourni : la direction artistique existante (palette, police système, composants) sert de référence.
- Retiré : 116 surtitres au-dessus des titres (les informations chiffrées deviennent une ligne de texte sous le titre, `p.fait`), pastilles, halo en dégradé sous les en-têtes, lueur colorée des boutons, bordures colorées à gauche, icônes en pastille, tuiles et cartes de contenu (un simple filet les sépare ; la boîte reste pour les offres à choisir et le récapitulatif), grille de trois blocs identiques pour les textes (lignes titre / texte), puces « • » ornementales (séparateurs du pied de page, des étiquettes et des titres), flèches « → » dans les libellés de boutons, mots « simple » et « vrai » (textes, données structurées, quiz), numéros zéro-remplis devant les fiches, cercles numérotés des étapes.
- Conservé : flèches entre les pictogrammes d'une fiche (enchaînement d'étapes), numéros de fiches et d'étapes (renvoyés dans les textes), « Mode simplifié » (réglage d'accessibilité), liste « ✓ », onglets, filtres et boutons d'option.
- Vérifié (Playwright, 1440x900 et 390x844) : aucun débordement horizontal, aucune animation, aucune bordure à gauche, aucun halo ; 234 tests e2e dont axe WCAG 2.2 AA clair et sombre.
- Reste à faire si Guillaume fournit la maquette : comparer à la maquette Figma (grille, espacements), et décider si les cartes d'offres (packs) doivent perdre leur boîte.
- Statut : Validé (Guillaume, 2026-12-16).

### D-024 — Formulaires fiables : accusé de réception, file d'attente, limites
- Demande : Guillaume, 2026-12-16 (points 2 et 3 des améliorations Brevo).
- Accusé de réception : un e-mail automatique au client quand il laisse une adresse valide dans une demande de devis ou de rendez-vous (pas pour le rappel par téléphone). Texte entièrement fixe (objet, coordonnées issues de `partage/catalogue.json`, mention 293 B, lien vers la politique de confidentialité) : il ne recopie aucun champ saisi, sinon n'importe qui pourrait faire envoyer par ITPRO68 un message de son choix à un tiers (audit du 2026-12-16). Adresse de réponse = Guillaume. Un seul accusé par boîte (casse et sous-adresse « +… » ignorées) et par 6 heures, 30 accusés par heure au total, aucun accusé si KV est indisponible. Son échec n'empêche jamais la transmission à Guillaume.
- File d'attente : si Brevo refuse ou ne répond pas, la demande est gardée dans KV (`FILE`) avec l'accusé prévu, le visiteur reçoit une réponse de succès (202), et un déclencheur planifié renvoie la file toutes les 15 minutes (20 demandes au plus par passage). Conservation 7 jours au plus (donnée personnelle : mentionnée dans la politique de confidentialité). Un message d'erreur est journalisé après 2 h d'échecs (sans donnée personnelle), visible dans les journaux du Worker. Sans espace KV ou sans secrets, le comportement précédent est gardé (502 ou 503 visibles) : on ne promet pas une transmission qu'on ne peut pas garantir.
- Limite constatée : si Brevo est en panne, l'alerte ne peut pas passer par Brevo ; la file se vide d'elle-même au retour du service, et la demande disparaît si la panne dépasse 7 jours. Surveillance manuelle possible dans le tableau de bord Cloudflare (Storage & Databases, KV).
- Limite d'abus : 10 demandes par heure et par adresse IP (429 au-delà), compteurs approximatifs dans KV. Si KV est indisponible (quota d'écritures de la formule gratuite atteint, panne), la demande passe quand même : un formulaire bloqué coûterait plus qu'un abus ponctuel. Un anti-robot Cloudflare Turnstile reste possible mais demande de créer un widget (clé de site) et d'ouvrir la CSP à `challenges.cloudflare.com` : non fait.
- Ordre de reprise (2026-12-22) : toute la file est lue et les demandes passent à tour de rôle, 20 par passage : d'abord celles jamais reprises, puis celles dont le dernier essai est le plus ancien (date gardée dans les métadonnées KV) ; à égalité, la plus ancienne demande. Avant, vingt demandes refusées en permanence occupaient chaque passage : les suivantes n'étaient ni renvoyées ni signalées par l'alerte D-031. Un envoi auquel Brevo ne répond pas est abandonné, au lieu de figer le formulaire du visiteur ou le passage : au bout de 10 secondes au dépôt (la page n'en attend que 15), de 30 secondes à la reprise. S'il avait quand même abouti, Guillaume reçoit la demande en double.
- Message au visiteur (2026-12-22) : une réponse 202 s'annonce « enregistrée, mais pas encore transmise », jamais « transmise ». Si le script de la page n'a pas pris l'envoi en charge, le Worker renvoie vers `merci.html#en-attente`, qui affiche ce même état.
- Liens WhatsApp (2026-12-22) : une adresse `wa.me` part chez un tiers et reste dans l'historique du navigateur. Celle du simulateur ne contient plus que la commune, l'estimation, le créneau et les prestations ; le bouton « Copier le récapitulatif » permet de coller le reste dans la conversation. Le lien de réponse placé dans l'e-mail de Guillaume perd le nom du client et garde son numéro, qui est l'adresse même de la conversation.
- Statut : Validé (Guillaume, 2026-12-16) ; précisions du 2026-12-22 demandées par Guillaume ; Turnstile : voir D-030.
### D-027 — Croissance : pack déménagement numérique et démarchage
- Demande : Guillaume, 2026-12-16 (idées 1, 2, 3 des pistes de croissance).
- Pack « Déménagement Numérique » (particuliers) : 89 € (ajustable), ajouté au catalogue et au simulateur. Prestation ponctuelle : rebrancher box, Wi-Fi, imprimante, télé et appareils après un déménagement. Saisonnier (printemps/été), à proposer aux agences immobilières.
- Démarchage (hors site, document interne `docs/demarchage.md`) : modèles de courriel pour les mairies / CCAS / clubs seniors (ateliers collectifs financés, tarif au forfait par groupe) et pour les commerces qui vendent du matériel sans l'installer (partenariat, flux de clients). Pas de code ; outil commercial pour Guillaume.
- Statut : Pack validé et affiché (Guillaume, 2026-12-16) ; prix 89 € à confirmer.

### D-025 — Club ITPRO68 : abonnement mensuel particuliers (affichage)
- Demande : Guillaume, 2026-12-16. Prix : 19 €/mois, remise membre −30 %, déplacement offert.
- Fait (affichage) : `config.club` (`monthlyPrice`, `memberDiscount`), section « Club ITPRO68 » sur l'accueil, ligne « Prix membre » informative dans le simulateur (total des prestations × 0,70 ; masquée si aucun pack, sur devis ou commune manquante). N'affecte pas le devis réel.
- Reste : prélèvement mensuel Stripe (subscriptions), espace membre, conditions (sans engagement, rétractation 14 jours).
- Statut : Affichage validé (Guillaume, 2026-12-16) ; facturation automatique à décider.

### D-026 — Cours particuliers et infogérance entreprise (affichage)
- Cours (particuliers) : « Cours particulier à domicile (1 h) » 40 € et « Carnet de 5 cours » 170 €, au catalogue et au simulateur (groupe « Apprendre à utiliser mes appareils »). Prestation ponctuelle, déplacement inclus.
- Infogérance (pro) : abonnement mensuel, Essentiel 59 €/mois et Sérénité 119 €/mois ; `config.infogerance` + section sur la page Entreprises. Récurrent : affiché en section, pas dans le simulateur ; activation manuelle après un bilan de parc.
- Reste : prélèvement Stripe commun au Club (D-025).
- Statut : Affichage validé (Guillaume, 2026-12-16).

### Note de fusion (2026-12-16)
- Les PR 8 (Club) et 9 (cours/infogérance), parties de `main` avant la PR 10, entraient en conflit après fusion de la 10 (catalogue, services.js généré, simulateur, docs). Regroupées proprement sur une branche unique au-dessus de `main`, avec les PR 8 et 9 fermées sans fusion. Décisions D-025 et D-026 inchangées sur le fond.

### D-028 — Domaine itpro68.com
- Demande : Guillaume a acheté `itpro68.com` chez Cloudflare (2026-12-16) à la place de `itpro68.fr`, qui n'a jamais été relié au site (le plan du site, les adresses canoniques et les données structurées pointaient vers un domaine qui ne répondait pas).
- Fait : toutes les références `itpro68.fr` remplacées par `itpro68.com` (site, PDF des fiches régénérés, catalogue, application : `espace.itpro68.com`, `repondre@itpro68.com`, tests, docs). Domaine personnalisé `itpro68.com` et `www.itpro68.com` déclaré dans `wrangler.jsonc` (créé au déploiement par Workers Builds).
- `www.itpro68.com` : redirection 301 vers `https://itpro68.com` par une règle de redirection de la zone Cloudflare (hors dépôt, car les ressources statiques ne voient pas le nom d'hôte).
- Reste : déclarer le domaine dans Google Search Console et sur la fiche Google ; adresse e-mail sur le domaine (Cloudflare Email Routing et validation du domaine dans Brevo) ; l'adresse `site.guigui68870.workers.dev` reste en service (pages canoniques vers itpro68.com).
- Statut : Validé (achat par Guillaume, 2026-12-16).

### D-029 — Adresse contact@itpro68.com et envoi des e-mails du site
- Cloudflare Email Routing sur la zone itpro68.com : `contact@itpro68.com` est transféré vers la boîte Gmail de Guillaume (enregistrements MX, SPF et DKIM de Cloudflare créés par l'activation).
- Brevo : domaine itpro68.com authentifié (enregistrements `brevo-code`, DKIM `brevo1`/`brevo2._domainkey`, DMARC `p=none`, ajoutés par Brevo dans la zone).
- Secrets du Worker « site » : `EMAIL_EXPEDITEUR` = `contact@itpro68.com` ; `EMAIL_DESTINATAIRE` = boîte Gmail de Guillaume (l'adresse guillaume@kienlen.com ne recevait pas les envois Brevo : expéditeur non validé). Envoi et accusé de réception vérifiés le 2026-12-16.
- Zone itpro68.com : « Always Use HTTPS » activé ; injection automatique de Cloudflare Web Analytics désactivée (le script était bloqué par la CSP et provoquait une erreur sur chaque page) ; redirection 301 www → itpro68.com (D-028).
- Reste : passer DMARC de `p=none` à `quarantine` après quelques semaines sans rejet. Fait : contact@itpro68.com affichée sur tout le site à la place de guillaume@kienlen.com.
- Statut : Validé (Guillaume, 2026-12-16).

### D-030 — Anti-robot Cloudflare Turnstile sur les formulaires
- Pourquoi : le champ piège et la limite par adresse IP n'arrêtent pas un robot qui remplit les formulaires comme un navigateur ; un faux devis coûte un rappel inutile et use le quota Brevo.
- Fait : widget Turnstile « ITPRO68 formulaires » (mode géré, domaines itpro68.com, www.itpro68.com, site.guigui68870.workers.dev). Clé de site publique dans `partage/catalogue.json` (`turnstileSiteKey`). `site/anti-robot.js` charge le script de Cloudflare au premier usage d'un formulaire (rien n'est chargé pour un simple visiteur), affiche le défi seulement si Cloudflare le demande, et réinitialise le jeton après chaque envoi.
- Worker : quand le secret `TURNSTILE_SECRET` existe, chaque demande doit porter un jeton validé par siteverify (succès, action = nom du formulaire, nom d'hôte = celui du site). Jeton absent, refusé ou siteverify injoignable : 403, le site affiche « Envoi non confirmé… appelez Guillaume ». Le champ piège reste traité avant.
- Mise en service en deux temps : fusion et publication d'abord (le site envoie le jeton, le Worker ne l'exige pas encore), puis ajout du secret `TURNSTILE_SECRET` dans Cloudflare, pour ne refuser aucune page restée ouverte.
- CSP : `script-src` et `frame-src` autorisent `https://challenges.cloudflare.com`. Confidentialité : Turnstile mentionné chez Cloudflare (données techniques du navigateur et adresse IP, sans cookie publicitaire).
- Risque accepté : un visiteur dont le navigateur bloque Turnstile ne peut plus envoyer le formulaire en ligne ; le message d'erreur l'invite à appeler.
- 2026-12-22 (audit, phase 9) : si le script de Cloudflare ne répond pas en 10 secondes, le site et le portail renoncent pour cet essai, affichent leur message et rendent le bouton. Un script arrivé en retard sert à l'essai suivant ; un script en échec est redemandé sans recharger la page.
- 2026-12-22 (audit, phase 9) : contrôle obligatoire. Le secret est en place dans Cloudflare depuis la mise en service ; s'il disparaît (rotation, nouvel environnement), les formulaires répondent 503 et le journal nomme le secret manquant, au lieu d'accepter toutes les demandes sans contrôle. Le portail (`worker/espace.js`) le faisait déjà. À savoir : tout environnement de test ou de préproduction doit définir ce secret (clés de test publiques de Turnstile).
- Statut : À valider (Guillaume, demande « Commencer les trois », 2026-12-16).

### D-031 — Alerte « demande bloquée »
- Pourquoi : quand Brevo refuse les envois (clé révoquée, expéditeur non validé, quota), les demandes attendent en file sans que Guillaume le sache ; le message dans les journaux Cloudflare (D-024) n'est lu par personne.
- Fait : au passage du déclencheur planifié, une demande encore en file après 1 h déclenche un e-mail à Guillaume avec son contenu, une seule fois. L'envoi passe par la liaison Cloudflare `ALERTE` (send_email), indépendante de Brevo, vers l'adresse vérifiée d'Email Routing (`EMAIL_DESTINATAIRE`) depuis `EMAIL_EXPEDITEUR` (contact@itpro68.com). Si l'alerte échoue, elle est retentée au passage suivant. La demande continue d'être renvoyée par Brevo comme avant.
- Statut : À valider (Guillaume, 2026-12-16).

### D-032 — Journaux du Worker et reprise de file robuste
- Pourquoi : le Worker écrit déjà ses erreurs en JSON (refus Brevo, anti-robot, demande bloquée), mais sans Workers Logs activé dans `wrangler.jsonc` ces messages ne sont conservés nulle part après coup. Par ailleurs, une seule entrée illisible dans la file KV faisait échouer tout le passage de reprise : les demandes suivantes restaient bloquées jusqu'à son expiration (7 jours).
- Fait : `observability` activé dans `wrangler.jsonc` avec uniquement les journaux écrits par le code (`invocation_logs: false`, traces coupées). Les journaux automatiques de chaque appel contiennent les détails de la requête et pourraient garder l'adresse IP du visiteur : ils restent désactivés, conformément à la règle « aucune donnée personnelle dans les journaux ». Conservation chez Cloudflare : 7 jours. Reprise de file : chaque demande est traitée à part ; une entrée illisible est retirée (elle ne pourrait jamais partir) ; une panne passagère de KV sur une demande la laisse pour le passage suivant sans bloquer les autres. Deux tests unitaires.
- Statut : À valider (Guillaume, 2026-12-17).

### D-033 — Club : déplacement offert jusqu'à 30 km pour les membres (remplace « même au-delà de 15 km »)
- Constat : le Club promettait un « déplacement toujours offert, même au-delà de 15 km », alors que la grille facture 10 € de 16 à 30 km, 15 € de 31 à 50 km, 20 € au-delà, et les tournées du 90 (15 €) et du 67 (20 €). Le « prix membre » du simulateur ignorait en plus tout déplacement.
- Décision (Guillaume, 2026-12-18, option 1) : pour les membres, déplacement offert jusqu'à 30 km autour de Bartenheim (68), tarif normal au-delà et dans les tournées 90 et 67. Les autres clients gardent 15 km offerts. La remise de 30 % ne porte que sur les prestations.
- Fait : `config.club.freeTravelKm = 30` (source unique, `partage/catalogue.json`) ; fonctions `fraisDeplacementMembre` et `prixMembre` dans `partage/tarifs.js` (testées) ; le simulateur affiche le prix membre = prestations −30 % + déplacement membre ; textes de l'accueil (section Club, ligne du simulateur, grille des zones, FAQ et sa copie dans les données structurées) alignés. La phrase « même au-delà de 15 km » est supprimée. Il n'existe pas de page Club séparée : le Club est une section de l'accueil.
- Coût pour ITPRO68 : au plus 10 € de déplacement offert par visite de membre entre 16 et 30 km. Distance estimée par la route (vol d'oiseau × 1,18), comme pour les non-membres.
- Statut : Validé (Guillaume, 2026-12-18).

### D-034 — Page Garantie, témoignages masqués, mention d'assurance
- Page `garantie.html` : reprend la promesse déjà affichée (main-d'œuvre non facturée si le problème convenu n'est pas résolu) et ajoute ses limites. Les limites (ce qui n'est pas couvert, ce qui reste dû : pièces achetées avec accord et déplacements hors zone offerte) sont une proposition à faire valider par Guillaume et, idéalement, par un professionnel du droit de la consommation avant fusion.
- Témoignages : section `#avis` masquée tant que `config.reviews` (catalogue) est vide ; elle n'affiche que des avis réellement saisis (prénom, commune, texte), jamais de note ni de données structurées `aggregateRating` inventées.
- Assurance responsabilité civile professionnelle : `config.assurance` vide ; la mention de la page Garantie reste masquée tant qu'elle n'est pas renseignée. Aucun assureur ni numéro n'est inventé.
- Statut : À valider (Guillaume, 2026-12-18).


### D-035 — Accès client à espace.itpro68.com
- Le Worker sert l’entrée Svelte de `app/espace` sur ce sous-domaine et conserve le site public à sa racine habituelle. Le service Node/PostgreSQL et Stripe restent indépendants.
- Dans ITPRO68 Manager, le propriétaire active chaque fiche après vérification de son adresse. Seuls les libellés, dates, horaires, statuts, modalités, montants et indicateurs de règlement des 100 dernières interventions sont partagés. Aucune note, adresse postale ou signature ne quitte Manager. La copie expire après 90 jours sans synchronisation.
- Les mises à jour sont signées côté serveur par Manager. La clé privée reste dans le coffre de Sites. Pour changer de clé, remplacer la clé publique du Worker et le secret de Manager de façon coordonnée, puis vérifier une synchronisation. Les anciennes publications sont rejetées.
- Cloudflare conserve les copies et sessions dans un Durable Object SQLite de juridiction UE. Code à usage unique envoyé par Brevo après contrôle Turnstile, utilisable pendant 10 minutes dans le navigateur d’origine, cinq essais au plus. Cookie de session sécurisé, 30 minutes. Une désactivation révoque les sessions. Aucun accès activé par défaut.

### D-038 — Prix membre du Club : arrondi entier ; comparateur complet ; Rixheim (audit B1, B2)
- Arrondi : `prixMembre` calculait la remise avec un flottant et `Math.round`, ce qui donnait 115 € au lieu de 116 € pour 165 € à −30 % (115,50 €). Le calcul est désormais entier (remise en dix-millièmes), arrondi à l'euro le plus proche, la moitié vers le haut, sur le total des prestations ; le déplacement n'est jamais remisé. Les cas `null` (aucun pack, sur devis, en attente) sont inchangés. Test avec un oracle entier indépendant sur tous les montants de 1 à 3000 € et toutes les combinaisons de packs. Effet mesuré sur la page particuliers, seule à afficher le prix membre : +1 € pour 12 totaux de prestations (165, 175, 325, 335, 345, 355, 365, 645, 665, 675, 685 et 705 €), soit 92 sélections sur 8 191 ; aucun autre montant ne change.
- Comparateur (accueil, page Entreprises) : il lisait la description sur la carte de la prestation ; les cours, le carnet de cours et le déménagement n'ont pas de carte, d'où une erreur sur 81 des 225 paires ordonnées. Ces trois prestations ont maintenant une `description` dans `partage/catalogue.json` (reprise des textes déjà affichés dans le simulateur, rien d'ajouté) ; `site/parcours.js` utilise la carte si elle existe, sinon cette description. Test navigateur des 225 paires (particuliers) et 100 paires (entreprises).
- Rixheim : le simulateur l'estime à 15 km, donc déplacement 0 €. Les textes qui annonçaient « +10 € » pour Rixheim (page Entreprises, Aide aux démarches, page Mulhouse, sa FAQ et sa copie structurée) sont alignés sur 0 €, et la FAQ de l'accueil la cite parmi les communes à déplacement offert. Aucun tarif modifié. Un test repère, phrase par phrase, toute commune à déplacement offert associée à 10 €, y compris dans une liste entre parenthèses.
- Statut : Appliqué (audit 2026-12-18). Arrondis validés par Guillaume (2026-12-22) : +1 € pour 12 totaux de prestations (165 → 116, 175 → 123, 325 → 228, 335 → 235, 345 → 242, 355 → 249, 365 → 256, 645 → 452, 665 → 466, 675 → 473, 685 → 480, 705 → 494). Les contradictions suivantes restent à trancher par Guillaume (aucun prix changé) : cours « déplacement inclus » (D-026) alors que le simulateur ajoute 10 € à Mulhouse ; étendue de « l'assistance incluse » du Club face au pack à distance de 35 € affiché 25 € pour les membres ; règlement après l'intervention face au carnet « payé d'avance » ; seuil de 750 € des offres entreprises (plancher « à partir de », pas un plafond) ; parrainage.

### D-039 — Ancres, menu mobile sans script et vérification de publication (audit B3)
- Constat : les menus mobiles de `garantie.html` et `confidentialite.html` (copiés d'une page de ville) visaient `#exemples-locaux` et `#faq-ville`, absents de ces pages ; `scripts/verifier-publication.mjs` ignorait les fragments. Sans script, le bouton « Menu » était masqué (`@media (scripting: none)`) et aucune navigation n'était disponible sur mobile.
- Fait : menus corrigés (`index.html#prestations`, `index.html#faq`). Le vérificateur analyse désormais chaque page (sans dépendance) et refuse : ancre absente (même page, autre page, lien absolu vers itpro68.com), identifiant dupliqué, référence ARIA (`aria-controls`, `aria-labelledby`, `aria-describedby`…) ou `label for` vers un identifiant absent. Tests négatifs pour chaque cas.
- « Menu » est un lien vers `#mobile-drawer`, affiché par `:target` sans script ou si `app.js` ne se charge pas ; le script en fait un bouton à bascule (`role="button"`, `aria-expanded`, Entrée, Espace, Échap). Tests clavier sur 5 pages, test sans script, test d'une adresse 404 imbriquée (styles et liens absolus), `hors-ligne.js` toujours publié.
- Statut : Appliqué (audit 2026-12-18).

### D-040 — Textes légaux, mention de TVA et données personnelles (lot 3)
- Demande : Guillaume, 2026-12-22, avec ses données validées (statut, adresse, SIREN, SIRET, code APE, mention de TVA, hébergeur). Rien d'autre n'est inventé : une donnée absente s'affiche « [À COMPLÉTER] ».
- Source unique : ces données sont dans `config` de `partage/catalogue.json`. `npm run generer` les recopie dans chaque élément `data-config` des pages, et le build échoue si une page est périmée. Le simulateur (PDF et impression), l'accusé de réception, l'application et l'espace client lisent la même valeur.
- Mention de TVA : « TVA non applicable, art. 293 B du CGI » remplace les cinq rédactions qui coexistaient. L'article L. 223-3 du code des impositions sur les biens et services prend le relais le 1er janvier 2027. Après confirmation des impôts ou d'Indy : modifier `mentionTva` et la valeur attendue dans `tests/unit/mentions-legales.test.js`, puis lancer `npm run generer`.
- Page `conditions.html` : aucune page de conditions n'existait. Elle ne reprend que les règles commerciales déjà publiées sur le site et la loi. L'information sur la rétractation, le formulaire et l'encadré des garanties légales sont les annexes officielles aux articles R. 221-3, R. 221-1 et D. 211-2 du code de la consommation ; un test les compare mot pour mot à `tests/unit/textes-officiels.json`.
- Conséquence sur l'activité : pour un contrat conclu au domicile du client, l'article L. 221-10 interdit tout paiement pendant sept jours, sauf réparation urgente demandée expressément. Pour un devis accepté avant la visite, une confirmation écrite avec le formulaire de rétractation est due avant de commencer (article L. 221-13), et une intervention avant quatorze jours demande un accord exprès (article L. 221-25).
- À fournir par Guillaume : médiateur (`mediateurNom`, `mediateurSite`, `mediateurAdresse`), durée réglée pour le journal d'envoi de Brevo (`dureeJournalBrevo`), numéro de téléphone de l'hébergeur (demandé par l'article 1-1 de la loi du 21 juin 2004, absent des données validées).
- À trancher par Guillaume, donc absent des textes : qui paie le retour d'un matériel après rétractation, date d'effet d'un arrêt du Club, contradictions listées en D-038.
- Code APE : la nomenclature change au 1er janvier 2027 ; `codeApe` sera à mettre à jour avec le nouveau code attribué par l'Insee.
- Statut : À valider par Guillaume (pull request) ; relecture par un professionnel du droit conseillée.

### D-041 — Espace client : dates, retour de Mail, iPhone et en-têtes (lot 2B)
- Demande : Guillaume, 2026-12-22.
- Connexion sur iPhone : depuis la mise en service du portail (#33), la page était servie avec `Referrer-Policy: no-referrer`. Safari suit la norme Fetch et envoie alors `Origin: null` avec la demande de code, que le contrôle d'origine du Worker refuse : aucun code ne partait. Constaté avec le moteur WebKit (WebKitGTK 2.52) sur le code en ligne ; Chromium n'applique pas cette règle, d'où des essais réussis sur ordinateur. Valeur retenue : `same-origin`, qui n'envoie toujours rien aux autres sites. Le Worker continue de refuser `Origin: null`. Les tests de navigateur reproduisent la règle de Safari.
- Dates : à la lecture d'un dossier, une date ou une heure absente ou impossible devient vide (`worker/espace.js`). Sans date, la page affiche « Date à préciser » ; sans heure, elle affiche le jour seul. Une publication du Manager n'est pas refusée pour autant : le client voit le reste de son dossier.
- Retour de Mail : Safari peut recharger l'onglet pendant que le client lit son code. La page demande alors au serveur si un code est attendu dans ce navigateur. La réponse dépend de la seule présence du cookie `__Host-itpro-defi` (HttpOnly, 10 minutes) : elle est donc identique pour une adresse inconnue. Rien n'est écrit dans le stockage du navigateur, et l'adresse saisie n'est plus affichée après un rechargement.
- Fin de session : le message apparaît quand l'adresse `/compte` est ouverte sans session valable, ce qui est le cas d'un dossier resté ouvert dans un onglet. Il n'apparaît pas à la déconnexion, sauf si le client revient ensuite en arrière jusqu'à une ancienne page `/compte`. La durée restante est calculée par le serveur (`remaining`) : un téléphone dont l'horloge avance ne ferme plus le dossier dès son ouverture.
- Installation : manifeste propre au portail (`app/espace/public/manifest.webmanifest`) avec les icônes du site. Ni service worker ni copie hors ligne (D-021) : aucun dossier n'est gardé sur l'appareil.
- En-têtes : `_headers` ne s'applique pas aux réponses que le Worker écrit lui-même. Les constantes `PRIVE` et `SANS_PAGE` de `worker/espace.js` reprennent donc les valeurs de sécurité de `netlify.toml`, et un test les compare. Seule `Referrer-Policy` est différente (voir plus haut).
- Indexation : le `robots.txt` du portail autorise maintenant la lecture. Google n'applique `noindex` qu'à une page qu'il a le droit de lire ; or le site public mène au portail, dont l'adresse pouvait donc apparaître dans les résultats. Toute adresse du Worker autre que itpro68.com et www.itpro68.com porte `X-Robots-Tag: noindex, nofollow`.
- Statut : À valider par Guillaume (pull request).

### D-042 — Une seule adresse par page, sans « .html »
- Demande : Guillaume, 2026-12-23.
- Constat (mesuré en ligne le 2026-12-23) : Cloudflare sert une page sans extension (`/pro`) et redirige `/pro.html` vers elle par un code 307, temporaire. Or les liens du site, le plan du site, l'adresse de référence (`canonical`), l'adresse de partage (`og:url`) et les données structurées donnaient tous la forme en « .html ». Chaque clic passait donc par une redirection, et chaque page désignait à Google une adresse redirigée.
- Décision : une page a une seule adresse, celle que Cloudflare sert directement : `/` pour `index.html`, `/pro` pour `pro.html`. Elle est la même dans les pages, le plan du site, les liens fabriqués par `fiches.js` et `parcours.js`, le Worker (`/merci`) et l'application. Les liens internes partent de la racine (`/pro#packs-pro`, `/#simulateur`).
- Redirections : `netlify.toml` ne garde que les adresses courtes. `scripts/generer-cloudflare.mjs` ajoute une redirection 301 de `/page.html` vers `/page` pour chaque page de `site/`, sauf la page d'erreur : Cloudflare applique ces règles avant sa redirection 307. Les anciennes adresses, déjà diffusées ou indexées, restent donc valables, avec leurs paramètres : une étape depuis `https://itpro68.com`, une de plus depuis `www` ou `http`, que la zone Cloudflare ramène d'abord au domaine. Les règles `/pro` vers `/pro.html` et `/premiere-visite` vers `/premiere-visite.html` sont retirées : elles auraient formé une boucle avec les nouvelles.
- Conséquence corrigée : dans la fenêtre des mentions légales, un lien vers une section de la page ouverte (`/conditions#retractation` sur `/conditions`, `/garantie#mediation` sur `/garantie`) ne recharge plus la page. La fenêtre se ferme donc au clic pour montrer la section (`site/app.js`).
- Retour arrière : possible sans boucle, même pour un navigateur qui a gardé une redirection 301 en mémoire, puisque Cloudflare sert `/page` dans les deux versions.
- Contrôles : `tests/unit/urls-propres.test.js` (adresses, ancres, plan du site, données structurées qui décrivent bien leur page, domaine toujours écrit `https://itpro68.com`), `tests/unit/generer-cloudflare.test.js` (redirections permanentes, en une étape, vers une page servie directement), `tests/e2e/urls-propres.spec.js` (tous les liens internes). `scripts/serveur-local.mjs` applique les mêmes redirections que la version publiée.
- Statut : À valider par Guillaume (pull request).

### D-043 — Référencement : nom du site et pages de prestation
- Demande : Guillaume, 2026-12-24.
- Constat : les pages publiques avaient déjà un titre, une description, une adresse de référence et des données structurées. Deux manques : le nom du site donné à Google était une phrase (« ITPRO68 — Dépannage informatique à domicile & Entreprises… »), et trois prestations du catalogue n'avaient aucune page.
- Nom du site : `WebSite.name` vaut `ITPRO68`, comme `og:site_name`, avec `itpro68.com` en autre nom ([consignes de Google](https://developers.google.com/search/docs/appearance/site-names?hl=fr)).
- Pages ajoutées : `/cours-informatique-domicile`, `/depannage-informatique-distance`, `/installation-ordinateur-neuf`. Prix, contenu des forfaits et conditions viennent du catalogue et des pages existantes. Aucun avis, chiffre ou engagement nouveau.
- Écarté : créer une page par commune voisine avec le même texte. Google peut traiter ces pages comme des pages satellites et pénaliser le site.
- Contrôles : `tests/unit/referencement.test.js` (titres et descriptions uniques, un seul H1, prix annoncés égaux au catalogue, questions annoncées visibles sur la page).
- Reste à faire par Guillaume : Search Console, lien du site sur la fiche Google, demandes d'avis à ses clients.
- Statut : À valider par Guillaume.

### D-044 — Création de sites internet : page de prestation
- Demande : Guillaume, 2026-12-28.
- Constat : le site ne présentait que le dépannage et l'installation. La création de sites n'avait ni page ni lien.
- Page ajoutée : `/creation-site-internet`, pour les entreprises, les associations et les communes. Liens : menus et encart de l'accueil, « Prestations détaillées », menus de la page Entreprises et ligne « Sur devis » sous les packs.
- Aucun prix affiché : il dépend du nombre de pages et de ce que le site doit faire. Le devis sépare la création, l'hébergement et la gestion.
- Engagements écrits sur la page, à confirmer par Guillaume : le site appartient au client, une sauvegarde chaque jour, les mises à jour de sécurité, la gestion en option, l'arrêt possible de l'hébergement et de la gestion, la facture déposée sur Chorus Pro pour une commune. Les durées et les quantités restent dans le devis.
- Écarté : l'ajouter au catalogue et au simulateur, qui ne chiffrent que des interventions.
- Contrôles : `tests/unit/referencement.test.js` (aucun prix sur la page, questions annoncées visibles, liens dans les menus d'ordinateur et de téléphone de l'accueil et de la page Entreprises).
- Statut : À valider par Guillaume (pull request).
