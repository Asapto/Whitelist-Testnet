/* O'Cadre — main.js · v6 · ce qui FAIT quelque chose (vanilla JS, sans dépendance)
   Menu du téléphone, lien actif, section active, ouvert / fermé, choix du numéro à appeler, formulaires, filtres à puces,
   note « données », curseurs, année. Le mouvement est dans fx.js. */
(function () {
  "use strict";

  /* ---- Menu (téléphone) : un plein écran, ouvert par le bouton à deux traits de la capsule ------ */
  var root = document.documentElement;
  var toggle = document.querySelector(".capsule__burger");
  var menu = document.getElementById("menu");
  if (toggle && menu) {
    /* html.menu-ouvert : la page derrière ne défile pas ; le reste du document est inerte (le focus reste
       dans la capsule et le menu, qui se suivent dans le DOM) */
    var behind = document.querySelectorAll("main, .pied, .barre, .note, .ct-radio");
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
    };
    toggle.addEventListener("click", function () {
      setNav(!isOpen());
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) {
        setNav(false);
        toggle.focus();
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
    /* l'écran s'élargit (rotation, fenêtre) : le menu n'existe plus au-delà de 900 px, on le referme */
    if (window.matchMedia) {
      var large = window.matchMedia("(min-width: 900px)");
      var onLarge = function () { if (large.matches && isOpen()) setNav(false); };
      if (large.addEventListener) large.addEventListener("change", onLarge);
      else if (large.addListener) large.addListener(onLarge);
    }
  }

  /* ---- « Commander » : sans ticket, on commence par la carte (c'est le lien écrit dans le HTML) ; avec un ticket
     en cours, les mêmes boutons mènent droit à la page Commander ------------------------------------------------ */
  try {
    var tk = JSON.parse(localStorage.getItem("ocadre-commande-v7") || "null");
    if (tk && tk.v === 7 && tk.lignes && tk.lignes.length) {
      document.querySelectorAll("a[data-ticket]").forEach(function (a) { a.setAttribute("href", "commander.html"); });
    }
  } catch (e) { /* stockage indisponible : les liens restent sur la carte */ }

  /* ---- Lien actif : capsule, menu, pied (le HTML le pose déjà ; filet si une page l'oublie) ---- */
  var path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".capsule__liens a, .menu__liens a, .pied__liens a").forEach(function (a) {
    if (a.getAttribute("href") === path) a.setAttribute("aria-current", "page");
  });

  /* confirme au <head> que ce script tourne : sinon il retire html.js après 3 s et le lien « Menu » revient */
  /* « js » est reposée ici aussi : si ce script arrive après les 3 s, le bouton de menu revient avec lui */
  root.classList.add("js", "js-ok");

  /* ---- Navigation de la carte, sommaire des mentions légales (section active) --- */
  var menuLinks = document.querySelectorAll(".carte-nav--ancres a[href^='#'], .sommaire a[href^='#']");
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

  /* ---- Ouvert / fermé en ce moment (menu, et partout où [data-open-status] est posé) ------------------------------
     Heure de Paris, pas celle de l'appareil. Trois restaurants, des midis différents :
     Forbach ferme le dimanche midi ; Betting et Saint-Avold ferment le samedi midi et le dimanche midi.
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

  var statuses = document.querySelectorAll("[data-open-status]");
  if (statuses.length) {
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
      text = "Forbach ouvert en ce moment · Betting et Saint\u2011Avold dès " + H1730;
    } else {
      open = true;
      text = "Ouvert en ce moment";
    }
    /* la pastille se colore en CSS : [data-open="1"|"0"] sur le parent (.etat) ; sans attribut, elle reste neutre */
    statuses.forEach(function (status) {
      status.textContent = text;
      if (status.parentNode) {
        if (open === null) status.parentNode.removeAttribute("data-open");
        else status.parentNode.setAttribute("data-open", open ? "1" : "0");
      }
    });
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
        done(false, "Ce formulaire n’est pas encore relié à un service d’envoi\u00a0: votre message n’a pas été transmis. Appelez-nous au 03\u00a087\u00a000\u00a066\u00a062 (Freyming\u2011Merlebach, Saint\u2011Avold) ou au 03\u00a087\u00a087\u00a054\u00a032 (Forbach).");
        return;
      }

      fetch(endpoint, { method: "POST", body: new FormData(form) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.statusText);
          done(true, "Merci\u202f! Votre message a bien été envoyé.");
        })
        .catch(function () {
          done(false, "L’envoi a échoué. Appelez-nous directement au 03\u00a087\u00a000\u00a066\u00a062.");
        });
    });
  });

  /* ---- Note « données » ----------------------------------------------------
     Une bande dans le flux, tout en haut du document : elle ne recouvre rien. Le <head> pose html.note-vue avant
     le premier rendu si elle a déjà été lue. « J'ai compris » l'enlève et s'en souvient (même clé qu'en v5). */
  var cookie = document.querySelector(".note");
  if (cookie) {
    var KEY = "ocadre-cookies-ok";
    var ok = cookie.querySelector("button");
    if (ok) {
      ok.addEventListener("click", function () {
        root.classList.add("note-vue");
        try {
          localStorage.setItem(KEY, "1");
        } catch (err) {
          /* stockage indisponible : la note reviendra à la page suivante */
        }
        var suite = document.querySelector(".capsule__marque");
        if (suite) suite.focus({ preventScroll: true }); /* le bouton disparaît : le focus passe à l'élément suivant */
      });
    }
  }

  /* ---- Curseurs : la part remplie de la glissière (--v) -------------------- */
  document.querySelectorAll(".curseur input[type='range']").forEach(function (r) {
    var fill = function () {
      var min = parseFloat(r.min) || 0, max = parseFloat(r.max);
      if (isNaN(max)) max = 100;
      r.style.setProperty("--v", (max > min ? ((parseFloat(r.value) - min) / (max - min)) * 100 : 0).toFixed(2) + "%");
    };
    r.addEventListener("input", fill);
    fill();
  });

  /* ---- Filtre à puces (avis, questions) -----------------------------------
     <div class="puces" data-filtre="id-de-la-liste" hidden> <button class="puce" data-theme="pizzas" aria-pressed="false">…
     Chaque enfant de la liste porte data-themes="pizzas service". La rangée de puces est masquée dans le HTML :
     sans ce script, tout reste affiché. Le compte est annoncé dans [data-filtre-compte] (role="status"). */
  document.querySelectorAll("[data-filtre]").forEach(function (box) {
    var liste = document.getElementById(box.getAttribute("data-filtre"));
    var puces = box.querySelectorAll(".puce[data-theme]");
    if (!liste || !puces.length) return;
    var compte = box.parentNode.querySelector("[data-filtre-compte]") || (box.parentNode.parentNode && box.parentNode.parentNode.querySelector("[data-filtre-compte]"));
    var applique = function (theme, annonce) {
      var n = 0;
      for (var i = 0; i < liste.children.length; i++) {
        var el = liste.children[i];
        var themes = (el.getAttribute("data-themes") || "").split(" ");
        var vu = !theme || themes.indexOf(theme) >= 0;
        el.hidden = !vu;
        if (vu && el.getAttribute("data-themes") !== null && !el.classList.contains("pg-avis--photo")) n++;
      }
      puces.forEach(function (p) {
        p.setAttribute("aria-pressed", p.getAttribute("data-theme") === theme ? "true" : "false");
      });
      if (compte && (annonce || !compte.classList.contains("sr"))) {
        compte.textContent = n + "\u00a0" + (n > 1 ? compte.getAttribute("data-plusieurs") : compte.getAttribute("data-un"));
      }
    };
    puces.forEach(function (p) {
      p.addEventListener("click", function () { applique(p.getAttribute("data-theme"), true); });
    });
    box.hidden = false;
    applique("", false);
  });

  /* ---- Année du pied de page ---------------------------------------------- */
  var year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
})();
