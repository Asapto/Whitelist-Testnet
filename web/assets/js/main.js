/* O'Cadre — scripts du site (vanilla JS, sans dépendance) */
(function () {
  "use strict";

  /* ---- Menu : un rideau plein écran, ouvert par le bouton de l'en-tête ------ */
  var root = document.documentElement;
  var toggle = document.querySelector(".entete__menu");
  var menu = document.getElementById("menu");
  if (toggle && menu) {
    /* html.menu-ouvert : la page derrière ne défile pas ; le reste du document est inerte (le focus reste
       dans l'en-tête et le menu, qui se suivent dans le DOM) */
    var behind = document.querySelectorAll("main, .pied, .barre, .note");
    var isOpen = function () { return menu.classList.contains("is-ouvert"); };
    var setNav = function (open) {
      menu.classList.toggle("is-ouvert", open);
      root.classList.toggle("menu-ouvert", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
      for (var i = 0; i < behind.length; i++) {
        if (open) behind[i].setAttribute("inert", "");
        else behind[i].removeAttribute("inert");
      }
      queueLogoSurface();
    };
    toggle.addEventListener("click", function () {
      setNav(!isOpen());
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) {
        setNav(false);
        toggle.focus();
      }
      if (e.key === "Tab" && isOpen()) {
        var focusable = Array.prototype.slice.call(document.querySelectorAll(".entete a, .entete button, .menu a, .menu button")).filter(function (el) { return !el.disabled && (el.offsetWidth || el.offsetHeight); });
        if (!focusable.length) return;
        var first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        setNav(false);
      });
    });
    /* retour arrière du navigateur (cache bfcache) : jamais de menu resté ouvert */
    window.addEventListener("pageshow", function () {
      if (isOpen()) setNav(false);
    });
  }

  /* ---- Logo transparent : adapter les lettres au fond, sans plaque -------- */
  var logoImage = document.querySelector(".entete__marque img");
  var logoNormal = logoImage ? logoImage.getAttribute("src") : "";
  var logoInk = "assets/img/logo-transparent-encre.png";
  var logoFrame = false;
  if (logoImage) {
    var logoInkPreload = new Image();
    logoInkPreload.src = logoInk;
  }
  function queueLogoSurface() {
    if (!logoImage || logoFrame) return;
    logoFrame = true;
    window.requestAnimationFrame(function () {
      logoFrame = false;
      var surface = "dark";
      if (!root.classList.contains("menu-ouvert") && document.elementsFromPoint) {
        var rect = logoImage.getBoundingClientRect();
        var layers = document.elementsFromPoint(rect.left + rect.width * 0.75, rect.top + rect.height * 0.6);
        for (var n = 0; n < layers.length; n++) {
          var below = layers[n];
          if (below.closest(".entete, .menu, .rideau")) continue;
          var section = below.closest(".sec, .pied");
          if (section && section.classList.contains("sec--creme")) surface = "light";
          else if (section && section.classList.contains("pied") && !below.closest(".pied__carte")) surface = "red";
          break;
        }
      }
      var source = surface === "light" ? logoInk : logoNormal;
      if (logoImage.getAttribute("src") !== source) logoImage.setAttribute("src", source);
      if (logoImage.getAttribute("data-surface") !== surface) logoImage.setAttribute("data-surface", surface);
      /* le voile de l'en-tête (page défilée) prend la teinte de la section qu'il survole : sombre, crème ou rouge */
      if (root.getAttribute("data-entete") !== surface) root.setAttribute("data-entete", surface);
    });
  }

  /* ---- En-tête : conserver l’état de défilement utilisé par le site -------- */
  var onDefile = function () {
    root.classList.toggle("a-defile", (window.pageYOffset || root.scrollTop || 0) > 24);
    queueLogoSurface();
  };
  window.addEventListener("scroll", onDefile, { passive: true });
  window.addEventListener("resize", queueLogoSurface, { passive: true });
  window.addEventListener("pageshow", queueLogoSurface);
  onDefile();

  /* ---- En-tête sur le cadre rouge du pied : html.sur-pied inverse le bouton rouge (CSS) ---- */
  var pied = document.querySelector(".pied");
  if (pied && "IntersectionObserver" in window) {
    /* la bande observée est le haut de l'écran, là où se tient le bouton */
    new IntersectionObserver(function (entries) {
      root.classList.toggle("sur-pied", entries[0].isIntersecting);
    }, { rootMargin: "0px 0px -94% 0px" }).observe(pied);
  }

  /* ---- Lien actif dans le menu -------------------------------------------- */
  var path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".menu__liens a").forEach(function (a) {
    var href = a.getAttribute("href");
    if (href === path) a.setAttribute("aria-current", "page");
  });

  /* confirme au <head> que ce script tourne : sinon il retire html.js après 3 s et rien ne reste masqué */
  /* « js » est reposée ici aussi : si ce script arrive après les 3 s, le bouton de menu revient avec lui */
  root.classList.add("js", "js-ok");

  /* ---- Navigation de la carte, sommaire des mentions légales (section active) --- */
  var menuLinks = document.querySelectorAll(".menu-nav a[href^='#'], .carte-nav--ancres a[href^='#'], .sommaire a[href^='#']");
  if (menuLinks.length && "IntersectionObserver" in window) {
    var sections = [];
    menuLinks.forEach(function (a) {
      var s = document.querySelector(a.getAttribute("href"));
      if (s) sections.push({ el: s, link: a });
    });
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          sections.forEach(function (s) {
            s.link.classList.toggle("is-active", s.el === entry.target);
          });
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach(function (s) {
      spy.observe(s.el);
    });
  }

  /* ---- Ouvert / fermé en ce moment (accueil) ------------------------------
     Heure de Paris, pas celle de l'appareil. Deux restaurants, des midis différents :
     Forbach ferme le dimanche midi ; Freyming ferme le samedi midi et le dimanche midi.
     Jours fériés : seul « ouvert le soir » est connu, on ne dit donc rien du midi.
     (parisNow et isHoliday : les mêmes que dans order.js.) */
  function parisNow() {
    var d = new Date();
    try {
      var p = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Paris" }));
      if (!isNaN(p.getTime())) return p;
    } catch (e) { /* fuseau indisponible : heure de l'appareil */ }
    return d;
  }
  /* jours fériés en Moselle : 9 dates fixes (dont le 26 décembre), Vendredi saint, lundi de Pâques,
     Ascension, lundi de Pentecôte. Seul fait connu : « ouvert les jours fériés le soir ». */
  function isHoliday(d) {
    var y = d.getFullYear(), k = (d.getMonth() + 1) * 100 + d.getDate();
    if ([101, 501, 508, 714, 815, 1101, 1111, 1225, 1226].indexOf(k) >= 0) return true;
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var i = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * i) / 451);
    var easter = new Date(y, Math.floor((h + i - 7 * m + 114) / 31) - 1, ((h + i - 7 * m + 114) % 31) + 1);
    return [-2, 1, 39, 50].some(function (n) {
      var e = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + n);
      return e.getMonth() === d.getMonth() && e.getDate() === d.getDate();
    });
  }

  var status = document.querySelector("[data-open-status]");
  if (status) {
    var now = parisNow();
    var day = now.getDay(); // 0 = dimanche
    var mins = now.getHours() * 60 + now.getMinutes();
    var H1130 = "11\u202fh\u202f30", H1730 = "17\u202fh\u202f30";
    var ferie = isHoliday(now);
    var open = null; // true, false, ou null : ni l'un ni l'autre (jour férié avant le soir)
    var text;
    if (mins >= 17 * 60 + 30 && mins < 22 * 60) {
      open = true;
      text = "Ouvert en ce moment";
    } else if (mins >= 22 * 60) {
      var tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      open = false;
      text = "Fermé pour le moment · " +
        (tm.getDay() === 0 || isHoliday(tm) ? "ouvre demain à " + H1730
          : tm.getDay() === 6 ? "Forbach ouvre demain à " + H1130
          : "ouvre demain à " + H1130);
    } else if (ferie && mins < 17 * 60 + 30) {
      text = "Jour férié · ouvert ce soir dès " + H1730;
    } else if (mins >= 14 * 60 || day === 0) {
      open = false;
      text = "Fermé pour le moment · ouvre à " + H1730;
    } else if (mins < 11 * 60 + 30) {
      open = false;
      text = "Fermé pour le moment · " + (day === 6 ? "Forbach ouvre à " : "ouvre à ") + H1130;
    } else if (day === 6) {
      open = true;
      text = "Forbach ouvert en ce moment · Freyming dès " + H1730;
    } else {
      open = true;
      text = "Ouvert en ce moment";
    }
    status.textContent = text;
    /* la pastille se colore en CSS : [data-open="1"|"0"] > .dot ; sans attribut, elle reste neutre */
    if (status.parentNode) {
      if (open === null) status.parentNode.removeAttribute("data-open");
      else status.parentNode.setAttribute("data-open", open ? "1" : "0");
    }
  }

  /* ---- Barre mobile : « Appeler » ouvre le choix du restaurant ------------
     Deux restaurants, deux numéros : le bouton ne compose jamais un numéro à la place du client.
     Sans ce script, le lien mène à la liste des restaurants. */
  var callBtn = document.querySelector("[data-calls]");
  var callLinks = document.querySelectorAll(".menu__appels a");
  if (callBtn && callLinks.length) {
    var sheet = document.createElement("div");
    sheet.className = "appels";
    sheet.id = "callsheet";
    sheet.hidden = true;
    sheet.setAttribute("role", "group");
    sheet.setAttribute("aria-label", "Appeler un restaurant");
    callLinks.forEach(function (a) { sheet.appendChild(a.cloneNode(true)); });
    callBtn.parentNode.appendChild(sheet);
    callBtn.setAttribute("role", "button");
    callBtn.setAttribute("aria-expanded", "false");
    callBtn.setAttribute("aria-controls", "callsheet");
    var setCalls = function (on) {
      sheet.hidden = !on;
      callBtn.setAttribute("aria-expanded", on ? "true" : "false");
    };
    callBtn.addEventListener("click", function (e) {
      e.preventDefault();
      setCalls(sheet.hidden);
      if (!sheet.hidden) sheet.querySelector("a").focus();
    });
    callBtn.addEventListener("keydown", function (e) {
      if (e.key === " ") { e.preventDefault(); callBtn.click(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !sheet.hidden) { setCalls(false); callBtn.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (!sheet.hidden && !sheet.contains(e.target) && !callBtn.contains(e.target)) setCalls(false);
    });
    sheet.addEventListener("click", function () { setCalls(false); });
  }

  /* ---- Formulaires (avis, devis) ----------------------------------------- */
  document.querySelectorAll("form[data-form]").forEach(function (form) {
    var msg = form.querySelector(".form-msg");
    /* un champ refusé est signalé (aria-invalid ; data-invalid sur le groupe de la note) jusqu'à sa correction */
    /* Formulaire relié à aucun service d'envoi (action vide ou "#") : les champs sont retirés de l'écran AVANT toute
       saisie et le bloc [data-form-attente] donne les deux numéros. Personne ne remplit une demande qui ne partirait pas. */
    var attente = form.querySelector("[data-form-attente]");
    var cible = form.getAttribute("action");
    if (attente && (!cible || cible === "#")) {
      Array.prototype.forEach.call(attente.parentNode.children, function (el) { if (el !== attente) el.hidden = true; });
      var onglet = form.querySelector(".entaille__onglet");
      if (onglet) onglet.hidden = true;
      attente.hidden = false;
      form.classList.add("fiche--attente");
      /* les mêmes numéros ne sont pas donnés deux fois côte à côte, et le bouton qui mène ici ne promet plus un formulaire */
      var section = form.closest("section") || document;
      Array.prototype.forEach.call(section.querySelectorAll("[data-attente-doublon]"), function (el) { el.hidden = true; });
      Array.prototype.forEach.call(document.querySelectorAll("[data-attente-texte]"), function (el) { el.textContent = el.getAttribute("data-attente-texte"); });
      form.addEventListener("submit", function (e) { e.preventDefault(); });
      return;
    }
    var mark = function (el) {
      if (!el.willValidate) return;
      var bad = !el.validity.valid;
      if (el.type === "radio") {
        var group = el.closest("fieldset");
        if (group) { if (bad) group.setAttribute("data-invalid", ""); else group.removeAttribute("data-invalid"); }
        return;
      }
      if (bad) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
    };
    var recheck = function (e) {
      var el = e.target;
      if (!el || !el.validity) return;
      if (el.hasAttribute("aria-invalid") || el.type === "radio") mark(el);
    };
    form.addEventListener("input", recheck);
    form.addEventListener("change", recheck);
    form.addEventListener("reset", function () {
      form.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
      form.querySelectorAll("[data-invalid]").forEach(function (el) { el.removeAttribute("data-invalid"); });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        for (var i = 0; i < form.elements.length; i++) mark(form.elements[i]);
        form.reportValidity();
        return;
      }
      var endpoint = form.getAttribute("action");
      var btn = form.querySelector("button[type='submit']");
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;

      var done = function (ok, text) {
        if (btn) btn.disabled = false;
        if (!msg) return;
        msg.className = "form-msg " + (ok ? "is-ok" : "is-err");
        msg.textContent = text;
        var calme = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        msg.scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "nearest" });
        if (ok) form.reset();
      };

      if (!endpoint || endpoint === "#") {
        // Pas encore de point de terminaison serveur : on le dit franchement, rien n'est envoyé.
        done(false, "Ce formulaire n’est pas encore relié à un service d’envoi\u00a0: votre message n’a pas été transmis. Appelez-nous au 03\u00a087\u00a000\u00a066\u00a062 (Freyming) ou au 03\u00a087\u00a087\u00a054\u00a032 (Forbach).");
        return;
      }

      var url;
      try { url = new URL(endpoint, location.href); if (url.origin !== new URL(location.href).origin || !/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error("Origine invalide"); }
      catch (_) { done(false, "Le service d’envoi est mal configuré. Votre message n’a pas été transmis. Contactez votre restaurant."); return; }
      fetch(url.href, { method: "POST", body: new FormData(form), credentials: "same-origin", mode: "same-origin", redirect: "error" })
        .then(function (r) {
          if (!r.ok) throw new Error(r.statusText);
          done(true, "Merci\u202f! Votre message a bien été envoyé.");
        })
        .catch(function () {
          done(false, "L’envoi a échoué. Appelez-nous directement au 03\u00a087\u00a000\u00a066\u00a062.");
        });
    });
  });

  /* ---- Note « données » ---------------------------------------------------- */
  var cookie = document.querySelector(".note");
  if (cookie) {
    var KEY = "ocadre-cookies-ok";
    var seen = false;
    try {
      seen = localStorage.getItem(KEY) === "1";
    } catch (err) {
      seen = false;
    }
    if (!seen) {
      cookie.classList.add("is-visible");
      /* Deux états : affichée (la phrase entière et son lien, à toutes les largeurs), puis effacée « is-away »
         au premier défilement, au premier geste ailleurs sur la page (elle ne reste jamais sur un bouton, un menu
         ou une feuille d'appel) ou après 12 s. Le focus clavier la ramène (CSS :focus-within). Elle revient à la
         page suivante tant que « J'ai compris » n'a pas été choisi. */
      var away = function () {
        cookie.classList.add("is-away");
        clearTimeout(timer);
        window.removeEventListener("scroll", onScrollNote);
        document.removeEventListener("pointerdown", onDown, true);
      };
      var timer = setTimeout(away, 12000);
      var onScrollNote = function () {
        if ((window.pageYOffset || document.documentElement.scrollTop || 0) > 60) away();
      };
      var onDown = function (e) {
        if (!cookie.contains(e.target)) away();
      };
      window.addEventListener("scroll", onScrollNote, { passive: true });
      document.addEventListener("pointerdown", onDown, true);
    }
    var ok = cookie.querySelector("button");
    if (ok) {
      ok.addEventListener("click", function () {
        cookie.classList.remove("is-visible");
        try {
          localStorage.setItem(KEY, "1");
        } catch (err) {
          /* stockage indisponible : on ignore */
        }
      });
    }
  }

  /* ---- Année du pied de page ---------------------------------------------- */
  var year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
})();
