import js from "@eslint/js";
import globals from "globals";

// Interdit les API d'insertion HTML et d'évaluation de code (décision D-006, anti-XSS).
const antiXss = {
  "no-eval": "error",
  "no-implied-eval": "error",
  "no-new-func": "error",
  "no-restricted-properties": ["error",
    { property: "innerHTML", message: "Utiliser textContent ou l'API DOM (D-006)." },
    { property: "outerHTML", message: "Utiliser l'API DOM (D-006)." },
    { property: "insertAdjacentHTML", message: "Utiliser l'API DOM (D-006)." },
    { object: "document", property: "write", message: "Interdit (D-006)." },
    { object: "document", property: "writeln", message: "Interdit (D-006)." }
  ],
  "no-unused-vars": ["error", { caughtErrors: "none" }],
  "no-empty": ["error", { allowEmptyCatch: true }]
};

export default [
  { ignores: ["node_modules/", "test-results/", "playwright-report/", "app/", "dist-cloudflare/", ".wrangler/"] }, // app/ : contrôlé par svelte-check et ses propres tests
  js.configs.recommended,
  { files: ["site/**/*.js"], languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: globals.browser }, rules: antiXss },
  { files: ["site/hors-ligne.js"], languageOptions: { globals: globals.serviceworker } },
  { files: ["site/**/*.mjs", "scripts/**", "tests/**", "worker/**", "*.config.js"], languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.node, ...globals.browser } }, rules: antiXss }
];
