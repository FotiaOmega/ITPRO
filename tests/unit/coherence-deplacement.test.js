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

  // Bartenheim est le point de départ cité partout (« depuis Bartenheim ») : seules les autres communes sont contrôlées.
  const offertes = [...new Set(COMMUNES.filter(c => c[2] === "68" && c[0] !== "Bartenheim").map(c => c[0]))]
    .filter(nom => fraisSimulateur(nom, COMMUNES.find(c => c[0] === nom && c[2] === "68")[1]).frais === 0);
  const noms = offertes.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const commune = `(?<![\\p{L}-])(?:${noms})(?![\\p{L}-])`;
  const directe = new RegExp(`${commune}[^.\n()]{0,100}\\b10\\s*€|\\b10\\s*€[^.\n()]{0,100}${commune}`, "gu");

  /**
   * Passages d'un texte (une ligne par bloc) qui associent 10 € à une commune à déplacement offert.
   * Une liste entre parenthèses suit le dernier montant annoncé avant elle dans la phrase, sinon le premier après elle.
   */
  function fautes(texte) {
    const trouvees = [...texte.matchAll(directe)].map(m => m[0]);
    for (const phrase of texte.split(/\n|(?<=[.?!])\s/)) {
      for (const liste of phrase.matchAll(/\(([^()]*)\)/g)) {
        if (!new RegExp(commune, "u").test(liste[1])) continue;
        const montants = s => [...s.matchAll(/(\d+)\s*€/g)].map(m => Number(m[1]));
        const avant = montants(phrase.slice(0, liste.index)), dedans = montants(liste[1]), apres = montants(phrase.slice(liste.index + liste[0].length));
        if (!dedans.length && (avant.at(-1) ?? apres[0]) === 10) trouvees.push(phrase);
      }
    }
    return trouvees.map(s => s.replace(/\s+/g, " ").trim());
  }

  it("le contrôle repère les anciennes annonces fautives, listes entre parenthèses comprises", () => {
    expect(offertes).toEqual(expect.arrayContaining(["Rixheim", "Habsheim", "Saint-Louis", "Sierentz"]));
    for (const fautive of [
      "16 à 30 km (Mulhouse, Rixheim…) : +10 €",
      "Déplacement : + 10 € fixe Mulhouse, Rixheim, Riedisheim, Sausheim, Illzach, Kingersheim…",
      "L'agglomération mulhousienne (Mulhouse, Rixheim, Riedisheim) profite d'un forfait déplacement unique de +10 € aller-retour.",
      "Le déplacement est offert (0 €) à 15 km ou moins de Bartenheim (Saint-Louis, Habsheim) et de +10 € sur Mulhouse / Sausheim / Rixheim."
    ]) expect(fautes(fautive), fautive).not.toEqual([]);
    for (const juste of [
      "16 à 30 km (Mulhouse, Sausheim…) : +10 €",
      "Le déplacement est offert (0 €) à 15 km ou moins de Bartenheim (Saint-Louis, Habsheim, Rixheim) et de +10 € sur Mulhouse / Sausheim.",
      "L'agglomération (Mulhouse, Riedisheim) profite d'un forfait de +10 € aller-retour (et 0 € à Habsheim et à Rixheim, qui restent à 15 km ou moins)."
    ]) expect(fautes(juste), juste).toEqual([]);
  });

  it("aucune page n'annonce 10 € de déplacement pour une commune que le simulateur met à 0 €", () => {
    const fautives = readdirSync("site").filter(n => n.endsWith(".html")).flatMap(f => fautes(texteParBloc(f)).map(p => `${f} : ${p}`));
    expect(fautives).toEqual([]);
  });
});
