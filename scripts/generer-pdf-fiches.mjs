// Régénère les deux PDF des fiches à partir de site/aide-informatique.html, avec la mise en page d'impression du site :
//   site/fiches-itpro68.pdf          livret détaillé (recto + verso : 2 pages par fiche)
//   site/fiches-express-itpro68.pdf  version courte (recto seul : 1 page par fiche)
// Usage : npm run pdf:fiches   (à relancer après toute modification d'une fiche ; un test vérifie le nombre de pages)
import { chromium } from "@playwright/test";
import { fileURLToPath, pathToFileURL } from "node:url";

const site = fileURLToPath(new URL("../site/", import.meta.url));
const page_aide = pathToFileURL(`${site}aide-informatique.html`).href;

const navigateur = await chromium.launch();
try {
  for (const [fichier, courte] of [["fiches-itpro68.pdf", false], ["fiches-express-itpro68.pdf", true]]) {
    const page = await navigateur.newPage();
    await page.goto(page_aide, { waitUntil: "load" });
    // Toutes les fiches, dans l'ordre ; la version courte masque le verso comme le bouton « Imprimer la première page ».
    const total = await page.evaluate(courte => {
      document.querySelectorAll(".help-sheet").forEach(fiche => { fiche.hidden = false; });
      document.body.classList.toggle("short-print", courte);
      return document.querySelectorAll(".help-sheet").length;
    }, courte);
    await page.emulateMedia({ media: "print" });
    await page.pdf({ path: `${site}${fichier}`, format: "A4", preferCSSPageSize: true, printBackground: true });
    await page.close();
    console.log(`${fichier} : ${total} fiches${courte ? " (recto seul)" : " (recto verso)"}`);
  }
} finally {
  await navigateur.close();
}
