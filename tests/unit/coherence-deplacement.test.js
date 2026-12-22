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
  /** Texte visible (et données structurées) d'une page : une ligne par bloc, les retours à la ligne du code ne comptent pas. */
  const texteParBloc = f => readFileSync(`site/${f}`, "utf8")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/<\/?(?:p|li|div|h[1-6]|summary|details|section|article|nav|ul|ol|table|tr|td|th|a|script)\b[^>]*>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&");

  it("aucune page n'annonce 10 € de déplacement pour une commune que le simulateur met à 0 €", () => {
    // Bartenheim est le point de départ cité partout (« depuis Bartenheim ») : seules les autres communes sont contrôlées.
    const offertes = [...new Set(COMMUNES.filter(c => c[2] === "68" && c[0] !== "Bartenheim").map(c => c[0]))]
      .filter(nom => fraisSimulateur(nom, COMMUNES.find(c => c[0] === nom && c[2] === "68")[1]).frais === 0);
    expect(offertes).toEqual(expect.arrayContaining(["Rixheim", "Habsheim", "Saint-Louis", "Sierentz"]));
    const noms = offertes.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const faute = new RegExp(`(?<![\\p{L}-])(?:${noms})(?![\\p{L}-])[^.\n()]{0,100}\\b10\\s*€|\\b10\\s*€[^.\n()]{0,100}(?<![\\p{L}-])(?:${noms})(?![\\p{L}-])`, "gu");
    const fautives = [];
    for (const f of readdirSync("site").filter(n => n.endsWith(".html"))) {
      for (const m of texteParBloc(f).matchAll(faute)) fautives.push(`${f} : ${m[0].replace(/ +/g, " ")}`);
    }
    expect(fautives).toEqual([]);
  });
});
