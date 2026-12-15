# Journal des modifications

## 2026-12-15

### Ajouté
- CLAUDE.md, audit et feuille de route (docs/).
- Outillage qualité : lint (ESLint, html-validate), tests unitaires (Vitest), tests e2e et accessibilité (Playwright, axe), CI GitHub Actions avec recherche de secrets.
- Vérification automatique avant publication (fichiers privés, CSP, liens, redirections).

### Modifié
- Le site public est servi depuis `site/` (URL inchangées).
- Champs anti-spam : attribut `type` explicite ; corrections mineures de lint dans `outils.js` et `simulateur.js` (aucun changement visible).
