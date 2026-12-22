/* Vérification anti-robot Cloudflare Turnstile (D-030), sans cookie ni case à cocher dans la plupart des cas.
   Le script de Cloudflare n'est chargé qu'au premier usage d'un formulaire de demande (rappel, rendez-vous, devis).
   Aucun effet si la clé de site n'est pas renseignée dans partage/catalogue.json. */
(function () {
  "use strict";
  var data = window.ITPRO68_DATA;
  var cle = data && data.config && data.config.turnstileSiteKey;
  var ATTENTE_MS = 10000;
  var widgets = new Map();
  var chargement = null;

  /* Sans réponse au bout de 10 secondes, on renonce pour cet essai : le formulaire affiche son message au lieu de
     rester bloqué. Le script peut encore arriver, il servira à l'essai suivant ; s'il a échoué, il est redemandé. */
  function charger() {
    if (!chargement) {
      chargement = new Promise(function (resolve) {
        var script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.onload = script.onerror = function () {
          if (!window.turnstile) chargement = null;
          resolve(window.turnstile || null);
        };
        document.head.appendChild(script);
      });
    }
    return Promise.race([chargement, new Promise(function (resolve) { setTimeout(resolve, ATTENTE_MS); })]);
  }

  /* Un widget par formulaire, placé juste avant le bouton d'envoi ; il ne s'affiche que si Cloudflare demande un clic. */
  function preparer(form) {
    if (widgets.has(form)) return widgets.get(form).pret;
    var etat = { id: null, jeton: "", attentes: [] };
    function livrer(jeton) {
      etat.jeton = jeton || "";
      etat.attentes.splice(0).forEach(function (fin) { fin(etat.jeton); });
    }
    etat.pret = charger().then(function (turnstile) {
      if (!turnstile) {
        widgets.delete(form);
        livrer("");
        return etat;
      }
      var zone = document.createElement("div");
      zone.className = "anti-robot";
      var bouton = form.querySelector('[type="submit"]');
      bouton.parentNode.insertBefore(zone, bouton);
      try {
        etat.id = turnstile.render(zone, {
          sitekey: cle,
          action: form.name,
          appearance: "interaction-only",
          language: "fr",
          callback: livrer,
          "expired-callback": function () { etat.jeton = ""; },
          "error-callback": function () { livrer(""); return true; }
        });
      } catch (_) {
        livrer("");
      }
      return etat;
    });
    widgets.set(form, etat);
    return etat.pret;
  }

  /** Jeton à joindre à l'envoi, ou chaîne vide (le serveur refuse alors et le site invite à appeler). */
  function jeton(form) {
    if (!cle) return Promise.resolve("");
    return preparer(form).then(function (etat) {
      if (etat.jeton || etat.id === null) return etat.jeton;
      return new Promise(function (resolve) {
        var minuterie = setTimeout(function () { resolve(etat.jeton); }, ATTENTE_MS);
        etat.attentes.push(function (valeur) { clearTimeout(minuterie); resolve(valeur); });
      });
    });
  }

  /** Un jeton ne sert qu'une fois : nouveau défi après chaque envoi, réussi ou non. */
  function reinitialiser(form) {
    var etat = widgets.get(form);
    if (!etat || etat.id === null || !window.turnstile) return;
    etat.jeton = "";
    try { window.turnstile.reset(etat.id); } catch (_) { /* widget retiré : rien à faire */ }
  }

  if (cle) {
    document.querySelectorAll("#callback-form, #booking-form").forEach(function (form) {
      form.addEventListener("focusin", function () { preparer(form); }, { once: true });
    });
  }
  window.ITPRO68_ANTIROBOT = { jeton: jeton, reinitialiser: reinitialiser };
})();
