// Exécute un script de site/ (format navigateur) dans un bac à sable Node et renvoie son contexte global.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

export function chargerScripts(...fichiers) {
  const contexte = { window: {}, Intl };
  contexte.self = contexte.window;
  for (const f of fichiers) runInNewContext(readFileSync(new URL(`../../site/${f}`, import.meta.url), "utf8"), contexte, { filename: f });
  return contexte;
}
