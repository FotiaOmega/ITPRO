(function () {
  "use strict";

  var DATA = window.ITPRO68_DATA || {};
  var PAGE_TYPE = document.body.dataset.page || "particuliers";
  var isProPage = PAGE_TYPE === "pro";
  var activeCatalog = isProPage ? DATA.pro || [] : DATA.particuliers || [];
  var serviceMap = Object.create(null);
  var allServicesMap = Object.create(null);
  (DATA.particuliers || []).concat(DATA.pro || []).forEach(function (s) {
    allServicesMap[s.id] = s;
  });
  activeCatalog.forEach(function (s) {
    serviceMap[s.id] = s;
  });
  var CFG = DATA.config || {};
  var CFG_EMAIL = CFG.email;
  var CFG_PHONE_HREF = CFG.phoneHref;
  var CFG_PHONE_DISP = CFG.phoneDisplay;
  var CFG_WA = CFG.whatsappUrl;
  var bookingForm = document.querySelector("#booking-form");

  /* 0. Gestion propre de la photo technicien (sans onerror inline -> CSP strict) */
  document.querySelectorAll("img.tech-photo").forEach(function (img) {
    function hideBroken() {
      img.style.display = "none";
    }
    img.addEventListener("error", hideBroken);
    if (img.complete && img.naturalWidth === 0) {
      hideBroken();
    }
  });

  /* 0b. Synchronisation depuis la source de vérité unique (services.js) */
  function syncFromCatalog() {
    // 1. Sync pack cards prices
    document.querySelectorAll(".pick-service[data-srv]").forEach(function (btn) {
      var srv = serviceMap[btn.dataset.srv];
      if (!srv) return;
      var card = btn.closest(".card");
      if (!card) return;
      var priceVal = card.querySelector(".price-val");
      if (priceVal && !srv.quote) {
        priceVal.textContent = srv.price + " €";
      }
      var optionPrice = card.querySelector(".option-inline-price");
      if (optionPrice && !srv.quote) {
        optionPrice.textContent = srv.price + " €";
      }
    });

    // 1b. Sync inline price tags on local & guide pages (data-price-id)
    document.querySelectorAll("[data-price-id]").forEach(function (el) {
      var srv = allServicesMap[el.dataset.priceId];
      if (srv && !srv.quote) {
        el.textContent = srv.price + " €";
      }
    });

    document.querySelectorAll(".pick-service[aria-label], .pack-footer a[aria-label]").forEach(function (el) {
      var suffix = el.getAttribute("aria-label").match(/ (?:pour |• ).+$/);
      if (el.dataset.srv)
        el.setAttribute("aria-label", el.textContent.trim() + " • " + serviceMap[el.dataset.srv].name);
      else if (suffix && el.querySelector("[data-price-id]")) {
        var title = el.closest("article").querySelector("h3");
        if (title) el.setAttribute("aria-label", el.textContent.trim() + " pour " + title.textContent);
      }
    });
    // 2. Sync simulator checkboxes & price labels
    document.querySelectorAll(".srv-check[data-id]").forEach(function (cb) {
      var srv = serviceMap[cb.dataset.id];
      if (!srv) return;
      cb.dataset.name = srv.name;
      cb.dataset.price = String(srv.price);
      cb.dataset.remote = srv.remote ? "true" : "false";
      cb.dataset.quote = srv.quote ? "true" : "false";
      var label = cb.closest(".srv-option");
      if (label) {
        var priceStrong = label.querySelector(".srv-price-tag");
        if (priceStrong) {
          priceStrong.textContent = srv.quote ? "Sur devis" : srv.price + " €";
        }
      }
    });

    // Le HTML contient un instantané lisible sans JS. Le catalogue reste prioritaire.
    document.querySelectorAll("[data-config]").forEach(function (el) {
      var value = CFG[el.dataset.config];
      if (value != null) el.textContent = value;
    });
    document
      .querySelectorAll('a[href^="tel:"],a[href^="sms:"],a[href^="mailto:"],a[href^="https://wa.me/"]')
      .forEach(function (a) {
        var href = a.getAttribute("href");
        var query = href.includes("?") ? href.slice(href.indexOf("?")) : "";
        if (href.startsWith("mailto:")) a.href = "mailto:" + CFG_EMAIL + query;
        else if (href.startsWith("https:")) a.href = CFG_WA + query;
        else a.href = href.slice(0, 4) + CFG_PHONE_HREF + query;
        if (a.hasAttribute("aria-label") && href.startsWith("tel:"))
          a.setAttribute("aria-label", "Appeler Guillaume au " + CFG_PHONE_DISP);
      });
    document.querySelectorAll("[data-fee]").forEach(function (el) {
      var [key, variant] = el.dataset.fee.split(".");
      var value = key === "68" ? DATA.travel.bands[variant].fee : DATA.travel.tours[key][variant];
      el.textContent = value + " €";
    });
    document.querySelectorAll("[data-from]").forEach(function (el) {
      el.textContent = allServicesMap[el.dataset.from].fromPrice + " €";
    });
    document.querySelectorAll("[data-saving]").forEach(function (el) {
      el.textContent = 2 * allServicesMap.nettoyage.price - allServicesMap.serenite_annuel.price + " €";
    });

    function syncNode(node) {
      if (!node || typeof node !== "object") return;
      if (node.telephone) node.telephone = CFG_PHONE_HREF;
      if (node.email) node.email = CFG_EMAIL;
      if (node["@type"] === "Offer" && node.itemOffered) {
        var item = allServicesMap[node.itemOffered["@id"].split("#").pop()];
        if (item) {
          node.price = String(item.price);
          node.itemOffered.name = item.name;
        }
      }
      if (node["@type"] === "Service" && node.description && document.body.dataset.page === "local") {
        node.description = document.querySelector(".hero-subtitle").textContent.trim();
      }
      if (node.priceRange) {
        var prices = DATA.particuliers
          .concat(DATA.pro)
          .map(function (item) {
            return item.fromPrice || item.price;
          })
          .filter(Boolean);
        node.priceRange = Math.min(...prices) + " € – " + Math.max(...prices) + " €";
      }
      if (node["@type"] === "FAQPage") {
        var entries = document.querySelectorAll("main details");
        node.mainEntity.forEach(function (question, index) {
          question.name = entries[index].querySelector("summary").textContent.trim();
          question.acceptedAnswer.text = entries[index].querySelector("p").textContent.trim();
        });
      }
      Object.values(node).forEach(syncNode);
    }
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (script) {
      var graph = JSON.parse(script.textContent);
      syncNode(graph);
      script.textContent = JSON.stringify(graph);
    });

    // 3. Sync Google review & Calendar booking from single config
    var cfg = DATA.config || {};
    var reviewUrl = cfg.googleReviewUrl || "";
    var fallbackUrl = cfg.googleFallbackUrl || "https://www.google.com/search?q=ITPRO68+Bartenheim";
    var finalGoogleUrl = reviewUrl && reviewUrl.indexOf("A_CONFIGURER") === -1 ? reviewUrl : fallbackUrl;
    document.querySelectorAll("a.google-review-link").forEach(function (a) {
      a.href = finalGoogleUrl;
      a.textContent = finalGoogleUrl === fallbackUrl ? "Trouver ITPRO68 sur Google" : "Laisser un avis sur Google";
    });

    // Mention d'assurance (page garantie) : visible seulement quand elle est renseignée dans le catalogue.
    var assurance = typeof cfg.assurance === "string" ? cfg.assurance.trim() : "";
    document.querySelectorAll("[data-assurance]").forEach(function (el) {
      el.hidden = !assurance;
    });

    // Témoignages : la section reste masquée tant qu'aucun avis réel n'est saisi dans le catalogue (config.reviews).
    var avisSection = document.getElementById("avis");
    var avisListe = document.getElementById("avis-liste");
    var avis = Array.isArray(cfg.reviews)
      ? cfg.reviews.filter(function (r) {
          return r && typeof r.texte === "string" && r.texte.trim() && typeof r.prenom === "string" && r.prenom.trim();
        })
      : [];
    if (avisSection && avisListe && avis.length) {
      avis.forEach(function (r) {
        var carte = document.createElement("figure");
        carte.className = "card";
        var citation = document.createElement("blockquote");
        citation.textContent = r.texte.trim();
        var auteur = document.createElement("figcaption");
        auteur.className = "caption";
        auteur.textContent = [r.prenom.trim(), typeof r.commune === "string" ? r.commune.trim() : ""].filter(Boolean).join(", ");
        carte.appendChild(citation);
        carte.appendChild(auteur);
        avisListe.appendChild(carte);
      });
      avisSection.hidden = false;
    }

    var calUrl = (cfg.bookingCalendarUrl || "").trim();
    document.querySelectorAll(".booking-calendar-link").forEach(function (el) {
      if (calUrl && /^https?:\/\//i.test(calUrl)) {
        el.href = calUrl;
        el.hidden = false;
      } else {
        el.hidden = true;
      }
    });

    // 4. Compute exact filter counters dynamically (excluding .simple-only cards)
    var normalCards = Array.from(document.querySelectorAll(".pack-card:not(.simple-only)"));
    document.querySelectorAll(".filter-btn[data-filter]").forEach(function (btn) {
      var filter = btn.dataset.filter;
      var baseLabel = btn.dataset.label || btn.textContent.replace(/\s*\(\d+\)\s*$/, "").trim();
      btn.dataset.label = baseLabel;
      var count =
        filter === "all"
          ? normalCards.length
          : normalCards.filter(function (c) {
              return c.dataset.cat === filter;
            }).length;
      btn.textContent = baseLabel + " (" + count + ")";
    });
  }
  if (DATA.travel) syncFromCatalog();
  else if (bookingForm) {
    document.getElementById("catalog-error").hidden = false;
    document.querySelector(".sim-grid").hidden = true;
    document.querySelectorAll(".pick-service, .stepper, .progress-rail").forEach(function (el) {
      el.hidden = true;
    });
  }

  /* 1. Accessibilité : Taille du texte, Mode Simplifié, Mode Clair/Sombre */
  var root = document.documentElement;
  var btnTextSize = document.getElementById("btn-text-size");
  var btnSimple = document.getElementById("btn-simple-mode");
  var btnTheme = document.getElementById("btn-theme");

  var textScale = root.classList.contains("text-xl") ? 2 : root.classList.contains("text-lg") ? 1 : 0;
  function applyTextScale(scale, save) {
    textScale = scale;
    root.classList.remove("text-lg", "text-xl");
    if (scale === 1) {
      root.classList.add("text-lg");
      if (btnTextSize) {
        btnTextSize.textContent = "Texte : Grand";
        btnTextSize.setAttribute("aria-pressed", "true");
      }
    } else if (scale === 2) {
      root.classList.add("text-xl");
      if (btnTextSize) {
        btnTextSize.textContent = "Texte : Très grand";
        btnTextSize.setAttribute("aria-pressed", "true");
      }
    } else if (btnTextSize) {
      btnTextSize.textContent = "Texte : Normal";
      btnTextSize.setAttribute("aria-pressed", "false");
    }
    if (save) {
      try {
        localStorage.setItem("itpro68_text_scale", String(scale));
      } catch (e) {}
    }
  }
  applyTextScale(textScale, false);
  if (btnTextSize) {
    btnTextSize.addEventListener("click", function () {
      applyTextScale((textScale + 1) % 3, true);
    });
  }

  function applyPackVisibility() {
    var simpleActive = root.classList.contains("simple-mode");
    var activeFilterBtn = document.querySelector(".filter-btn.active");
    var currentFilter = activeFilterBtn ? activeFilterBtn.dataset.filter : "all";

    document.querySelectorAll(".pack-card").forEach(function (card) {
      var isSimpleOnly = card.classList.contains("simple-only");
      if (simpleActive && !isProPage) {
        card.hidden = card.dataset.essential !== "true";
      } else {
        if (isSimpleOnly) {
          card.hidden = true;
        } else {
          card.hidden = currentFilter !== "all" && card.dataset.cat !== currentFilter;
        }
      }
    });
  }

  function syncSimpleBtn() {
    var active = root.classList.contains("simple-mode");
    document.querySelectorAll('a[href^="#"]').forEach(function (link) {
      var target = document.getElementById(link.hash.slice(1));
      if (target && target.matches(".adv-only, .simple-hide")) link.hidden = active;
    });
    if (btnSimple) {
      btnSimple.setAttribute("aria-pressed", String(active));
      btnSimple.textContent = active ? "Mode simplifié : Activé" : "Mode simplifié";
    }
  }
  syncSimpleBtn();
  if (btnSimple) {
    btnSimple.addEventListener("click", function () {
      var active = root.classList.toggle("simple-mode");
      syncSimpleBtn();
      try {
        localStorage.setItem("itpro68_simple", active ? "1" : "0");
      } catch (e) {}
      applyPackVisibility();
    });
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var isLight = theme === "light";
    if (btnTheme) {
      btnTheme.setAttribute("aria-pressed", String(isLight));
      btnTheme.textContent = isLight ? "Mode sombre" : "Mode clair";
    }
  }

  // Synchronise le libellé du bouton avec le thème déjà appliqué par le script inline <head>
  applyTheme(root.getAttribute("data-theme") === "light" ? "light" : "dark");

  if (btnTheme) {
    btnTheme.addEventListener("click", function () {
      var current = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(current);
      try {
        localStorage.setItem("itpro68_theme", current);
      } catch (e) {}
    });
  }

  /* 2. Menu mobile & fermeture sur rotation */
  var burgerBtn = document.getElementById("burger-btn");
  var mobileDrawer = document.getElementById("mobile-drawer");
  function closeDrawer(restore) {
    if (!mobileDrawer.classList.contains("open")) return;
    mobileDrawer.classList.remove("open");
    burgerBtn.setAttribute("aria-expanded", "false");
    if (restore) burgerBtn.focus({ preventScroll: true });
  }
  // Sans script (ou script non chargé), « Menu » est un lien vers #mobile-drawer, affiché par :target (styles.css).
  // Une fois le script prêt, il devient un bouton à bascule annoncé comme tel.
  document.documentElement.classList.add("menu-js");
  burgerBtn.setAttribute("role", "button");
  burgerBtn.setAttribute("aria-controls", "mobile-drawer");
  burgerBtn.setAttribute("aria-expanded", "false");
  burgerBtn.addEventListener("keydown", function (e) {
    if (e.key !== " ") return;
    e.preventDefault();
    burgerBtn.click();
  });
  burgerBtn.addEventListener("click", function (e) {
    e.preventDefault();
    if (mobileDrawer.classList.contains("open")) return closeDrawer(true);
    mobileDrawer.classList.add("open");
    burgerBtn.setAttribute("aria-expanded", "true");
    mobileDrawer.scrollTop = 0;
    mobileDrawer.querySelector("a").focus({ preventScroll: true });
  });
  document.addEventListener("focusin", function (e) {
    if (e.target !== burgerBtn && !mobileDrawer.contains(e.target)) closeDrawer(false);
  });
  document.addEventListener("click", function (e) {
    if (!burgerBtn.contains(e.target) && (!mobileDrawer.contains(e.target) || e.target.closest("a")))
      closeDrawer(false);
  });
  window.addEventListener("resize", function () {
    if (burgerBtn.offsetWidth === 0) closeDrawer(false);
  });

  /* 3. Filtres de packs */
  document.querySelectorAll(".filter-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".filter-btn").forEach(function (b) {
        var isCurrent = b === btn;
        b.classList.toggle("active", isCurrent);
        b.setAttribute("aria-pressed", String(isCurrent));
      });
      applyPackVisibility();
    });
  });
  applyPackVisibility();

  // Chargement à l’approche du générateur. Le simulateur et le PDF restent disponibles dès l’ouverture.
  var toolsSection = document.querySelector("#outils[data-module]");
  if (toolsSection) {
    var toolsObserver;
    function loadTools() {
      if (!toolsSection.dataset.module) return;
      var script = document.createElement("script");
      script.src = toolsSection.dataset.module;
      delete toolsSection.dataset.module;
      if (toolsObserver) toolsObserver.disconnect();
      toolsSection.setAttribute("aria-busy", "true");
      script.onload = function () { toolsSection.removeAttribute("aria-busy"); };
      script.onerror = function () {
        toolsSection.removeAttribute("aria-busy");
        var message = "Outil indisponible. Vérifiez la connexion puis rechargez cette page.";
        document.getElementById("pwd-display").textContent = message;
        document.getElementById("quiz-q").textContent = message;
        toolsSection.querySelectorAll("button, input, select").forEach(function (el) { el.disabled = true; });
      };
      document.head.appendChild(script);
    }
    toolsSection.addEventListener("focusin", loadTools, { once: true });
    if ("IntersectionObserver" in window) {
      toolsObserver = new IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) loadTools();
      }, { rootMargin: "1100px 0px" });
      toolsObserver.observe(toolsSection);
    } else loadTools();
  }

  /* 11. Gestionnaire réutilisable de modales accessibles (Focus Trap + Restauration du focus) */
  var activeModals = [];

  function registerModal(modalId, openBtnId, closeBtnId, onClose) {
    var modal = document.getElementById(modalId);
    var openBtn = openBtnId ? document.getElementById(openBtnId) : null;
    var closeBtn = document.getElementById(closeBtnId);
    if (!modal) return null;

    var lastFocused = null;

    function getFocusables() {
      return Array.from(
        modal.querySelectorAll(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
        )
      );
    }

    function open() {
      lastFocused = openBtn || document.querySelector("#btn-install-app");
      modal.classList.add("open");
      document.documentElement.classList.add("modal-open");
      modal.querySelector(".modal-panel").scrollTop = 0;
      Array.from(document.body.children).forEach(function (el) {
        if (el !== modal && el.tagName !== "SCRIPT" && !el.inert) {
          el.dataset.modalInert = "true";
          el.inert = true;
        }
      });
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    function close() {
      if (!modal.classList.contains("open")) return;
      modal.classList.remove("open");
      document.documentElement.classList.remove("modal-open");
      document.querySelectorAll("[data-modal-inert]").forEach(function (el) {
        el.inert = false;
        delete el.dataset.modalInert;
      });
      if (typeof onClose === "function") onClose();
      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    }

    if (openBtn) openBtn.addEventListener("click", open);
    if (closeBtn) closeBtn.addEventListener("click", close);
    modal.addEventListener("click", function (e) {
      // Un lien vers une section de la page déjà ouverte ne recharge rien : la fenêtre s'efface pour la montrer.
      var lien = e.target.closest("a");
      if (e.target === modal || (lien && lien.hash && lien.pathname === location.pathname)) close();
    });
    modal.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var focusables = getFocusables();
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !modal.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !modal.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    var ctrl = { open: open, close: close };
    activeModals.push(ctrl);
    return ctrl;
  }

  registerModal("legal-modal", "open-legal", "close-legal");

  /* 12. Ajouter à l'écran d'accueil (PWA léger + guide iPhone/Android) */
  var installCtrl = registerModal("install-modal", null, "close-install");
  var deferredInstallPrompt = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  var btnInstall = document.getElementById("btn-install-app");
  if (btnInstall) {
    btnInstall.addEventListener("click", function () {
      if (deferredInstallPrompt && typeof deferredInstallPrompt.prompt === "function") {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice
          .then(function () {
            deferredInstallPrompt = null;
          })
          .catch(function () {});
      } else if (installCtrl) {
        installCtrl.open();
      }
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    activeModals.forEach(function (m) {
      m.close();
    });
    closeDrawer(true);
  });
})();
