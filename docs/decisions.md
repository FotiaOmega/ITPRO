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
- Statut : Proposé — publié dans la politique de confidentialité, **à confirmer** par Guillaume.

## Décisions ouvertes (à trancher avant la phase concernée)

### D-010 — Stack back-end, base de données et hébergement
- Besoin : espace client, paiement, CRM/facturation, planning.
- Recommandation : application Node.js/TypeScript (framework web full-stack type SvelteKit ou Next.js), PostgreSQL géré, hébergée dans l'UE (Scaleway ou Clever Cloud) ; site vitrine conservé sur Netlify. Raisons : réutilise `tarifs.js` et l'outillage actuel ; PostgreSQL apporte transactions et contraintes (numérotation sans trou, anti double réservation) ; hébergement UE supprime le transfert hors UE pour les données clients et factures.
- Statut : Proposé — en attente de validation.

### D-012 — Fournisseur de paiement (Stripe Checkout ou Mollie)
- Recommandation : Mollie (société européenne, Wero/virement/carte sur page hébergée, webhooks simples). Stripe Checkout reste valable si l'outillage Stripe est préféré.
- Statut : Proposé — en attente de validation.

### D-013 — Calcul des temps de trajet et synchronisation d'agenda
- Recommandation : OpenRouteService (gratuit jusqu'à un quota, européen) avec repli sur l'estimation actuelle ; flux ICS en lecture seule vers l'agenda de Guillaume dans un premier temps.
- Statut : Proposé — en attente de validation.
