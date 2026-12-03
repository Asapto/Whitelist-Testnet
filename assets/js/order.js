/* O'Cadre — commande en ligne (vanilla JS, sans dépendance)
   Flux : secteur & mode → carte → panier → coordonnées & créneau → appel (ou SMS si activé, ou copie).
   Les données viennent de assets/data/menu.json. Le panier est conservé dans localStorage.
   Le même fichier remplit carte.html en lecture seule (blocs [data-carte-cats]).
   Rien n'est envoyé au restaurant tant que le client n'a pas appelé (ou envoyé le SMS, si
   menu.json → commande.sms_commande est vrai), sauf si commande.endpoint est renseigné.
   Heure : toujours celle de Paris. Jours fériés : seul le soir est connu comme ouvert. */
(function () {
  "use strict";

  var STORE_KEY = "ocadre-order";
  var MENU = null;
  var state = { secteur: null, mode: "livraison", cart: [], slot: null, step: 1 };
  var REDUCE = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var NNBSP = " "; /* espace fine insécable : avant € ? ! ; % et dans « 11 h 30 » */
  var NBSP = " ";
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  /* le repère : trois carrés concentriques (panier vide et tête du ticket, nulle part ailleurs sur la page) */
  function mark() {
    return '<svg class="mark" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="3" stroke="currentColor" stroke-width="1.5" opacity=".45"/>' +
      '<rect class="mark__ring" x="10" y="10" width="28" height="28" rx="2" stroke="currentColor" stroke-width="2"/><rect x="19" y="19" width="10" height="10" fill="currentColor"/></svg>';
  }

  /* ---------- l'heure de Paris, les jours fériés (même bloc que dans main.js) ---------- */
  /* une Date dont les champs locaux sont l'heure de Paris, quel que soit le fuseau de l'appareil */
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

  /* ---------- utilitaires ---------- */
  /* prix à l'écran (espace fine insécable) et prix en texte brut (SMS, copie) */
  function money(n) {
    return n.toFixed(2).replace(".", ",") + NNBSP + (MENU.devise || "€");
  }
  function moneyTxt(n) {
    return n.toFixed(2).replace(".", ",") + " " + (MENU.devise || "€");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* micro-typographie à l'affichage : les données restent simples, l'écran est composé */
  function typo(s) {
    return String(s == null ? "" : s)
      .replace(/'/g, "’")
      .replace(/Freyming-Merlebach/g, "Freyming\u2011Merlebach")
      .replace(/Saint-Avold/g, "Saint\u2011Avold")
      .replace(/(\d) (cl|L)\b/g, "$1" + NBSP + "$2")
      .replace(/ ([?!;%€])/g, NNBSP + "$1")
      .replace(/ :/g, NBSP + ":");
  }
  function T(s) { return esc(typo(s)); }
  function tel(s) { return esc(String(s).replace(/ /g, NBSP)); }
  /* « 17:30 » → « 17 h 30 », « 12:00 » → « 12 h » */
  function hfmt(t) {
    var p = t.split(":");
    return parseInt(p[0], 10) + NNBSP + "h" + (p[1] === "00" ? "" : NNBSP + p[1]);
  }
  /* recherche : sans accents ni ligatures, « creme » trouve « crème » */
  function norm(s) {
    s = String(s || "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[\u2019\u2011]/g, function (c) { return c === "\u2019" ? "'" : "-"; });
    return s.normalize ? s.normalize("NFD").replace(/[̀-ͯ]/g, "") : s;
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ secteur: state.secteur, mode: state.mode, cart: state.cart }));
    } catch (e) { /* stockage indisponible */ }
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved.secteur) state.secteur = saved.secteur;
      if (saved.mode) state.mode = saved.mode;
      if (Array.isArray(saved.cart)) state.cart = saved.cart;
    } catch (e) { /* ignoré */ }
  }
  /* la commande préparée : gardée pour l'onglet, tant qu'elle n'est pas remplacée (rechargement, retour arrière) */
  var LAST_KEY = "ocadre-last-order";
  function keepOrder(order, sent) {
    try { sessionStorage.setItem(LAST_KEY, JSON.stringify({ t: Date.now(), order: order, sent: !!sent })); } catch (e) { /* ignoré */ }
  }
  function dropOrder() {
    try { sessionStorage.removeItem(LAST_KEY); } catch (e) { /* ignoré */ }
  }
  function keptOrder() {
    try {
      var k = JSON.parse(sessionStorage.getItem(LAST_KEY) || "null");
      if (k && k.order && Date.now() - k.t < 3 * 3600 * 1000) return k;
    } catch (e) { /* ignoré */ }
    return null;
  }
  /* un secteur sans adresse de rue (Saint-Avold) : le lieu de retrait n'est pas connu, on ne l'invente pas */
  function hasPlace(s) { return !!(s && s.adresse); }
  function sector() {
    return MENU.secteurs.filter(function (s) { return s.id === state.secteur; })[0] || null;
  }
  function findItem(id) {
    for (var i = 0; i < MENU.categories.length; i++) {
      var cat = MENU.categories[i];
      for (var j = 0; j < cat.items.length; j++) {
        if (cat.items[j].id === id) return { item: cat.items[j], cat: cat };
      }
    }
    return null;
  }
  function param(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : null;
  }
  /* défilement : sous l'en-tête fixe ; « tabs » ajoute la barre d'onglets collante (hauteurs lues à l'écran) */
  function topOffset(tabs) {
    var h = $(".entete"), t = tabs ? $(".carte-tools") : null;
    return (h ? h.offsetHeight : 80) + (t ? t.offsetHeight : 0);
  }
  function scrollTo(el, tabs) {
    if (!el) return;
    var top = el.getBoundingClientRect().top + window.pageYOffset - topOffset(tabs) - (tabs ? 12 : 8);
    window.scrollTo({ top: Math.max(0, top), behavior: REDUCE ? "auto" : "smooth" });
  }
  function modeLabel() { return state.mode === "livraison" ? "Livraison" : "À emporter"; }

  /* ---------- totaux ---------- */
  function subtotal() {
    return state.cart.reduce(function (sum, l) { return sum + l.prix * l.qty; }, 0);
  }
  /* Frais / minimum / seuil de gratuité : utilisés seulement une fois confirmés par O'Cadre (menu.json : livraison_validee) */
  function livraisonValidee() { return MENU.livraison_validee === true; }
  function horsLivraison() { return state.mode === "livraison" && !livraisonValidee(); }
  function deliveryFee() {
    var s = sector();
    if (!livraisonValidee() || !s || state.mode !== "livraison" || !state.cart.length) return 0;
    var liv = s.livraison || {};
    if (liv.gratuite_des && subtotal() >= liv.gratuite_des) return 0;
    return liv.frais || 0;
  }
  function total() { return subtotal() + deliveryFee(); }
  function count() { return state.cart.reduce(function (n, l) { return n + l.qty; }, 0); }
  function minimumOk() {
    var s = sector();
    if (!livraisonValidee() || !s || state.mode !== "livraison") return true;
    return subtotal() >= ((s.livraison || {}).minimum || 0);
  }

  /* ---------- étape 1 : secteur & mode ---------- */
  function renderSectors() {
    var wrap = $("#secteurs");
    wrap.innerHTML = MENU.secteurs.map(function (s, i) {
      var active = s.id === state.secteur;
      return '<button type="button" class="secteur sector-pick' + (active ? " is-active" : "") + '" data-secteur="' + esc(s.id) + '" aria-pressed="' + (active ? "true" : "false") + '">' +
        '<span class="secteur__no">' + ("0" + (i + 1)).slice(-2) + " · " + esc(s.codes_postaux[0] || "") + "</span>" +
        /* trait d'union insécable + <wbr> : « Freyming‑ / Merlebach » se coupe là, et nulle part ailleurs */
        '<span class="secteur__nom sector-pick__name">' + T(s.nom).replace(/\u2011/g, "\u2011<wbr>") + "</span>" +
        "</button>";
    }).join("");
    $$(".sector-pick", wrap).forEach(function (b) {
      b.addEventListener("click", function () {
        state.secteur = b.getAttribute("data-secteur");
        cpSet = false;
        $("#cp").value = "";
        setCpMsg("", "");
        save();
        renderSectors();
        renderSectorInfo();
        renderCart();
        /* le focus reste sur le carré choisi, que le rendu vient de recréer */
        var again = $('.sector-pick[data-secteur="' + state.secteur + '"]', wrap);
        if (again) again.focus();
        /* la suite est amenée à l'écran : sur téléphone, « Voir la carte » arrivait sous le socle du panier */
        var nx = $("#etape1-suivant");
        if (nx && !nx.disabled && nx.scrollIntoView) nx.scrollIntoView({ block: "nearest", behavior: REDUCE ? "auto" : "smooth" });
      });
    });
    $$(".mode-pick").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-mode") === state.mode);
      b.setAttribute("aria-pressed", b.getAttribute("data-mode") === state.mode ? "true" : "false");
    });
  }
  function setCpMsg(text, cls) {
    var msg = $("#cp-msg");
    msg.textContent = text;
    msg.className = "cp-msg" + (cls ? " " + cls : "");
  }

  /* le champ « code postal ou commune » : on compare sans accents, traits d'union, apostrophes ni espaces doubles ;
     « st » / « ste » valent « saint » / « sainte ». Renvoie { s: secteur } si un seul secteur correspond,
     { wait: true } s'il faut continuer à écrire, { none: true } si rien ne correspond. */
  var cpSet = false; /* le secteur courant vient-il du champ ? (alors une saisie inconnue l'efface) */
  function plain(v) {
    return norm(v).replace(/[-'’.]/g, " ").replace(/\bste? /g, function (m) { return m.length === 3 ? "saint " : "sainte "; }).replace(/\s+/g, " ").trim();
  }
  function detectSector(value) {
    var raw = String(value || "").trim();
    if (!raw) return { wait: true };
    var digits = raw.replace(/\s/g, "");
    if (/^\d+$/.test(digits)) {
      if (digits.length < 5) return { wait: true };
      var byCp = MENU.secteurs.filter(function (s) { return s.codes_postaux.indexOf(digits.slice(0, 5)) >= 0; });
      return byCp.length ? { s: byCp[0] } : { none: true };
    }
    var v = plain(raw);
    if (v.length < 2) return { wait: true };
    var hits = [], exact = null;
    MENU.secteurs.forEach(function (s) {
      s.communes.forEach(function (c) {
        var pc = plain(c);
        if (pc === v) exact = s;
        if (pc.indexOf(v) === 0 && hits.indexOf(s) < 0) hits.push(s);
      });
    });
    if (exact) return { s: exact };
    if (hits.length === 1) return { s: hits[0] };
    return hits.length ? { wait: true, many: true } : { none: true };
  }
  /* le message sous le champ : une proposition, pas une promesse (zones à confirmer tant que livraison_validee est faux) */
  function cpMessage(s) {
    if (state.mode !== "livraison") return "Secteur proposé : " + s.restaurant + ".";
    return livraisonValidee() ? "Vous êtes livré par " + s.restaurant + "." : "Secteur proposé : " + s.nom + ". Zone de livraison à confirmer avec le restaurant.";
  }

  function renderSectorInfo() {
    var box = $("#secteur-info");
    var s = sector();
    var next = $("#etape1-suivant");
    document.body.classList.toggle("has-secteur", !!s);
    renderContext();
    if (!s) {
      box.hidden = true;
      box.innerHTML = "";
      next.disabled = true;
      return;
    }
    var open = isOpenNow(s);
    var liv = s.livraison || {};
    var reopen = open ? "" : nextOpening(s);
    var now = parisNow();
    /* jour férié avant le service du soir : on ne dit ni « ouvert » ni « fermé » pour le midi, on ne le sait pas */
    var ferie = !open && isHoliday(now) && now.getHours() * 60 + now.getMinutes() < hm(s.horaires.soir[0]);
    box.hidden = false;
    box.innerHTML =
      (ferie
        ? '<p class="secteur-info__state"><span class="dot" aria-hidden="true"></span>Jour férié<span> · ouvert ce soir dès ' + hfmt(s.horaires.soir[0]) + "</span></p>"
        : '<p class="secteur-info__state" data-open="' + (open ? "1" : "0") + '"><span class="dot" aria-hidden="true"></span>' +
          (open ? "Ouvert en ce moment" : "Fermé en ce moment" + (reopen ? "<span> · réouverture " + reopen + "</span>" : "")) + "</p>") +
      "<p><strong>" + T(s.restaurant) + "</strong>" + (hasPlace(s) ? " · " + T(s.adresse) : " · secteur desservi") + ' · <a class="lien tel6" href="tel:' + esc(s.tel_lien) + '">' + tel(s.telephone) + "</a></p>" +
      '<p class="secteur-info__fine">' +
      (open ? "" : "Vous pouvez commander dès maintenant" + NBSP + ": vous choisissez votre créneau à l’étape 3. ") +
      (state.mode === "livraison"
        ? (livraisonValidee()
          ? "Livraison " + money(liv.frais || 0) + (liv.gratuite_des ? ", offerte dès " + money(liv.gratuite_des) : "") + (liv.minimum ? " · minimum " + money(liv.minimum) : "") + "."
          : "Livraison" + NBSP + ": zone et conditions à confirmer avec le restaurant.")
        : (hasPlace(s)
          ? "À emporter" + NBSP + ": retrait au restaurant à l’heure choisie."
          : "À emporter" + NBSP + ": lieu de retrait à confirmer avec le restaurant au " + tel(s.telephone) + ".")) + "</p>";
    next.disabled = false;
  }
  /* la ligne de contexte (« 57600 · Livraison · Forbach · Modifier ») : téléphone une fois le secteur validé, et étape 3 */
  function renderContext() {
    var s = sector();
    var ctx = $("#ctx");
    if (!ctx) return;
    ctx.hidden = !s;
    if (s) {
      $("#ctx-cp").textContent = s.codes_postaux[0] || "";
      $("#ctx-label").textContent = modeLabel() + " · " + typo(s.nom);
    }
    var aside = $("#recap-mode-aside");
    if (aside) aside.textContent = s ? modeLabel() + " · " + typo(s.nom) : "";
    var bar = $("#bar-ctx");
    if (bar) bar.textContent = s ? modeLabel() + " · " + typo(s.nom) : "Livré ou à emporter";
  }
  /* posée sur <html> : le <head> de commander.html la pose avant le premier affichage quand le secteur
     est déjà connu (lien de l'accueil, visite précédente), pour que rien ne saute à l'arrivée du JSON */
  function setLocated(on) {
    document.documentElement.classList.toggle("is-located", !!on);
  }
  /* rouvrir l'étape 1 (bouton « Modifier », ou panier validé sans secteur) */
  function editLocation(message) {
    if (document.body.classList.contains("is-checkout")) leaveCheckout(true);
    setLocated(false);
    setStep(1);
    toggleDrawer(false);
    scrollTo($(".order-hero"));
    if (message) setCpMsg(message, "is-err");
    setTimeout(function () {
      var f = message ? $("#cp") : ($(".sector-pick.is-active") || $(".mode-pick.is-active"));
      if (f) f.focus({ preventScroll: true });
    }, REDUCE ? 0 : 350);
  }

  /* ---------- horaires & créneaux ---------- */
  function hm(str) { var p = str.split(":"); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
  function windowsFor(s, date) {
    var day = date.getDay();
    var wins = [];
    /* jour férié : seul le soir est proposé (le midi n'est pas confirmé) */
    if ((s.horaires.ferme_midi || []).indexOf(day) < 0 && !isHoliday(date)) wins.push(s.horaires.midi);
    wins.push(s.horaires.soir);
    return wins;
  }
  function isOpenNow(s) {
    var now = parisNow();
    var m = now.getHours() * 60 + now.getMinutes();
    return windowsFor(s, now).some(function (w) { return m >= hm(w[0]) && m < hm(w[1]); });
  }
  var DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  var MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  /* prochaine ouverture, calculée sur les horaires de menu.json uniquement */
  function nextOpening(s) {
    var now = parisNow();
    var m = now.getHours() * 60 + now.getMinutes();
    for (var i = 0; i < 3; i++) {
      var d = parisNow();
      d.setDate(now.getDate() + i);
      var wins = windowsFor(s, d);
      for (var w = 0; w < wins.length; w++) {
        if (i === 0 && hm(wins[w][0]) <= m) continue;
        return (i === 0 ? "" : i === 1 ? "demain " : DAYS[d.getDay()] + " ") + "à" + NBSP + hfmt(wins[w][0]);
      }
    }
    return "";
  }
  function slotsFor(s, date, isToday) {
    var step = MENU.commande.pas_creneau_min || 15;
    var lead = MENU.commande.delai_preparation_min || 30;
    var now = parisNow();
    var minM = isToday ? now.getHours() * 60 + now.getMinutes() + lead : 0;
    var out = [];
    windowsFor(s, date).forEach(function (w) {
      for (var m = hm(w[0]); m <= hm(w[1]); m += step) {
        if (m < minM) continue;
        out.push(("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2));
      }
    });
    return out;
  }
  function renderSlots() {
    var s = sector();
    var daySel = $("#jour");
    var timeSel = $("#heure");
    if (!s) return;
    var days = [];
    for (var i = 0; i <= (MENU.commande.jours_a_l_avance || 2); i++) {
      var d = parisNow();
      d.setDate(d.getDate() + i);
      var slots = slotsFor(s, d, i === 0);
      var dn = i === 0 ? "Aujourd’hui" : i === 1 ? "Demain" : DAYS[d.getDay()].charAt(0).toUpperCase() + DAYS[d.getDay()].slice(1);
      /* aucun créneau : aujourd'hui, c'est qu'il est trop tard ; il n'y a pas de notion de « complet » */
      days.push({ date: d, slots: slots, ferie: isHoliday(d), off: i === 0 ? "plus de créneau" : "fermé", label: dn + " " + d.getDate() + " " + MONTHS[d.getMonth()] });
    }
    daySel.innerHTML = days.map(function (d, i) {
      return '<option value="' + i + '"' + (d.slots.length ? "" : " disabled") + ">" + esc(d.label) + (d.slots.length ? "" : " — " + d.off) + "</option>";
    }).join("");
    var first = days.findIndex(function (d) { return d.slots.length; });
    daySel.value = first >= 0 ? first : 0;
    function fillTimes() {
      var d = days[parseInt(daySel.value, 10)] || days[0];
      timeSel.innerHTML = d.slots.length
        ? '<option value="">Choisir une heure</option>' + d.slots.map(function (t) { return "<option>" + t + "</option>"; }).join("")
        : "<option value=''>Aucun créneau</option>";
      timeSel.disabled = !d.slots.length;
    }
    /* les touches de créneau : les deux <select> restent la source du formulaire, les touches les pilotent */
    function chips(focus) {
      var box = $("#slots");
      if (!box) return;
      var cur = days[parseInt(daySel.value, 10)] || days[0];
      box.innerHTML =
        '<div class="slots__days" role="group" aria-label="Jour">' + days.map(function (d, i) {
          var on = String(i) === String(daySel.value);
          return '<button type="button" data-day="' + i + '"' + (d.slots.length ? "" : " disabled") + ' aria-pressed="' + (on ? "true" : "false") + '"' + (on ? ' class="is-on"' : "") + ">" +
            T(d.label) + (d.slots.length ? (d.ferie ? "<small>jour férié</small>" : "") : "<small>" + d.off + "</small>") + "</button>";
        }).join("") + "</div>" +
        /* deux services, deux rangées : le midi, puis le soir (coupure à 16 h, entre les deux plages de menu.json) */
        ([["Midi", function (t) { return hm(t) < 960; }], ["Soir", function (t) { return hm(t) >= 960; }]].map(function (g) {
          var list = cur.slots.filter(g[1]);
          if (!list.length) return "";
          return '<div class="slots__times" role="group" aria-label="' + g[0] + '"><span class="slots__when">' + g[0] + "</span>" + list.map(function (t) {
            var on = timeSel.value === t;
            return '<button type="button" class="slots__h' + (on ? " is-on" : "") + '" data-time="' + t + '" aria-pressed="' + (on ? "true" : "false") + '">' + hfmt(t) + "</button>";
          }).join("") + "</div>";
        }).join("") || '<p class="slots__note">Aucun créneau ce jour-là.</p>') +
        (cur.ferie ? '<p class="slots__note">Jour férié' + NBSP + ": commande en ligne pour le soir seulement. Pour le midi, appelez le restaurant au " + tel(s.telephone) + ".</p>" : "");
      $$("[data-day]", box).forEach(function (b) {
        b.addEventListener("click", function () { daySel.value = b.getAttribute("data-day"); fillTimes(); chips("[data-day].is-on"); });
      });
      $$("[data-time]", box).forEach(function (b) {
        b.addEventListener("click", function () { timeSel.value = b.getAttribute("data-time"); slotError(""); chips("[data-time].is-on"); });
      });
      if (focus) { var f = $(focus, box); if (f) f.focus({ preventScroll: true }); }
    }
    daySel.onchange = function () { fillTimes(); chips(); };
    timeSel.onchange = function () { if (timeSel.value) slotError(""); chips(); };
    fillTimes();
    chips();
    slotError("");
    $("#slot-help").textContent = state.mode === "livraison"
      ? "Créneau de livraison souhaité *"
      : (hasPlace(s) ? "Heure de retrait souhaitée au restaurant *" : "Heure de retrait souhaitée * (lieu à confirmer avec le restaurant)");
  }
  function slotError(text) {
    var m = $("#slots-msg");
    if (m) m.textContent = text;
    var box = $("#slots");
    if (box) box.classList.toggle("is-err", !!text);
  }

  /* ---------- étape 2 : carte ---------- */
  /* étiquettes factuelles, discrètes (du texte et un petit carré). « Populaire » n'est pas affiché :
     aucune donnée de vente ne le fonde. */
  function badge(item) {
    var b = [];
    if (item.veg) b.push('<span class="item__tag item__tag--veg">Végétarien</span>');
    if (item.epice) b.push('<span class="item__tag item__tag--epice">Épicé</span>');
    return b.join("");
  }
  /* en-tête de chapitre : petit tirage (jamais plus large que sa source), numéro et nombre de choix en capitales
     mono, titre léger, sous-titre gris */
  function catHead(c, i) {
    var w = c.image_largeur || 0;
    return '<header class="cat__head' + (c.image ? "" : " cat__head--nu") + '">' +
      (c.image ? '<img class="cat__ph" src="' + esc(c.image) + '" alt="" width="' + w + '" height="' + w + '" loading="lazy" decoding="async">' : "") +
      '<div class="cat__ttl"><p class="mono">' + ("0" + (i + 1)).slice(-2) + " · " + c.items.length + NBSP + 'choix</p><h3>' + T(c.nom) + "</h3><p>" + T(c.sous_titre || "") + "</p></div>" +
      /* tant que les tarifs ne sont pas validés, la mention accompagne les prix de chaque chapitre */
      (MENU.tarifs_valides === true ? "" : '<p class="mono cat__n">Prix indicatifs</p>') +
      "</header>";
  }
  function renderMenu() {
    var nav = $("#carte-nav");
    var wrap = $("#carte-liste");
    nav.innerHTML = MENU.categories.map(function (c) {
      return '<a class="puce" href="#cat-' + esc(c.id) + '">' + T(c.nom) + " <sup>" + c.items.length + "</sup></a>";
    }).join("");
    wrap.innerHTML = MENU.categories.map(function (c, i) {
      return '<section class="cat" id="cat-' + esc(c.id) + '" aria-label="' + T(c.nom) + '">' + catHead(c, i) +
        '<div class="items">' + c.items.map(function (it) { return itemCard(it, c); }).join("") + "</div>" +
        "</section>";
    }).join("");
    $$(".item__add", wrap).forEach(function (b) {
      b.addEventListener("click", function () { onAdd(b.getAttribute("data-id")); });
    });
    $$("a", nav).forEach(function (a) {
      a.addEventListener("click", function (e) {
        var target = document.getElementById(a.getAttribute("href").slice(1));
        if (!target) return;
        e.preventDefault();
        scrollTo(target, true);
        if (history.replaceState) history.replaceState(null, "", a.getAttribute("href"));
      });
    });
    /* l'onglet actif : le chapitre qui couvre la ligne située sous la barre d'onglets ; le premier par défaut */
    var links = $$("a", nav);
    var cats = $$(".cat", wrap);
    var current = null, ticking = false;
    function spy() {
      ticking = false;
      var line = topOffset(true) + 40, on = null;
      for (var i = 0; i < cats.length; i++) {
        if (cats[i].hidden) continue;
        if (!on) on = cats[i];
        if (cats[i].getBoundingClientRect().top <= line) on = cats[i];
      }
      if (!on || on === current) return;
      current = on;
      links.forEach(function (a) {
        var is = a.getAttribute("href") === "#" + on.id;
        a.classList.toggle("is-active", is);
        if (is) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        if (is && nav.scrollTo) nav.scrollTo({ left: Math.max(0, a.offsetLeft - 20), behavior: REDUCE ? "auto" : "smooth" });
      });
    }
    window.addEventListener("scroll", function () {
      if (!ticking && window.requestAnimationFrame) { ticking = true; window.requestAnimationFrame(spy); }
    }, { passive: true });
    spy();
  }
  /* une ligne de la carte : nom, composition, étiquettes, prix, bouton « + » carré de 44 px */
  function itemCard(it, cat, readOnly, level) {
    var hx = "h" + (level || 4); /* niveau de titre : sous le chapitre (h3) à la commande, sous la famille ou la sous-famille sur carte.html */
    var hasOpts = (cat.options || []).length > 0;
    var showPrice = !readOnly || MENU.tarifs_valides === true;
    return '<article class="item' + (readOnly ? " item--lecture" : "") + '" data-id="' + esc(it.id) + '" data-name="' + esc(norm(it.nom + " " + it.desc)) + '">' +
      '<div class="item__body">' +
      "<" + hx + ' class="item__name">' + T(it.nom) + "</" + hx + ">" +
      '<p class="item__desc">' + T(it.desc) + "</p>" +
      (badge(it) ? '<p class="item__tags">' + badge(it) + "</p>" : "") +
      "</div>" +
      (showPrice ? '<span class="item__price">' + money(it.prix) + "</span>" : "") +
      (readOnly ? "" :
        '<button type="button" class="item__add" data-id="' + esc(it.id) + '" data-label="' + (hasOpts ? "Choisir " : "Ajouter ") + T(it.nom) + ", " + money(it.prix) + '" aria-label="' + (hasOpts ? "Choisir " : "Ajouter ") + T(it.nom) + ", " + money(it.prix) + '"' + (hasOpts ? ' aria-haspopup="dialog"' : "") + ">" +
        PLUS + '<b class="item__n" aria-hidden="true"></b></button>') +
      "</article>";
  }
  function filterMenu(q) {
    q = norm(q.trim());
    $$(".item").forEach(function (el) {
      el.hidden = q !== "" && el.getAttribute("data-name").indexOf(q) < 0;
    });
    var any = false;
    $$(".cat").forEach(function (sec) {
      sec.hidden = $$(".item", sec).every(function (el) { return el.hidden; });
      if (!sec.hidden) any = true;
    });
    $("#carte-vide").hidden = any;
    document.body.classList.toggle("is-searching", q !== "");
    /* la liste raccourcit : on garde le client sur la carte (sinon il se retrouve sur le pied de page) */
    var top = $("#carte").getBoundingClientRect().top;
    if (top < -40) window.scrollTo({ top: top + window.pageYOffset - topOffset(false), behavior: "auto" });
  }

  /* ---------- modale d'options ---------- */
  var modal, modalItem, lastFocus = null;
  function onAdd(id) {
    var found = findItem(id);
    if (!found) return;
    var opts = found.cat.options || [];
    if (!opts.length) {
      addLine(found.item, {}, 1, "");
      return;
    }
    openModal(found.item, opts);
  }
  var QTY_MAX = 20; /* au-delà, c'est une commande de groupe : mieux vaut appeler */
  function modalQty() { return Math.min(QTY_MAX, Math.max(1, parseInt($("#modal-qty").value, 10) || 1)); }
  function modalTotal() {
    if (!modalItem) return;
    var q = modalQty();
    $("#modal-ok").innerHTML = "<span>Ajouter</span><b>" + money(modalItem.prix * q) + "</b>";
  }
  function openModal(item, optKeys) {
    modal = $("#modal");
    modalItem = item;
    $("#modal-title").textContent = typo(item.nom);
    $("#modal-desc").textContent = typo(item.desc);
    $("#modal-price").textContent = money(item.prix);
    $("#modal-options").innerHTML = optKeys.map(function (k) {
      var o = MENU.options[k];
      return '<fieldset class="opt opt--' + esc(k) + '"><legend>' + T(o.label) + "</legend><div class=\"opt__choices\">" +
        o.choix.map(function (c, i) {
          var id = "opt-" + k + "-" + i;
          return '<input type="radio" name="' + esc(k) + '" id="' + id + '" value="' + esc(c) + '"' + (c === o.defaut ? " checked" : "") + '><label for="' + id + '">' + T(c) + "</label>";
        }).join("") + "</div></fieldset>";
    }).join("");
    $("#modal-qty").value = 1;
    $("#modal-note").value = "";
    modalTotal();
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    setTimeout(function () { var f = $("input[type=radio]:checked", modal) || $("#modal-qty"); f && f.focus(); }, 30);
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    /* le focus revient au bouton qui a ouvert la modale */
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
    lastFocus = null;
  }
  function confirmModal() {
    var options = {};
    $$("fieldset", $("#modal-options")).forEach(function (fs) {
      var checked = $("input:checked", fs);
      if (checked) options[checked.name] = checked.value;
    });
    var qty = modalQty();
    addLine(modalItem, options, qty, $("#modal-note").value.trim());
    closeModal();
  }

  /* ---------- panier ---------- */
  function optLabel(options) {
    return Object.keys(options).map(function (k) { return options[k]; }).join(" · ");
  }
  function addLine(item, options, qty, note) {
    var key = item.id + "|" + optLabel(options) + "|" + note;
    var existing = state.cart.filter(function (l) { return l.key === key; })[0];
    if (existing) existing.qty += qty;
    else state.cart.push({ key: key, id: item.id, nom: item.nom, prix: item.prix, qty: qty, options: options, note: note });
    save();
    renderCart();
    flashCart(item.nom);
  }
  function changeQty(key, delta) {
    var idx = -1, nom = "", reste = 0;
    state.cart.forEach(function (l, i) { if (l.key === key) { idx = i; nom = l.nom; reste = l.qty + delta; } });
    state.cart = state.cart.map(function (l) {
      if (l.key === key) l.qty += delta;
      return l;
    }).filter(function (l) { return l.qty > 0; });
    save();
    renderCart();
    /* l'annonce (zone « status ») suit aussi les retraits, pas seulement les ajouts */
    if (nom) {
      var st = $("#toast"), n = count();
      if (st) st.textContent = (reste > 0 ? typo(nom) + NBSP + ": quantité " + reste + ". " : "Retiré de la commande" + NBSP + ": " + typo(nom) + ". ") + n + (n > 1 ? " articles." : " article.");
    }
    /* le rendu recrée les boutons : le focus revient sur le même, ou sur la ligne voisine si celle-ci a disparu */
    var btns = $$('.ligne__qty button[data-d="' + delta + '"]');
    var same = btns.filter(function (b) { return b.getAttribute("data-key") === key; })[0];
    var f = same || btns[Math.min(idx, btns.length - 1)] || $("#panier-voir-carte") || $("#panier-fermer");
    if (f && f.offsetWidth) f.focus({ preventScroll: true });
    /* panier vidé sur grand écran (ni tiroir ni bouton visibles) : le focus va à la recherche, pas au <body> */
    else if (!state.cart.length) { var r = $("#recherche"); if (r && r.offsetWidth) r.focus({ preventScroll: true }); }
  }
  /* pas de bandeau qui recouvre le bouton suivant : la ligne se cadre, le compteur réagit,
     et l'annonce part dans la zone « status » (lecteurs d'écran) */
  function flashCart(name) {
    var t = $("#toast");
    t.textContent = "";
    setTimeout(function () { t.textContent = "Ajouté à la commande : " + typo(name) + ". " + count() + (count() > 1 ? " articles." : " article."); }, 30);
    [$("#cart-bar"), $("#panier-count")].forEach(function (el) {
      if (!el) return;
      el.classList.remove("bump");
      void el.offsetWidth;
      el.classList.add("bump");
    });
  }
  function renderCart() {
    var s = sector();
    var lines = $("#panier-lignes");
    var n = count();
    if (!state.cart.length) {
      lines.innerHTML = '<div class="panier__vide"><img class="panier__fil" src="assets/img/3d/tomate-fil.webp" alt="" width="900" height="900" loading="lazy" decoding="async">' +
        "<strong>Rien dans le cadre.</strong>" +
        '<span>Touchez <i class="plus-ex" aria-hidden="true">+</i><span class="sr">le bouton plus</span> sur un plat pour commencer.</span>' +
        '<button type="button" class="btn btn--sombre" id="panier-voir-carte">Voir la carte</button></div>';
      $("#panier-voir-carte").addEventListener("click", function () {
        toggleDrawer(false);
        scrollTo($("#carte"));
      });
    } else {
      lines.innerHTML = state.cart.map(function (l) {
        return '<div class="ligne">' +
          '<div class="ligne__info"><strong>' + T(l.nom) + "</strong>" +
          (optLabel(l.options) ? '<span class="ligne__opt">' + T(optLabel(l.options)) + "</span>" : "") +
          (l.note ? '<span class="ligne__opt">«' + NBSP + T(l.note) + NBSP + "»</span>" : "") + "</div>" +
          '<div class="ligne__qty"><button type="button" aria-label="Retirer un : ' + T(l.nom) + '" data-key="' + esc(l.key) + '" data-d="-1">−</button><span>' + l.qty + '</span><button type="button" aria-label="Ajouter un : ' + T(l.nom) + '" data-key="' + esc(l.key) + '" data-d="1">+</button></div>' +
          '<div class="ligne__prix">' + money(l.prix * l.qty) + "</div></div>";
      }).join("");
      $$(".ligne__qty button", lines).forEach(function (b) {
        b.addEventListener("click", function () { changeQty(b.getAttribute("data-key"), parseInt(b.getAttribute("data-d"), 10)); });
      });
    }
    var fee = deliveryFee();
    $("#panier-sous-total").textContent = money(subtotal());
    $("#panier-livraison").textContent = state.mode === "livraison" ? (!livraisonValidee() ? "À confirmer" : (!state.cart.length ? "—" : (fee ? money(fee) : "Offerte"))) : "—";
    $("#panier-livraison-row").hidden = state.mode !== "livraison";
    /* tant que les frais ne sont pas confirmés, le total s'appelle par son nom */
    $("#panier-total-label").textContent = horsLivraison() ? "Total hors livraison" : "Total";
    $("#panier-total").textContent = money(total());
    $("#panier-count").textContent = n;
    $("#panier-cta-total").textContent = n ? money(total()) : "";
    $("#bar-count").textContent = n;
    $("#bar-total").textContent = money(total());
    var bar = $("#cart-bar");
    bar.classList.toggle("is-empty", n === 0);
    bar.classList.toggle("is-visible", n > 0);
    bar.setAttribute("aria-label", "Voir la commande : " + (n ? n + (n > 1 ? " articles, " : " article, ") + money(total()) : "vide"));
    document.body.classList.toggle("has-cart", n > 0);

    /* l'état « dans le cadre » remonte sur la carte : repères d'angle sur la ligne, quantité dans le bouton */
    var per = {};
    state.cart.forEach(function (l) { per[l.id] = (per[l.id] || 0) + l.qty; });
    $$("#carte-liste .item").forEach(function (el) {
      var q = per[el.getAttribute("data-id")] || 0;
      el.classList.toggle("is-in", q > 0);
      var b = $(".item__add", el);
      if (!b) return;
      $(".item__n", b).textContent = q || "";
      b.setAttribute("aria-label", b.getAttribute("data-label") + (q ? " (" + q + " dans la commande)" : ""));
    });

    var warn = $("#panier-minimum");
    if (!state.cart.length) {
      warn.hidden = true;
    } else if (!s) {
      /* jamais de bouton éteint sans raison : il reste actif et ramène au choix du secteur */
      warn.hidden = false;
      warn.textContent = "Il reste à choisir votre secteur.";
    } else if (!livraisonValidee()) {
      warn.hidden = true;
    } else if (state.mode === "livraison" && !minimumOk()) {
      var liv = s.livraison;
      warn.hidden = false;
      warn.textContent = "Minimum de commande en livraison" + NBSP + ": " + money(liv.minimum) + " (il manque " + money(liv.minimum - subtotal()) + ").";
    } else if (state.mode === "livraison" && s.livraison.gratuite_des && subtotal() < s.livraison.gratuite_des) {
      warn.hidden = false;
      warn.textContent = "Plus que " + money(s.livraison.gratuite_des - subtotal()) + " pour la livraison offerte.";
    } else {
      warn.hidden = true;
    }
    $("#panier-commander").disabled = !state.cart.length || (!!s && !minimumOk());
    renderSuggestions();
    renderContext();
    $("#recap-mode").textContent = modeLabel() + (s ? " · " + typo(s.nom) : "");
    if (document.body.classList.contains("is-checkout")) {
      if (!state.cart.length) leaveCheckout(true); else renderRecap();
    }
  }
  function renderSuggestions() {
    var box = $("#suggestions");
    var inCart = state.cart.map(function (l) { return l.id; });
    var ids = (MENU.suggestions || []).filter(function (id) { return inCart.indexOf(id) < 0; }).slice(0, 3);
    if (!state.cart.length || !ids.length) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<p class="mono">Et pour finir' + NNBSP + '?</p><div class="sugg">' + ids.map(function (id) {
      var f = findItem(id);
      if (!f) return "";
      return '<button type="button" data-id="' + esc(id) + '" aria-label="Ajouter ' + T(f.item.nom) + ", " + money(f.item.prix) + '"><span>' + T(f.item.nom) + "</span><em>" + money(f.item.prix) + "</em>" + PLUS + "</button>";
    }).join("") + "</div>";
    $$("button", box).forEach(function (b) { b.addEventListener("click", function () { onAdd(b.getAttribute("data-id")); }); });
  }
  var drawerOpener = null;
  function toggleDrawer(open) {
    var d = $("#panier");
    var isOpen = typeof open === "boolean" ? open : !d.classList.contains("is-open");
    if (isOpen === d.classList.contains("is-open")) return;
    d.classList.toggle("is-open", isOpen);
    document.body.classList.toggle("drawer-open", isOpen);
    $("#cart-bar").setAttribute("aria-expanded", isOpen ? "true" : "false");
    /* tiroir mobile : exposé comme boîte de dialogue, focus à l'ouverture puis rendu à la fermeture */
    if (isOpen) {
      drawerOpener = document.activeElement;
      d.setAttribute("role", "dialog");
      d.setAttribute("aria-modal", "true");
      var x = $("#panier-fermer");
      if (x) x.focus();
    } else {
      d.removeAttribute("role");
      d.removeAttribute("aria-modal");
      if (drawerOpener && drawerOpener.focus && document.contains(drawerOpener)) drawerOpener.focus();
      drawerOpener = null;
    }
  }

  /* ---------- étape 3 : coordonnées & envoi ---------- */
  function goCheckout() {
    if (!state.cart.length) return;
    if (!sector()) { editLocation("Choisissez d’abord votre secteur" + NBSP + ": code postal, commune ou l’un des trois carrés."); return; }
    toggleDrawer(false);
    $("#etape-coordonnees").hidden = false;
    $$(".livraison-only").forEach(function (el) { el.hidden = state.mode !== "livraison"; });
    $$(".livraison-only input").forEach(function (i) { i.required = state.mode === "livraison"; });
    renderSlots();
    renderRecap();
    $("#form-msg").textContent = "";
    setStep(3);
    document.body.classList.add("is-checkout");
    setLocated(true);
    scrollTo($("#etape-coordonnees"));
    var h = $("#t-etape3");
    if (h) h.focus({ preventScroll: true });
  }
  function leaveCheckout(silent) {
    document.body.classList.remove("is-checkout");
    $("#etape-coordonnees").hidden = true;
    setStep(2);
    if (!silent) scrollTo($("#carte"));
  }
  function renderRecap() {
    $("#recap-lignes").innerHTML = state.cart.map(function (l) {
      return "<li><span>" + l.qty + NBSP + "×" + NBSP + T(l.nom) + (optLabel(l.options) ? " <em>(" + T(optLabel(l.options)) + ")</em>" : "") + "</span><span>" + money(l.prix * l.qty) + "</span></li>";
    }).join("") + (deliveryFee() ? "<li><span>Livraison</span><span>" + money(deliveryFee()) + "</span></li>" : (horsLivraison() ? "<li><span>Livraison</span><span>À confirmer</span></li>" : ""));
    $("#recap-total-label").textContent = horsLivraison() ? "Total hors livraison" : "Total";
    $("#recap-total").textContent = money(total());
  }
  /* le texte brut de la commande : corps du SMS et « Copier la commande » */
  function orderText(order) {
    var s = sector();
    var lines = [
      "Commande O'Cadre " + order.numero,
      (order.mode === "livraison" ? "Livraison" : "À emporter") + " · " + s.restaurant + (order.mode !== "livraison" && !hasPlace(s) ? " (lieu de retrait à confirmer)" : ""),
      order.creneau.jour + " à " + order.creneau.heure,
      ""
    ];
    order.lignes.forEach(function (l) {
      lines.push(l.qty + " x " + l.nom + (optLabel(l.options) ? " (" + optLabel(l.options) + ")" : "") + (l.note ? " – " + l.note : "") + " : " + moneyTxt(l.prix * l.qty));
    });
    if (order.livraison) lines.push("Livraison : " + moneyTxt(order.livraison));
    else if (order.mode === "livraison" && !livraisonValidee()) lines.push("Livraison : frais à confirmer avec le restaurant");
    lines.push((order.mode === "livraison" && !livraisonValidee() ? "TOTAL hors livraison : " : "TOTAL : ") + moneyTxt(order.total));
    lines.push("");
    lines.push(order.client.prenom + " " + order.client.nom + " · " + order.client.telephone);
    if (order.mode === "livraison") lines.push(order.client.adresse + ", " + order.client.cp + " " + order.client.ville);
    lines.push("Paiement : " + order.paiement);
    if (order.client.note) lines.push("Note : " + order.client.note);
    return lines.join("\n");
  }
  function submitOrder(form) {
    var s = sector();
    var fd = new FormData(form);
    var daySel = $("#jour");
    var order = {
      numero: "OC-" + Date.now().toString(36).toUpperCase().slice(-6),
      secteur: s.id,
      restaurant: s.restaurant,
      mode: state.mode,
      creneau: { jour: daySel.options[daySel.selectedIndex].text.replace(/ — .*/, ""), heure: fd.get("heure") },
      lignes: state.cart,
      sous_total: subtotal(),
      livraison: deliveryFee(),
      total: total(),
      paiement: fd.get("paiement"),
      client: {
        prenom: fd.get("prenom"), nom: fd.get("nom"), telephone: fd.get("telephone"),
        adresse: fd.get("adresse") || "", cp: fd.get("cp") || "", ville: fd.get("ville") || "", note: fd.get("note") || ""
      }
    };
    var btn = $("button[type=submit]", form);
    btn.disabled = true;
    var endpoint = (MENU.commande.endpoint || "").trim();
    var finish = function (sent) {
      btn.disabled = false;
      keepOrder(order, sent);
      showConfirmation(order, sent);
      state.cart = [];
      save();
      renderCart();
    };
    if (!endpoint) { finish(false); return; }
    fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order) })
      .then(function (r) { if (!r.ok) throw new Error(r.statusText); finish(true); })
      .catch(function () { finish(false); });
  }
  /* L'appel : surface blanche, le ticket est la carte verte à onglet. Tant que « sent » est faux, rien n'est
     parti : le titre le dit, et le ticket porte « à annoncer ». */
  function showConfirmation(order, sent) {
    var s = sector();
    var box = $("#confirmation");
    var text = orderText(order);
    var smsHref = "sms:" + s.tel_lien + "?&body=" + encodeURIComponent(text);
    var isLiv = order.mode === "livraison";
    var hors = isLiv && !livraisonValidee();
    /* L'appel est le geste sûr. Le SMS n'est proposé que si menu.json → commande.sms_commande est vrai
       (à n'activer qu'une fois confirmé que le restaurant lit les SMS sur ce numéro) ; il passe alors devant
       sur téléphone, et l'appel reste devant sur grand écran avec souris, où un lien sms: ne mène nulle part. */
    var sms = MENU.commande.sms_commande === true;
    var callFirst = !sms || !!(window.matchMedia && window.matchMedia("(min-width: 900px) and (hover: hover) and (pointer: fine)").matches);
    var smsBtn = sms
      ? '<a class="btn btn--lg confirm__sms ' + (callFirst ? "btn--gris" : "btn--primary") + '" href="' + smsHref + '">Envoyer par SMS</a>' : "";
    var telBtn = '<a class="btn btn--lg confirm__tel ' + (callFirst ? "btn--primary" : "btn--gris") + '" href="tel:' + esc(s.tel_lien) + '">Appeler le ' + tel(s.telephone) + "</a>";
    var rows = order.lignes.map(function (l) {
      return "<li><b>" + l.qty + "</b><span>" + T(l.nom) +
        (optLabel(l.options) ? "<em>" + T(optLabel(l.options)) + "</em>" : "") +
        (l.note ? "<em>«" + NBSP + T(l.note) + NBSP + "»</em>" : "") + "</span><i>" + money(l.prix * l.qty) + "</i></li>";
    }).join("");
    box.innerHTML =
      '<div class="boite confirm">' +
      '<h1 class="sr">Votre commande O’Cadre' + NBSP + ": " + (sent ? "envoyée" : "à transmettre") + "</h1>" +
      '<div class="confirm__say">' +
      '<p class="mono">Étape 04 · ' + (sent ? "Commande envoyée" : "Dernier geste") + "</p>" +
      '<h2 class="ts-titre" tabindex="-1">' + (sent ? "C’est <em>envoyé.</em>" : (sms ? "Il ne reste qu’à <em>l’envoyer.</em>" : "Il ne reste qu’à <em>appeler.</em>")) + "</h2>" +
      (sent
        ? '<p class="lead">' + T(s.restaurant) + " a bien reçu votre commande.</p>"
        : '<p class="lead">Votre commande est prête, mais elle n’est pas encore partie. ' + (sms
            ? "Appelez le restaurant, ou envoyez-la par SMS" + NBSP + ": c’est lui qui vous la confirme."
            : "Appelez " + T(s.restaurant) + " et annoncez-la, ticket sous les yeux" + NBSP + ": c’est le restaurant qui vous la confirme.") + "</p>" +
          '<div class="confirm__actions">' + (callFirst ? telBtn + smsBtn : smsBtn + telBtn) + "</div>" +
          '<p class="confirm__more"><button type="button" class="lien" id="copier">Copier la commande</button><span role="status" id="copier-msg"></span></p>') +
      '<p class="confirm__alt"><a class="lien" id="nouvelle-commande" href="commander.html">Passer une nouvelle commande</a>' +
      (s.espace_client ? '<span> · Déjà un compte' + NNBSP + '? <a class="lien" href="' + esc(s.espace_client) + '" target="_blank" rel="noopener">Espace client ' + T(s.nom) + "</a></span>" : "") + "</p>" +
      "</div>" +
      '<div class="ticket-wrap"><article class="ticket verte verte--onglet verte--cran" aria-label="Votre ticket de commande">' +
      '<div class="ticket__corps">' +
      '<p class="mono ticket__state"><span>Ticket</span> <b>' + (sent ? "envoyé" : sms ? "à envoyer" : "à annoncer") + "</b></p>" +
      '<header class="ticket__head">' + mark() + '<div><small class="mono">Commande</small><strong>' + esc(order.numero) + "</strong></div></header>" +
      '<dl class="ticket__meta"><div><dt>' + (isLiv ? "Livraison" : "À emporter") + "</dt><dd>" + T(order.creneau.jour) + '<b class="ticket__hour">' + hfmt(order.creneau.heure) + "</b></dd></div>" +
      "<div><dt>Restaurant</dt><dd>" + T(s.restaurant) + "<br><span>" + tel(s.telephone) + "</span>" +
      (!isLiv && !hasPlace(s) ? "<br>Retrait" + NBSP + ": lieu à confirmer" : "") + "</dd></div></dl>" +
      '<ul class="ticket__lines">' + rows + "</ul>" +
      '<p class="ticket__total"><span>' + (hors ? "Total hors livraison" : "Total") + "</span><strong>" + money(order.total) + "</strong></p>" +
      '<p class="ticket__note">' + (MENU.tarifs_valides === true ? "" : "Prix indicatifs" + NBSP + ": le restaurant confirme le total. ") + (hors ? "Frais de livraison à confirmer avec le restaurant." : "") + "</p>" +
      '<dl class="ticket__meta ticket__meta--client"><div><dt>Pour</dt><dd>' + esc(order.client.prenom + " " + order.client.nom) + "<br><span>" + esc(order.client.telephone) + "</span></dd></div>" +
      "<div><dt>" + (isLiv ? "Adresse" : "Paiement prévu") + "</dt><dd>" + (isLiv ? esc(order.client.adresse) + "<br>" + esc(order.client.cp + " " + order.client.ville) : esc(order.paiement)) + "</dd></div>" +
      (isLiv ? "<div><dt>Paiement prévu</dt><dd>" + esc(order.paiement) + "</dd></div>" : "") +
      (order.client.note ? "<div><dt>Note</dt><dd>" + esc(order.client.note) + "</dd></div>" : "") + "</dl>" +
      '<p class="ticket__foot">Goûtez la différence.</p>' +
      "</div>" +
      "</article></div>" +
      '<pre class="confirm__recap sr">' + esc(text) + "</pre>" +
      "</div>";
    box.hidden = false;
    $("#etape-coordonnees").hidden = true;
    $("#etape-ou").hidden = true;
    $("#carte").hidden = true;
    $("#panier").hidden = true;
    document.body.classList.remove("is-checkout");
    document.body.classList.add("is-confirmed");
    var again = $("#nouvelle-commande", box);
    if (again) again.addEventListener("click", dropOrder);
    var copy = $("#copier", box);
    if (copy) {
      copy.addEventListener("click", function () {
        var done = function () { $("#copier-msg", box).textContent = "Copié."; };
        var fail = function () { $("#copier-msg", box).textContent = "La copie n’a pas fonctionné : sélectionnez le ticket à la main."; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail);
        else fail();
      });
    }
    setStep(4);
    window.scrollTo({ top: 0, behavior: "auto" });
    var h = $("h2", box);
    if (h) h.focus({ preventScroll: true });
  }

  /* ---------- étapes ---------- */
  function setStep(n) {
    state.step = n;
    $$(".stepper li").forEach(function (li, i) {
      li.classList.toggle("is-done", i + 1 < n);
      li.classList.toggle("is-current", i + 1 === n);
      if (i + 1 === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }

  /* ---------- carte.html : la même carte, en lecture seule ---------- */
  function initLecture(blocks) {
    blocks.forEach(function (box) {
      var ids = (box.getAttribute("data-carte-cats") || "").split(/\s+/).filter(Boolean);
      var cats = MENU.categories.filter(function (c) { return ids.indexOf(c.id) >= 0; });
      if (!cats.length) return;
      box.innerHTML = cats.map(function (c) {
        return (cats.length > 1 ? '<h3 class="mono items__sub">' + T(c.nom) + " · " + c.items.length + NBSP + "choix</h3>" : "") +
          '<div class="items items--lecture">' + c.items.map(function (it) { return itemCard(it, c, true, cats.length > 1 ? 4 : 3); }).join("") + "</div>";
      }).join("");
      box.hidden = false;
    });
    $$("[data-carte-note]").forEach(function (el) { el.hidden = false; });
    /* la place de la mention et de la première liste était tenue d'avance (CSS) : elles sont là */
    document.documentElement.classList.add("carte-prete");
    $$("[data-tarifs-notice]").forEach(function (el) { el.hidden = MENU.tarifs_valides === true; });
    /* un lien direct carte.html#pates : les listes viennent d'allonger la page, on y retourne */
    var hid = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : "";
    var hel = hid ? document.getElementById(hid) : null;
    if (hel && hel.scrollIntoView) hel.scrollIntoView();
  }

  /* ---------- init ---------- */
  function init() {
    load();
    var qs = param("secteur");
    if (qs && MENU.secteurs.some(function (s) { return s.id === qs; })) state.secteur = qs;
    var qm = param("mode");
    if (qm === "livraison" || qm === "emporter") state.mode = qm;
    /* un secteur enregistré qui n'existe plus dans menu.json est oublié */
    if (state.secteur && !sector()) state.secteur = null;

    $("#tarifs-notice").hidden = !!MENU.tarifs_valides;
    if (MENU.tarifs_valides) $$(".panier__fine").forEach(function (el) { el.textContent = "Sans inscription."; });

    renderSectors();
    renderSectorInfo();
    renderMenu();
    renderCart();
    /* secteur déjà connu (lien de l'accueil, visite précédente) : sur téléphone l'étape 1 est repliée d'entrée */
    setLocated(!!state.secteur);

    $$(".mode-pick").forEach(function (b) {
      b.addEventListener("click", function () {
        state.mode = b.getAttribute("data-mode");
        save();
        renderSectors();
        renderSectorInfo();
        renderCart();
        /* le message du champ suit le mode (« Secteur proposé… ») */
        var cur = sector();
        if (cpSet && cur && $("#cp").value.trim()) setCpMsg(typo(cpMessage(cur)), "is-ok");
      });
    });
    $("#cp").addEventListener("input", function () {
      var r = detectSector(this.value);
      if (r.s) {
        state.secteur = r.s.id;
        cpSet = true;
        save();
        renderSectors();
        renderSectorInfo();
        renderCart();
        setCpMsg(typo(cpMessage(r.s)), "is-ok");
        return;
      }
      /* saisie en cours ou inconnue : le secteur que ce champ avait proposé ne tient plus */
      if (cpSet) {
        cpSet = false;
        state.secteur = null;
        save();
        renderSectors();
        renderSectorInfo();
        renderCart();
      }
      if (r.none) {
        var kept = sector();
        setCpMsg("Nous ne trouvons pas cette commune" + NBSP + ": " + (kept ? "secteur conservé, " + typo(kept.nom) + "." : "choisissez le secteur le plus proche ci-dessous."), kept ? "" : "is-err");
      } else {
        setCpMsg(r.many ? "Plusieurs communes correspondent" + NBSP + ": continuez à écrire." : "", "");
      }
    });
    $("#etape1-suivant").addEventListener("click", function () {
      setStep(2);
      setLocated(true);
      scrollTo($("#carte"));
      /* le focus suit l'écran, comme à l'étape 3 : il se pose sur le titre de la carte */
      var t2 = $("#t-carte");
      if (t2) { t2.setAttribute("tabindex", "-1"); t2.focus({ preventScroll: true }); }
    });
    $("#ctx-edit").addEventListener("click", function () { editLocation(""); });
    $("#recherche").addEventListener("input", function () { filterMenu(this.value); });
    $("#carte-vide-reset").addEventListener("click", function () {
      $("#recherche").value = "";
      filterMenu("");
      $("#recherche").focus();
    });

    $("#modal-close").addEventListener("click", closeModal);
    $("#modal-ok").addEventListener("click", confirmModal);
    $("#modal").addEventListener("click", function (e) { if (e.target === this) closeModal(); });
    $("#modal-minus").addEventListener("click", function () { var q = $("#modal-qty"); q.value = Math.max(1, modalQty() - 1); modalTotal(); });
    $("#modal-plus").addEventListener("click", function () { var q = $("#modal-qty"); q.value = Math.min(QTY_MAX, modalQty() + 1); modalTotal(); });
    $("#modal-qty").addEventListener("input", modalTotal);
    $("#modal-qty").addEventListener("change", function () { this.value = modalQty(); modalTotal(); });
    $("#modal-note").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); confirmModal(); } });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closeModal(); toggleDrawer(false); return; }
      if (e.key !== "Tab") return;
      /* le focus reste dans la modale ou dans le tiroir ouverts (Tab / Maj+Tab bouclent) */
      var box = (modal && !modal.hidden) ? modal : ($("#panier").classList.contains("is-open") ? $("#panier") : null);
      if (!box) return;
      var f = $$("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])", box)
        .filter(function (el) { return (el.offsetWidth || el.offsetHeight) && !(el.type === "radio" && !el.checked); });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    $("#cart-bar").addEventListener("click", function () { toggleDrawer(true); });
    $("#panier-fermer").addEventListener("click", function () { toggleDrawer(false); });
    $("#drawer-backdrop").addEventListener("click", function () { toggleDrawer(false); });
    $("#panier-commander").addEventListener("click", goCheckout);
    $("#retour-carte").addEventListener("click", function () {
      leaveCheckout(false);
      /* le focus suit l'écran : il se pose sur le titre de la carte, pas sur <body> */
      var tc = $("#t-carte");
      if (tc) { tc.setAttribute("tabindex", "-1"); tc.focus({ preventScroll: true }); }
    });

    var form = $("#form-commande");
    /* le message d'un champ : une ligne sous le champ, reliée par aria-describedby ; texte vide = elle se vide */
    function fieldError(el, text) {
      if (!el.id) return;
      var id = "err-" + el.id, p = document.getElementById(id);
      if (!p && !text) return;
      if (!p) {
        p = document.createElement("p");
        p.id = id;
        p.className = "champ__err";
        el.parentNode.appendChild(p);
      }
      p.textContent = text;
      if (text) el.setAttribute("aria-describedby", id);
      else el.removeAttribute("aria-describedby");
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("#form-msg");
      msg.textContent = "";
      if (!$("#heure").value) {
        slotError("Choisissez une heure pour continuer.");
        scrollTo($(".slots-field"));
        var t = $("#slots [data-time]");
        if (t) t.focus({ preventScroll: true });
        return;
      }
      var bad = $$("input, select, textarea", form).filter(function (el) { return el.willValidate && !el.checkValidity(); });
      $$("[aria-invalid]", form).forEach(function (el) { el.removeAttribute("aria-invalid"); fieldError(el, ""); });
      if (bad.length) {
        /* le message est écrit sous chaque champ fautif (là où l'œil se trouve, téléphone compris) et résumé
           près du bouton ; un numéro saisi mais mal formé a son propre texte */
        var manque = false, tel = false;
        bad.forEach(function (el) {
          el.setAttribute("aria-invalid", "true");
          var vide = el.validity && el.validity.valueMissing;
          if (vide) manque = true;
          else if (el.id === "telephone") tel = true;
          fieldError(el, vide ? "Champ obligatoire." : (el.id === "telephone" ? "Vérifiez le numéro" + NBSP + ": dix chiffres, par exemple 06 12 34 56 78." : "Vérifiez cette saisie."));
        });
        msg.textContent = [manque ? "Il manque une information" + NBSP + ": les champs marqués * sont obligatoires." : "",
          tel ? "Le numéro de téléphone semble incomplet" + NBSP + ": dix chiffres, par exemple 06 12 34 56 78." : "",
          !manque && !tel ? "Vérifiez les champs signalés." : ""].filter(Boolean).join(" ");
        var vis = bad.filter(function (el) { return el.offsetWidth; })[0];
        if (vis) vis.focus();
        return;
      }
      submitOrder(form);
    });

    $$("input", form).forEach(function (el) {
      el.addEventListener("input", function () { if (el.getAttribute("aria-invalid") && el.checkValidity()) { el.removeAttribute("aria-invalid"); fieldError(el, ""); } });
    });

    setStep(state.secteur ? 2 : 1);
    document.body.classList.add("order-ready");
    document.documentElement.classList.remove("order-failed");

    /* rechargement ou retour arrière sur un ticket pas encore transmis : on le remet à l'écran
       (une visite normale de la page repart de zéro) */
    var navType = "";
    try { navType = (performance.getEntriesByType("navigation")[0] || {}).type || ""; } catch (e) { /* ignoré */ }
    var kept = keptOrder();
    if (kept && (navType === "reload" || navType === "back_forward") && MENU.secteurs.some(function (x) { return x.id === kept.order.secteur; })) {
      state.secteur = kept.order.secteur;
      state.mode = kept.order.mode;
      showConfirmation(kept.order, kept.sent);
      return;
    }
    if (kept && navType === "navigate") dropOrder();
    /* #cat-… : les sections sont créées ici, après le chargement du JSON : le navigateur ne peut pas défiler seul */
    var hid = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : "";
    var hel = /^cat-/.test(hid) ? document.getElementById(hid) : null;
    if (hel) {
      setTimeout(function () { scrollTo(hel, true); }, 150);
    } else if (state.secteur && (qs || state.cart.length || hid === "carte")) {
      // Secteur déjà connu : on amène directement le client sur la carte.
      setTimeout(function () { scrollTo($("#carte")); }, 150);
    }
  }

  var lecture = $$("[data-carte-cats]");
  var commande = !!$("#carte-liste");
  if (!lecture.length && !commande) return;

  fetch("assets/data/menu.json")
    .then(function (r) { return r.json(); })
    .then(function (data) {
      MENU = data;
      if (commande) init(); else initLecture(lecture);
    })
    .catch(function () {
      /* la carte n'a pas pu être chargée : les commandes mortes sont masquées (CSS .order-failed),
         il reste le message et les deux numéros ; sur carte.html, la place réservée aux listes est rendue */
      document.documentElement.classList.add(commande ? "order-failed" : "carte-failed");
    });
})();
