/* La copie hors ligne a été supprimée (D-021). Ce fichier remplace l’ancien service worker à la même adresse :
   chez les visiteurs qui l’avaient activé, il efface la copie enregistrée puis se désinstalle. Ne pas supprimer
   avant plusieurs mois, sinon ces visiteurs garderaient l’ancien service worker. */
"use strict";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil((async () => {
  const noms = await caches.keys();
  await Promise.all(noms.filter(nom => nom.startsWith("itpro68-")).map(nom => caches.delete(nom)));
  await self.registration.unregister();
})()));
