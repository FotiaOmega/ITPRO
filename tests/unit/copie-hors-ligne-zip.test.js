import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const zip = new URL("../../site/itpro68-hors-ligne.zip", import.meta.url).pathname;
const extraire = chemin => execFileSync("unzip", ["-p", zip, chemin]);

describe("ZIP hors ligne (site/itpro68-hors-ligne.zip)", () => {
  it("contient la page d'accueil hors ligne et les simulateurs", () => {
    const liste = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).split("\n");
    for (const f of ["Ouvrir-ITPRO68.html", "ITPRO68/index.html", "ITPRO68/pro.html", "ITPRO68/services.js"]) expect(liste).toContain(f);
  });
  it("affiche les mêmes tarifs que le site", () => {
    // Si ce test échoue : mettre à jour le ZIP après toute modification de tarif (voir docs/ROADMAP.md, X-05).
    const lireDonnees = code => {
      const contexte = { window: {} };
      runInNewContext(code, contexte);
      const { particuliers, pro, travel } = contexte.window.ITPRO68_DATA;
      const trajets = { ...travel };
      delete trajets.communesRapides; // ajoutée en S-07, absente de l'ancienne copie
      return JSON.parse(JSON.stringify({ particuliers, pro, trajets }));
    };
    expect(lireDonnees(extraire("ITPRO68/services.js").toString("utf8"))).toEqual(
      lireDonnees(readFileSync(new URL("../../site/services.js", import.meta.url), "utf8"))
    );
  });
});

describe("ZIP hors ligne : consentement", () => {
  it("aucun pack n'est pré-coché dans les simulateurs hors ligne (R13)", () => {
    for (const page of ["ITPRO68/index.html", "ITPRO68/pro.html"]) {
      expect(extraire(page).toString("utf8")).not.toMatch(/<input[^>]*\schecked[^>]*class="srv-check"|class="srv-check"[^>]*\schecked/);
    }
  });
});
