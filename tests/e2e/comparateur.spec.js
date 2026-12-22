import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

// Toutes les paires ordonnées (A, B) du catalogue, y compris A = B, vérifiées dans le navigateur : le comparateur ne
// doit jamais échouer, quelle que soit la prestation, qu'elle ait ou non une carte dans la page.
for (const [page_, cle, attendu] of [["/", "particuliers", 15], ["/pro.html", "pro", 10]]) {
  test(`comparateur ${cle} : les ${attendu * attendu} paires ordonnées s'affichent avec un titre, un prix et une description`, async ({ page }) => {
    const erreurs = [];
    page.on("pageerror", e => erreurs.push(e.message));
    await page.goto(page_);
    await page.locator("#toggle-compare").click();
    const bilan = await page.evaluate(() => {
      const catalogue = window.ITPRO68_DATA;
      return { particuliers: catalogue.particuliers.length, pro: catalogue.pro.length };
    });
    expect(bilan[cle]).toBe(attendu);
    const options = await page.locator("#compare-one option").evaluateAll(nodes => nodes.map(n => n.value));
    expect(options).toHaveLength(attendu);
    let paires = 0;
    const defauts = [];
    for (const a of options) {
      for (const b of options) {
        await page.locator("#compare-one").selectOption(a);
        await page.locator("#compare-two").selectOption(b);
        const lu = await page.evaluate(() => ["compare-first", "compare-second"].map(id => {
          const bloc = document.getElementById(id);
          return { titre: bloc.querySelector("h3")?.textContent.trim(), prix: bloc.querySelector("strong")?.textContent.trim(), texte: bloc.querySelector("p")?.textContent.trim(), choisir: !!bloc.querySelector("button.pick-service") };
        }).concat(document.getElementById("comparison-note").textContent.trim()));
        const [x, y, note] = lu;
        for (const [id, bloc] of [[a, x], [b, y]]) if (!bloc.titre || !bloc.prix || !bloc.texte || !bloc.choisir) defauts.push(id);
        if (!note) defauts.push(`${a}/${b} sans note`);
        if (a === b && !/différentes/.test(note)) defauts.push(`${a}/${a} sans message`);
        paires++;
      }
    }
    expect(paires).toBe(attendu * attendu);
    expect(defauts).toEqual([]);
    expect(erreurs).toEqual([]);
  });
}

test("comparateur : une prestation sans carte (cours) affiche la description du catalogue", async ({ page }) => {
  await page.goto("/");
  await page.locator("#toggle-compare").click();
  await page.locator("#compare-one").selectOption("cours");
  await page.locator("#compare-two").selectOption("demenagement");
  await expect(page.locator("#compare-first")).toContainText("40 €");
  await expect(page.locator("#compare-first")).toContainText("les bases, les démarches en ligne");
  await expect(page.locator("#compare-second")).toContainText("89 €");
  await expect(page.locator("#compare-second")).toContainText("box, Wi-Fi, imprimante");
});
