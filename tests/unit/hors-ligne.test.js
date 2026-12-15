import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dossier = new URL("../../site/", import.meta.url);
const lire = f => readFileSync(new URL(f, dossier), "utf8");
const fichiers = readdirSync(dossier).filter(f => /\.(html|js|webmanifest)$/.test(f));

// D-021 : la copie hors ligne (ZIP et copie dans le navigateur) est supprimée.
describe("suppression de la copie hors ligne", () => {
  it("le ZIP n’est plus publié ni proposé", () => {
    expect(existsSync(new URL("itpro68-hors-ligne.zip", dossier))).toBe(false);
    for (const f of fichiers) expect(lire(f), f).not.toMatch(/hors-ligne\.zip|Ouvrir-ITPRO68|offline-toggle|offline-tools/);
    expect(readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8")).not.toContain("hors-ligne.zip");
  });

  it("aucune page n’installe plus de service worker", () => {
    for (const f of fichiers.filter(f => f !== "hors-ligne.js")) expect(lire(f), f).not.toMatch(/serviceWorker\.register/);
  });

  it("l’ancien service worker se désinstalle chez les visiteurs qui l’avaient activé et efface sa copie", () => {
    const sw = lire("hors-ligne.js");
    expect(sw).toContain("self.registration.unregister()");
    expect(sw).toMatch(/caches\.delete/);
    expect(sw).not.toMatch(/respondWith/);
  });
});
