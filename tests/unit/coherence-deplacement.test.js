import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chargerScripts } from "./charger-script.js";

const ctx = chargerScripts("services.js", "communes.js", "tarifs.js");
const DATA = ctx.window.ITPRO68_DATA;
const T = ctx.window.ITPRO68_TARIFS;
const COMMUNES = ctx.window.ITPRO68_COMMUNES;

/** Frais de déplacement (régulier) d'une commune telle que le simulateur la résout : coordonnées rapides d'abord. */
function fraisSimulateur(nom, cp) {
  const c = T.resoudreCommune(DATA.travel.communesRapides, COMMUNES, cp, nom);
  const km = T.distanceKm(DATA.travel, c.lat, c.lon);
  return { km, frais: T.fraisDeplacement(DATA.travel, { dept: c.dept, km }, true) };
}

describe("Rixheim : le texte du site suit le simulateur", () => {
  it("le simulateur estime Rixheim à 15 km, déplacement 0 €", () => {
    expect(fraisSimulateur("Rixheim", "68170")).toEqual({ km: 15, frais: 0 });
  });
  it("Mulhouse, Sausheim, Illzach : 10 € ; Bartenheim : 0 €", () => {
    expect(fraisSimulateur("Mulhouse", "68100").frais).toBe(10);
    expect(fraisSimulateur("Sausheim", "68390").frais).toBe(10);
    expect(fraisSimulateur("Bartenheim", "68870").frais).toBe(0);
  });
  it("aucune page ne facture 10 € à Rixheim dans une même phrase", () => {
    const fautives = [];
    for (const f of readdirSync("site").filter(n => n.endsWith(".html"))) {
      const texte = readFileSync(`site/${f}`, "utf8").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&");
      for (const m of texte.matchAll(/Rixheim[^.\n()]{0,100}\b10\s*€|\b10\s*€[^.\n()]{0,100}Rixheim/g)) fautives.push(`${f} : ${m[0]}`);
    }
    expect(fautives).toEqual([]);
  });
});
