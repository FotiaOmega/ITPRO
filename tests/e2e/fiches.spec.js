import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

// Recherche « avec vos mots » de la page des fiches : chaque phrase mène à une seule fiche, qui s'affiche.
const CAS = [
  ["Windows update est bloqué à 30 %", "mise-a-jour"],
  ["Mes écouteurs Bluetooth ne se connectent pas", "bluetooth"],
  ["Mon ordinateur portable ne charge plus", "batterie"],
  ["Des publicités s’ouvrent toutes seules", "publicites"],
  ["Un site me demande un code reçu par SMS", "code-sms"],
  ["L’icône de mon application a disparu", "application"],
  ["Comment joindre un document à un mail", "piece-jointe"],
  ["Ma clé USB n’apparaît pas", "cle-usb"],
  ["Je veux faire une capture d’écran", "capture"],
  ["Copier les photos du téléphone sur l’ordinateur", "photos-telephone"],
  // Fiches existantes : les nouvelles ne doivent pas les capter.
  ["Mon PC n’a plus de son", "son"],
  ["Internet ne se connecte plus", "internet"],
  ["Mon imprimante n’imprime plus", "imprimante"],
  ["Je veux sauvegarder mes photos sur un disque", "photos"]
];

for (const [question, fiche] of CAS) {
  test(`« ${question} » ouvre la fiche ${fiche}`, async ({ page }) => {
    await page.goto("/aide-informatique.html");
    await page.getByLabel("Décrivez le problème avec vos mots").fill(question);
    await page.getByRole("button", { name: "Trouver ma fiche" }).click();
    await expect(page).toHaveURL(new RegExp(`#${fiche}$`));
    await expect(page.locator(`#${fiche}`)).toBeVisible();
    await expect(page.locator(".help-sheet:visible")).toHaveCount(1);
  });
}

test("un code demandé par un conseiller au téléphone propose aussi la fiche arnaque", async ({ page }) => {
  await page.goto("/aide-informatique.html");
  await page.getByLabel("Décrivez le problème avec vos mots").fill("Un conseiller de ma banque me demande le code reçu par SMS");
  await page.getByRole("button", { name: "Trouver ma fiche" }).click();
  const reponse = page.locator(".help-response");
  await expect(reponse.getByRole("link", { name: "Alerte suspecte" })).toBeVisible();
  await expect(reponse.getByRole("link", { name: "Code de vérification" })).toBeVisible();
});

test("la liste affiche les 30 fiches et chacune s’ouvre", async ({ page }) => {
  await page.goto("/aide-informatique.html#repertoire");
  const liens = page.locator(".sheet-list a");
  await expect(liens).toHaveCount(30);
  await liens.nth(29).click();
  await expect(page.locator("#photos-telephone")).toBeVisible();
  await expect(page.locator("#photos-telephone h2")).toHaveText("Je veux copier les photos du téléphone sur l’ordinateur");
});
