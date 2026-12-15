import { describe, expect, it } from "vitest";
import { fichiersPerimes } from "../../scripts/generer-partage.mjs";
import * as source from "../../partage/tarifs.js";
import { chargerScripts } from "./charger-script.js";

describe("fichiers générés depuis partage/", () => {
  it("site/services.js, site/communes.js et site/tarifs.js sont à jour", () => {
    expect(fichiersPerimes()).toEqual([]);
  });
  it("la copie navigateur expose exactement les fonctions du module source", () => {
    const { ITPRO68_TARIFS } = chargerScripts("tarifs.js").window;
    expect(Object.keys(ITPRO68_TARIFS).sort()).toEqual(Object.keys(source).sort());
  });
});
