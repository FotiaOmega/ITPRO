import { readdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = readdirSync("site").filter(f => f.endsWith(".html"));
const adresse = page => (page === "index.html" ? "/" : `/${page.replace(/\.html$/, "")}`);

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

for (const theme of ["dark", "light"]) {
  for (const fichier of pages) {
    test(`${fichier} (thème ${theme}) respecte WCAG 2.2 AA selon axe`, async ({ page }) => {
      await page.addInitScript(t => localStorage.setItem("itpro68_theme", t), theme);
      await page.goto(adresse(fichier));
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(violations.map(v => `${v.id} (${v.nodes.length})`)).toEqual([]);
    });
  }
}
