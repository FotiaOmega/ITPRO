import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lire = f => readFileSync(new URL(`../../site/${f}`, import.meta.url), "utf8");
const liste = lire("parcours.js").match(/const files = \[([\s\S]*?)\];/)[1];
const fichiersHorsLigne = new Set([...liste.matchAll(/"([^"]+)"/g)].map(m => m[1]));

describe("copie hors ligne du simulateur", () => {
  for (const page of ["index.html", "pro.html"]) {
    it(`contient chaque script et feuille de style de ${page}, avec la même version`, () => {
      const html = lire(page);
      const balises = [...html.matchAll(/<(?:script|link)\b[^>]*>/g)].map(m => m[0]);
      const ressources = balises
        .filter(b => b.startsWith("<script") || /rel="stylesheet"/.test(b))
        .map(b => (b.match(/\s(?:src|href)="([^"]+)"/) || [])[1])
        .filter(Boolean)
        .map(r => r.replace(/^\//, ""));
      expect(ressources.length).toBeGreaterThan(4);
      const manquantes = ressources.filter(r => !fichiersHorsLigne.has(r));
      expect(manquantes).toEqual([]);
    });
  }
});
