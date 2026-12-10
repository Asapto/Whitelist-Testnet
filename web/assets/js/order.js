/* O'Cadre — commande en ligne (vanilla JS, sans dépendance)
   Flux : secteur & mode → carte → panier → coordonnées & créneau → dernier écran (appel ou copie du récapitulatif).
   Les données viennent de assets/data/menu.json. Le panier est conservé dans localStorage.
   Le même fichier remplit carte.html en lecture seule (blocs [data-carte-cats]).
   Rien n'est envoyé au restaurant tant que le client n'a pas appelé, sauf si commande.endpoint est renseigné.
   Le bouton SMS n'apparaît que si menu.json → commande.sms_commande est vrai : les générateurs l'écrivent à false
   tant que le fichier de réponses du propriétaire ne porte pas sms_confirme: true.
   Heure : toujours celle de Paris. Jours fériés : seul le soir est connu comme ouvert. */
(function () {
  "use strict";

  var STORE_KEY = "ocadre-order";
  var MENU = null;
  var state = { secteur: null, mode: "livraison", cart: [], slot: null, step: 1 };
  var api = window.OcadreAPI;
  var connected = false;
  var activeRestaurant = "forbach", catalogueLoading = false, catalogueGeneration = 0;
  var localCatalogues = {}, restaurantCarts = {};
  var ACTIVE_RESTAURANTS = ["forbach", "merlebach"];
  var unavailableRestaurantRequested = false;
  var unavailableRestaurantMessage = "Ce restaurant n’est plus disponible. Choisissez Forbach ou Freyming. Son ancien panier n’a pas été transféré.";
  var menuScrollListener = null;
  var settings = { ordersEnabled: false, paymentsEnabled: false, tarifsValides: false };
  var favorites = [];
  var slotGeneration = 0;
  var addresses = [];
  var authGeneration = 0, submitting = false;
  var REQUEST_KEY = "ocadre-order-request";
  var pendingRequest = null;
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
      .replace(/(\d)x(\d)/g, "$1" + NBSP + "×" + NBSP + "$2")
      .replace(/(\d) (cl|L)\b/g, "$1" + NBSP + "$2")
      .replace(/ ([?!;%€])/g, NNBSP + "$1")
      .replace(/ :/g, NBSP + ":");
  }
  function T(s) { return esc(typo(s)); }
  function productPhoto(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    if (api && api.safeURL) return api.safeURL(value) || "";
    try {
      var u = new URL(value, location.href);
      return /^https?:$/.test(u.protocol) && u.origin === location.origin && !u.username && !u.password ? u.href : "";
    } catch (_) { return ""; }
  }
  function photoNotice(anchor) {
    if (!anchor) return;
    var note = anchor.parentNode.querySelector(".menu-photo-note") || document.createElement("p");
    note.className = "fineprint menu-photo-note";
    /* la mention sous les prix vient de la carte (mention_prix, écrite par les outils depuis les réponses du propriétaire) */
    /* carte.html ([data-tarifs-notice]) et commander.html (#tarifs-notice) l'affichent déjà : une seule fois, pas deux */
    /* « pas encore de photo » n'est dit que si la carte affichée a vraiment un plat sans visuel (aucun depuis le 10 décembre 2026) */
    var sansVisuel = MENU.categories.some(function (c) { return c.items.some(function (it) { return !productPhoto(it.image); }); });
    note.textContent = (MENU.mention_prix && !document.querySelector("[data-tarifs-notice], #tarifs-notice") ? MENU.mention_prix + " " : "") + (activeRestaurant === "forbach" ? "Visuels d’illustration ; compositions et boissons au choix peuvent varier." + (sansVisuel ? " Un plat sans visuel n’a pas encore de photo." : "") : "Visuels d’illustration" + (sansVisuel ? " ; un plat sans visuel n’a pas encore de photo." : "."));
    anchor.parentNode.insertBefore(note, anchor);
  }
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
  /* Le catalogue local et l’API partagent les mêmes groupes. Tous les calculs
     se font en centimes ; les formats contiennent des écarts au prix de base. */
  function optionId(value) { return norm(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function cents(value) { return Number.isSafeInteger(value) && Math.abs(value) <= 1000000; }
  function checkedGroups(groups) {
    if (!Array.isArray(groups)) throw new Error("Options invalides");
    var groupIds = [], choiceIds = [], formatCount = 0;
    return groups.map(function (source) {
      var g = Object.assign({ kind: "standard", minChoices: 0, maxChoices: 1, isRequired: false }, source);
      if (!g || typeof g.id !== "string" || !g.id || groupIds.indexOf(g.id) >= 0 || typeof g.name !== "string" || typeof g.isRequired !== "boolean" || !Array.isArray(g.choices) || !g.choices.length || !Number.isInteger(g.minChoices) || !Number.isInteger(g.maxChoices) || g.minChoices < 0 || g.maxChoices < Math.max(g.minChoices, g.isRequired ? 1 : 0) || g.maxChoices > g.choices.length || ["standard", "format"].indexOf(g.kind) < 0) throw new Error("Groupe invalide");
      groupIds.push(g.id);
      if (g.kind === "format" && (++formatCount > 1 || !g.isRequired || g.minChoices !== 1 || g.maxChoices !== 1)) throw new Error("Format invalide");
      var formats = [];
      g.choices = g.choices.map(function (choice) {
        var c = Object.assign({ priceDeltaCents: 0 }, choice);
        if (typeof c.id !== "string" || !c.id || choiceIds.indexOf(c.id) >= 0 || typeof c.name !== "string" || !cents(c.priceDeltaCents)) throw new Error("Choix invalide");
        choiceIds.push(c.id);
        if (g.kind === "format") {
          if (typeof c.formatKey !== "string" || !c.formatKey || formats.indexOf(c.formatKey) >= 0 || c.priceDeltaByFormat != null) throw new Error("Clé de format invalide");
          formats.push(c.formatKey);
        }
        if (c.priceDeltaByFormat != null && (typeof c.priceDeltaByFormat !== "object" || Array.isArray(c.priceDeltaByFormat) || !Object.keys(c.priceDeltaByFormat).length || Object.keys(c.priceDeltaByFormat).some(function (key) { return !cents(c.priceDeltaByFormat[key]); }))) throw new Error("Supplément invalide");
        return c;
      });
      return g;
    });
  }
  function localGroups(item, cat) {
    var keys = Object.prototype.hasOwnProperty.call(item, "options") ? item.options : cat.options || [];
    if (!Array.isArray(keys)) throw new Error("Options produit invalides");
    return checkedGroups(keys.map(function (key) {
      var o = MENU.options[key];
      if (!o || !Array.isArray(o.choix)) throw new Error("Option inconnue");
      var legacy = o.choix.every(function (c) { return typeof c === "string"; });
      var defaults = Array.isArray(o.defaut) ? o.defaut : [o.defaut];
      return { id: item.id + "--" + key, name: o.label, kind: o.kind || "standard", isRequired: legacy ? true : !!o.isRequired,
        minChoices: o.minChoices == null ? (legacy || o.isRequired ? 1 : 0) : o.minChoices, maxChoices: o.maxChoices == null ? 1 : o.maxChoices,
        choices: o.choix.map(function (source) {
          var c = typeof source === "string" ? { id: optionId(source), nom: source, priceDeltaCents: 0 } : source;
          return Object.assign({}, c, { id: item.id + "--" + key + "--" + c.id, name: c.nom, isDefault: c.isDefault === true || defaults.indexOf(c.id) >= 0 || defaults.indexOf(c.nom) >= 0 });
        }) };
    }));
  }
  function effectiveChoicePrice(choice, format) {
    if (choice.priceDeltaByFormat != null) {
      if (!format || !Object.prototype.hasOwnProperty.call(choice.priceDeltaByFormat, format)) return null;
      return choice.priceDeltaByFormat[format];
    }
    return choice.priceDeltaCents;
  }
  /* « Jusqu'à N ingrédients inclus, au-delà en supplément » (n° 29 Spéciale, réponse du propriétaire) : un groupe
     plafonné dont tous les choix sont gratuits. Même définition que le serveur (product-options.ts). */
  function isIncludedGroup(g) {
    return g.kind !== "format" && g.maxChoices > 1 && g.maxChoices < g.choices.length && g.choices.every(function (c) { return c.priceDeltaCents === 0 && c.priceDeltaByFormat == null; });
  }
  function sameName(a, b) { return String(a).trim().toLocaleLowerCase("fr") === String(b).trim().toLocaleLowerCase("fr"); }
  /* Suppléments payants à ne pas facturer : il reste une place parmi les inclus et l'ingrédient y est proposé, non coché.
     Renvoie [{ group, choice, included, twin }] ; ids = choix cochés, format = clé du format coché. */
  function chargedBeforeIncluded(item, ids, format) {
    var groups = item.optionGroups || [], found = [];
    groups.filter(isIncludedGroup).forEach(function (included) {
      var free = included.choices.filter(function (c) { return ids.indexOf(c.id) < 0; });
      if (included.choices.length - free.length >= included.maxChoices) return;
      groups.forEach(function (g) {
        if (g === included || g.kind === "format") return;
        g.choices.forEach(function (c) {
          var twin = free.filter(function (f) { return sameName(f.name, c.name); })[0];
          if (!twin) return;
          var price = effectiveChoicePrice(c, format);
          if (price == null ? c.priceDeltaCents > 0 || c.priceDeltaByFormat != null : price > 0) found.push({ group: g, choice: c, included: included, twin: twin });
        });
      });
    });
    return found;
  }
  /* Texte d'une ligne (panier, ticket, message) : avec un groupe « inclus », les ingrédients compris et les suppléments
     payants sont nommés à part, sinon « Olives » inclus et « Olives » en supplément se liraient de la même façon. */
  function selectionLabel(groups, ids) {
    var split = groups.some(isIncludedGroup), parts = [], extras = null;
    groups.forEach(function (g) {
      var names = g.choices.filter(function (c) { return ids.indexOf(c.id) >= 0; }).map(function (c) { return c.name; });
      if (!names.length) return;
      if (!split || g.maxChoices <= 1) { parts.push.apply(parts, names); return; }
      if (isIncludedGroup(g)) { parts.push({ label: "Inclus", names: names }); return; }
      if (!extras) { extras = { label: "Suppléments", names: [] }; parts.push(extras); }
      extras.names.push.apply(extras.names, names);
    });
    return parts.map(function (part) { return typeof part === "string" ? part : part.label + " : " + part.names.join(", "); }).join(" · ");
  }
  function lineKey(id, ids, note) { return id + "|" + (ids || []).slice().sort().join(",") + "|" + (note || ""); }
  function selection(item, ids) {
    var groups = item.optionGroups || [], labels = {}, delta = 0, format = null, invalid = null;
    var known = groups.reduce(function (all, g) { return all.concat(g.choices.map(function (c) { return c.id; })); }, []);
    if (ids.length > 50 || ids.some(function (id, index) { return known.indexOf(id) < 0 || ids.indexOf(id) !== index; })) invalid = "Options (50 choix maximum)";
    groups.forEach(function (g) {
      var selected = g.choices.filter(function (c) { return ids.indexOf(c.id) >= 0; });
      if (selected.length < Math.max(g.minChoices, g.isRequired ? 1 : 0) || selected.length > g.maxChoices) invalid = invalid || g.name;
      if (g.kind === "format" && selected.length === 1) format = selected[0].formatKey;
    });
    groups.forEach(function (g) { g.choices.forEach(function (c) {
      if (ids.indexOf(c.id) < 0) return;
      var price = effectiveChoicePrice(c, format);
      if (price == null) invalid = invalid || g.name;
      else delta += price;
      labels[g.id + "|" + c.id] = c.name;
    }); });
    var early = chargedBeforeIncluded(item, ids, format).filter(function (entry) { return ids.indexOf(entry.choice.id) >= 0; })[0];
    if (early) invalid = invalid || early.included.name + " : " + early.choice.name + " y est compris, inutile de le prendre en supplément";
    return { ids: ids, labels: labels, label: selectionLabel(groups, ids), deltaCents: delta, delta: delta / 100, format: format, invalid: invalid };
  }
  function minimumPrice(item) {
    var groups = item.optionGroups || [], formatGroup = groups.find(function (g) { return g.kind === "format"; });
    var formats = formatGroup ? formatGroup.choices : [null], minimum = Infinity;
    formats.forEach(function (formatChoice) {
      var total = Math.round(item.prix * 100), format = formatChoice && formatChoice.formatKey;
      groups.forEach(function (g) {
        if (g.kind === "format") { total += formatChoice.priceDeltaCents; return; }
        var prices = g.choices.map(function (c) { return effectiveChoicePrice(c, format); }).filter(function (price) { return price != null; }).sort(function (a, b) { return a - b; });
        var count = Math.max(g.minChoices, g.isRequired ? 1 : 0);
        if (prices.length < count) { total = Infinity; return; }
        prices.slice(0, g.maxChoices).forEach(function (price, index) { if (index < count || price < 0) total += price; });
      });
      minimum = Math.min(minimum, total);
    });
    if (!cents(minimum) || minimum < 0) throw new Error("Prix minimum invalide");
    return minimum;
  }
  function prepareItem(item, cat, remote) {
    if (typeof item.id !== "string" || !item.id || typeof item.nom !== "string" || !Number.isFinite(item.prix) || !cents(Math.round(item.prix * 100)) || Math.abs(item.prix * 100 - Math.round(item.prix * 100)) > .000001 || item.prix < 0) throw new Error("Produit invalide");
    item.optionGroups = remote ? checkedGroups(item.optionGroups || []) : localGroups(item, cat);
    var minimum = minimumPrice(item);
    if (item.prix_min_cents != null && item.prix_min_cents !== minimum) throw new Error("Prix minimum incohérent");
    if (item.prix_formats != null && (!Array.isArray(item.prix_formats) || item.prix_formats.some(function (format) { return !format || typeof format.nom !== "string" || !Number.isFinite(format.prix) || format.prix < 0 || !cents(Math.round(format.prix * 100)); }))) throw new Error("Tarifs de formats invalides");
    item.prix_min_cents = minimum;
    return item;
  }
  function cardPrice(item) {
    var variable = (item.optionGroups || []).some(function (g) { return g.choices.length > 1 && g.choices.some(function (c) { return c.priceDeltaCents !== 0 || c.priceDeltaByFormat != null; }); });
    return (variable || item.prix_min_cents !== Math.round(item.prix * 100) ? "dès " : "") + money(item.prix_min_cents / 100);
  }
  function optionDetails(item) {
    var groups = item.optionGroups || [];
    if (!groups.length) return "";
    var formatGroup = groups.find(function (g) { return g.kind === "format"; });
    return '<details class="item__options"><summary>Formats et options</summary><p>Base : ' + money(item.prix) + '.</p>' + groups.map(function (g) {
      var min = Math.max(g.minChoices, g.isRequired ? 1 : 0);
      return '<p><strong>' + T(g.name) + '</strong> · ' + (min ? (min === g.maxChoices ? min + ' choix' : min + ' à ' + g.maxChoices + ' choix') : 'facultatif' + (g.maxChoices > 1 && g.maxChoices < g.choices.length ? ', ' + g.maxChoices + ' au plus' : '')) + '</p><ul>' + g.choices.map(function (c) {
        var price = c.priceDeltaByFormat && formatGroup ? formatGroup.choices.map(function (format) { var delta = effectiveChoicePrice(c, format.formatKey); return delta == null ? '' : T(format.name) + ' : +' + money(delta / 100); }).filter(Boolean).join(' / ') : c.priceDeltaCents ? '+' + money(c.priceDeltaCents / 100) : 'inclus';
        return '<li>' + T(c.name) + ' · ' + price + (c.description ? '<small>' + T(c.description) + '</small>' : '') + '</li>';
      }).join('') + '</ul>';
    }).join('') + '</details>';
  }
  function save() {
    if (catalogueLoading) return;
    try {
      restaurantCarts[activeRestaurant] = state.cart;
      localStorage.setItem(STORE_KEY, JSON.stringify({ secteur: state.secteur, mode: state.mode, cart: state.cart, cartRestaurantId: activeRestaurant, carts: restaurantCarts }));
    } catch (e) { /* stockage indisponible */ }
  }
  /* une ligne enregistrée qui ne correspond plus à la carte (produit ou option retirés) est ôtée : on le dit, à l'écran et aux lecteurs d'écran */
  function noteDropped(count) {
    var el = $("#panier-retraits"), text = count > 1 ? count + " articles ont été retirés de votre panier : la carte a changé." : "Un article a été retiré de votre panier : la carte a changé.";
    if (el) { el.textContent = count ? text : ""; el.hidden = !count; }
    if (count && $("#toast")) toast(text);
  }
  function load(keepLocation) {
    noteDropped(0);
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (!keepLocation && ACTIVE_RESTAURANTS.indexOf(saved.secteur) >= 0) state.secteur = saved.secteur;
      if (!keepLocation && (saved.mode === "livraison" || saved.mode === "emporter")) state.mode = saved.mode;
      if (saved.carts && typeof saved.carts === "object" && !Array.isArray(saved.carts)) {
        ACTIVE_RESTAURANTS.forEach(function (id) { if (Array.isArray(saved.carts[id])) restaurantCarts[id] = saved.carts[id].slice(0, 50); });
      }
      var owner = saved.cartRestaurantId || saved.secteur || "forbach";
      if (!restaurantCarts[owner] && ACTIVE_RESTAURANTS.indexOf(owner) >= 0 && Array.isArray(saved.cart)) restaurantCarts[owner] = saved.cart.slice(0, 50);
      var source = restaurantCarts[activeRestaurant] || ((saved.cartRestaurantId || saved.secteur || "forbach") === activeRestaurant ? saved.cart : []);
      var clean = [], dropped = 0;
      (Array.isArray(source) ? source.slice(0, 50) : []).forEach(function (stored) {
        if (!stored || typeof stored.id !== "string" || !Number.isInteger(stored.qty) || stored.qty < 1 || stored.qty > 20) return;
        var found = findItem(stored.id);
        if (!found || found.item.available === false) { dropped++; return; }
        var item = found.item, input = stored.options && typeof stored.options === "object" ? stored.options : {};
        var line = { id: item.id, nom: item.nom, prix: item.prix, qty: stored.qty, options: {}, note: String(stored.note || "").slice(0, 100), choiceIds: [] };
        var groups = item.optionGroups || [], ids;
        if (Object.prototype.hasOwnProperty.call(stored, "choiceIds")) {
          if (!Array.isArray(stored.choiceIds) || stored.choiceIds.length > 50 || stored.choiceIds.some(function (id) { return typeof id !== "string"; })) return;
          ids = stored.choiceIds;
        } else {
          ids = [];
          groups.forEach(function (g) { g.choices.forEach(function (c) {
            if (Object.keys(input).some(function (k) { return input[k] === c.name && (k === g.id || k === g.name || k === g.id.split("--").slice(1).join("--") || groups.length === 1); })) ids.push(c.id);
          }); });
        }
        var selected = selection(item, ids);
        if (selected.invalid) { dropped++; return; }
        line.choiceIds = selected.ids;
        line.options = selected.labels;
        line.label = selected.label;
        line.prix = (Math.round(item.prix * 100) + selected.deltaCents) / 100;
        line.key = lineKey(item.id, line.choiceIds, line.note);
        var duplicate = clean.find(function (l) { return l.key === line.key; });
        if (duplicate) duplicate.qty = Math.min(20, duplicate.qty + line.qty); else clean.push(line);
      });
      state.cart = clean;
      save();
      noteDropped(dropped);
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
  /* Le retrait exige une adresse de restaurant connue. */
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
    try { return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : null; } catch (_) { return null; }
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
  /* Zone de livraison : confirmée seulement avec le serveur ou menu.json → livraison_validee (toujours faux aujourd'hui). */
  function livraisonValidee() { return connected || MENU.livraison_validee === true; }
  /* Frais de livraison : barème par paliers donné par le propriétaire le 10 décembre 2026 (menu.json →
     frais_livraison_valides et secteurs[].livraison.paliers : [{ des, frais }], « des » = borne basse incluse, en euros).
     Le palier se lit sur le sous-total des plats, options et suppléments compris, avant frais : même calcul que le
     serveur (server/src/common/delivery-fee.ts). Montants comparés en centimes, jamais en flottants. */
  function feeTiers(s) { var liv = (s && s.livraison) || {}; return Array.isArray(liv.paliers) ? liv.paliers : []; }
  function fraisValides() { var s = sector(); return (connected || MENU.frais_livraison_valides === true) && (!s || feeTiers(s).length > 0); }
  function horsLivraison() { return state.mode === "livraison" && !fraisValides(); }
  function toCents(euros) { return Math.round(euros * 100); }
  function tierFor(s, amount) {
    var found = null, value = toCents(amount);
    feeTiers(s).forEach(function (tier) { if (value >= toCents(tier.des)) found = tier; });
    return found;
  }
  function nextTier(s, amount) {
    var value = toCents(amount), current = tierFor(s, amount);
    return feeTiers(s).filter(function (tier) { return toCents(tier.des) > value && (!current || tier.frais < current.frais); })[0] || null;
  }
  function deliveryFee() {
    var s = sector();
    if (!fraisValides() || !s || state.mode !== "livraison" || !state.cart.length) return 0;
    var tier = tierFor(s, subtotal());
    return tier ? tier.frais : 0;
  }
  function euroShort(n) { return (toCents(n) % 100 ? n.toFixed(2).replace(".", ",") : String(Math.round(n))) + NNBSP + (MENU.devise || "€"); }
  /* le barème complet, en clair : « 5 € pour moins de 25 € de commande ; 4 € de 25 € à moins de 30 € ; … ; offerte à partir de 40 € de commande » */
  function feeSchedule(s) {
    var tiers = feeTiers(s);
    return tiers.map(function (tier, i) {
      var next = tiers[i + 1];
      var range = !i && next ? "pour moins de " + euroShort(next.des) + " de commande" : next ? "de " + euroShort(tier.des) + " à moins de " + euroShort(next.des) : "à partir de " + euroShort(tier.des) + " de commande";
      return (tier.frais ? euroShort(tier.frais) : "offerte") + " " + range;
    }).join(" ; ");
  }

  /* ---------- le service de commande existant (ocadre.com) ----------
     Réponse du propriétaire, 10 décembre 2026 : « la commande en ligne est toujours en service », « oui ajoute le bouton ».
     Tant que la commande n'est pas ouverte ici, chaque bloc [data-commande-ocadre] propose le lien du restaurant choisi
     (menu.json → secteurs[].espace_client), ou les deux si aucun n'est choisi. Le panier d'ici n'y est pas transféré. */
  function externalOrderUrl(s) {
    var url = s ? (s.site_commande || s.espace_client || "") : "";
    return /^https:\/\/ocadre\.com\/[a-z0-9-]+\/$/.test(url) ? url : "";
  }
  function ordersOpenHere() { return connected && settings.ordersEnabled === true; }
  function externalOrderLinks(list, several, cls) {
    return list.filter(externalOrderUrl).map(function (s) {
      return '<a class="btn ' + cls + ' commande-ocadre__lien" href="' + esc(externalOrderUrl(s)) + '" target="_blank" rel="noopener" data-ocadre-lien="' + esc(s.id) + '" aria-label="Commander sur ocadre.com, restaurant de ' + T(s.nom) + ' (nouvel onglet)">Commander sur ocadre.com' + (several ? '<span class="commande-ocadre__resto"> · ' + T(s.nom) + "</span>" : "") + "</a>";
    }).join("");
  }
  function renderExternalOrder() {
    if (!MENU) return;
    var chosen = commande ? sector() : MENU.secteurs.filter(function (s) { return s.id === activeRestaurant; })[0];
    var list = chosen ? [chosen] : MENU.secteurs;
    $$("[data-commande-ocadre]").forEach(function (box) {
      var links = externalOrderLinks(list, list.length > 1, box.getAttribute("data-bouton") || "btn--outline");
      box.hidden = ordersOpenHere() || !links;
      if (box.hidden) return;
      box.innerHTML = '<p class="commande-ocadre__boutons">' + links + "</p>" +
        '<p class="fineprint commande-ocadre__note">La commande n’est pas encore ouverte sur ce site. ' + (list.length > 1 ? "Ces boutons ouvrent" : "Ce bouton ouvre") + " le site de commande actuel d’O’Cadre (ocadre.com) dans un nouvel onglet. Le panier préparé ici n’y est pas transféré.</p>";
    });
  }
  function total() { return subtotal() + deliveryFee(); }
  function count() { return state.cart.reduce(function (n, l) { return n + l.qty; }, 0); }
  function minimumOk() {
    var s = sector();
    if (!fraisValides() || !s || state.mode !== "livraison") return true;
    return toCents(subtotal()) >= toCents((s.livraison || {}).minimum || 0);
  }

  /* ---------- étape 1 : secteur & mode ---------- */
  function renderSectors() {
    var wrap = $("#secteurs");
    wrap.innerHTML = MENU.secteurs.map(function (s) {
      var active = s.id === state.secteur;
      return '<button type="button" class="sector sector-pick' + (active ? " is-active" : "") + '" data-secteur="' + esc(s.id) + '" aria-pressed="' + (active ? "true" : "false") + '">' +
        '<span class="sector__cp">' + esc(s.codes_postaux[0] || "") + "</span>" +
        /* Préserver les noms composés sans casser leur lecture. */
        '<span class="sector__name sector-pick__name">' + T(s.nom).replace(/\u2011/g, "\u2011<wbr>") + "</span>" +
        "</button>";
    }).join("");
    $$(".sector-pick", wrap).forEach(function (b) {
      b.addEventListener("click", function () {
        var nextRestaurant = b.getAttribute("data-secteur");
        if (nextRestaurant !== activeRestaurant || catalogueLoading) { changeRestaurant(nextRestaurant); return; }
        state.secteur = nextRestaurant;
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
      renderExternalOrder();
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
      "<p><strong>" + T(s.restaurant) + "</strong>" + (hasPlace(s) ? " · " + T(s.adresse) : " · secteur desservi") + NBSP + '· <a class="tel" href="tel:' + esc(s.tel_lien) + '">' + tel(s.telephone) + "</a></p>" +
      '<p class="secteur-info__fine">' +
      (connected && (!settings.ordersEnabled || s.acceptsOrders === false)
        ? "La commande en ligne est fermée. Vous pouvez préparer votre panier ou appeler le restaurant. "
        : open ? "" : connected ? "Choisissez un créneau disponible à l’étape 3. " : "Préparez votre récapitulatif, puis appelez le restaurant pour confirmer. ") +
      (state.mode === "livraison"
        ? (fraisValides()
          ? "Livraison" + NBSP + ": " + feeSchedule(s) + ". Frais calculés sur le montant des plats, avant frais." + (liv.minimum ? " Minimum de commande" + NBSP + ": " + money(liv.minimum) + "." : "") + (livraisonValidee() ? "" : " Zone de livraison à confirmer avec le restaurant.")
          : "Livraison" + NBSP + ": zone et conditions à confirmer avec le restaurant.")
        : (hasPlace(s)
          ? "À emporter" + NBSP + ": retrait au restaurant à l’heure choisie."
          : "À emporter" + NBSP + ": lieu de retrait à confirmer avec le restaurant au " + tel(s.telephone) + ".")) + "</p>";
    next.disabled = false;
    renderExternalOrder();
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
    if (connected) return !!s.isOpenNow;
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
    if (connected) { renderRemoteSlots(); return; }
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
            return '<button type="button" class="tnum' + (on ? " is-on" : "") + '" data-time="' + t + '" aria-pressed="' + (on ? "true" : "false") + '">' + hfmt(t) + "</button>";
          }).join("") + "</div>";
        }).join("") || '<p class="fineprint">Aucun créneau ce jour-là.</p>') +
        (cur.ferie ? '<p class="fineprint">Jour férié' + NBSP + ": créneaux du soir seulement. Pour le midi, appelez le restaurant au " + tel(s.telephone) + ".</p>" : "");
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
    /* halal_mention : libellé écrit dans la carte, le même à Forbach et à Freyming (réponse du propriétaire du
       10 décembre 2026) ; aucun organisme de certification n'est nommé. */
    if (item.halal_carte) b.push('<span class="item__tag">' + T(item.halal_mention || "Viande halal") + '</span>');
    if (item.veg) b.push('<span class="item__tag item__tag--veg">Végétarien</span>');
    if (item.epice) b.push('<span class="item__tag item__tag--epice">Épicé</span>');
    return b.join("");
  }
  /* en-tête de chapitre : petit tirage (jamais plus large que sa source), titre en capitales, sous-titre en sérif,
     nombre de choix en micro-légende */
  function catHead(c) {
    var w = c.image_largeur || 0;
    return '<header class="cat__head' + (c.image ? "" : " cat__head--nu") + '">' +
      (c.image ? '<span class="cat__ph"><img src="' + esc(c.image) + '" alt="" width="' + w + '" height="' + w + '" loading="lazy"></span>' : "") +
      '<div class="cat__ttl"><h3>' + T(c.nom) + "</h3><p>" + T(c.sous_titre || "") + "</p></div>" +
      '<p class="micro cat__n">' + c.items.length + NBSP + "choix</p>" +
      "</header>";
  }
  function renderMenu() {
    var nav = $("#carte-nav");
    var wrap = $("#carte-liste");
    photoNotice(wrap);
    nav.innerHTML = MENU.categories.map(function (c) {
      return '<a href="#cat-' + esc(c.id) + '">' + T(c.nom) + ' <sup class="tnum">' + c.items.length + "</sup></a>";
    }).join("");
    wrap.innerHTML = MENU.categories.map(function (c) {
      return '<section class="cat" id="cat-' + esc(c.id) + '" aria-label="' + T(c.nom) + '">' + catHead(c) +
        '<div class="items items--photos">' + c.items.map(function (it) { return itemCard(it, c); }).join("") + "</div>" +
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
    if (menuScrollListener) window.removeEventListener("scroll", menuScrollListener);
    menuScrollListener = function () {
      if (!ticking && window.requestAnimationFrame) { ticking = true; window.requestAnimationFrame(spy); }
    };
    window.addEventListener("scroll", menuScrollListener, { passive: true });
    spy();
  }
  /* Photo propre au plat, composition puis actions de 44 px, sans modifier la commande. */
  function itemCard(it, cat, readOnly, level) {
    var hx = "h" + (level || 4); /* niveau de titre : sous le chapitre (h3) à la commande, sous la famille ou la sous-famille sur carte.html */
    var hasOpts = (it.optionGroups || []).length > 0;
    var showPrice = true;
    var photo = productPhoto(it.image);
    /* plat sans visuel (aucun aujourd'hui ; ce fut le cas du n° 27 Sucuk jusqu'au 10 décembre 2026) : la fiche garde la même forme, avec un cadre vide qui le dit, au lieu d'un trou dans la rangée */
    var vide = photo ? "" : '<div class="item__photo item__photo--vide"><span class="micro">Pas encore de photo</span></div>';
    return '<article class="item item--photo' + (readOnly ? " item--lecture" : "") + (photo ? "" : " item--sans-visuel") + '" data-id="' + esc(it.id) + '" data-name="' + esc(norm(it.nom + " " + it.desc)) + '">' +
      (photo ? '<div class="item__photo"><img src="' + esc(photo) + '" alt="' + T(it.image_alt || it.nom) + '" width="768" height="768" loading="lazy" decoding="async"></div>' : vide) +
      '<div class="item__body">' +
      "<" + hx + ' class="item__name">' + (it.numero ? '<span class="item__number">' + esc(it.numero) + '.</span> ' : '') + T(it.nom) + "</" + hx + ">" +
      '<p class="item__desc">' + T(it.desc) + "</p>" +
      (it.image_exemple ? '<p class="item__example">' + T(it.image_exemple) + '</p>' : '') +
      ((it.allergens || []).length ? '<p class="item__allergens">Allergènes : ' + T(it.allergens.join(", ")) + '</p>' : '') +
      (badge(it) ? '<p class="item__tags">' + badge(it) + "</p>" : "") +
      ((it.prix_formats || []).length > 1 ? '<p class="item__formats">' + it.prix_formats.map(function (f) { return T(f.nom) + ' · ' + money(f.prix); }).join(' <span aria-hidden="true">/</span> ') + '</p>' : '') +
      (readOnly ? optionDetails(it) : '') +
      "</div>" +
      (showPrice ? '<span class="item__price price">' + cardPrice(it) + "</span>" : "") +
      (readOnly ? "" :
        '<button type="button" class="item__fav" data-favorite="' + esc(it.id) + '" aria-label="Favori : ' + T(it.nom) + '" aria-pressed="' + (favorites.indexOf(it.id) >= 0) + '">♡</button>' +
        '<button type="button" class="item__add" data-id="' + esc(it.id) + '" data-label="' + (hasOpts ? "Choisir " : "Ajouter ") + T(it.nom) + ", " + cardPrice(it) + '" aria-label="' + (hasOpts ? "Choisir " : "Ajouter ") + T(it.nom) + ", " + cardPrice(it) + '"' + (hasOpts ? ' aria-haspopup="dialog"' : "") + (it.available === false ? ' disabled' : '') + ">" +
        PLUS + '<b class="item__n tnum" aria-hidden="true"></b></button>') +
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
    if (catalogueLoading || (state.secteur && state.secteur !== activeRestaurant)) return;
    var found = findItem(id);
    if (!found || found.item.available === false) return;
    var opts = found.item.optionGroups || [];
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
    var selected = selectedOptions(), dropped = [];
    /* Un choix sans montant pour le format sélectionné n'y est pas proposé : il est grisé, et retiré s'il était coché. */
    (modalItem.optionGroups || []).forEach(function (g) { g.choices.forEach(function (c) {
      var input = document.getElementById("choice-" + c.id);
      if (!input) return;
      var off = selected.format != null && effectiveChoicePrice(c, selected.format) == null;
      input.disabled = off;
      if (!off || !input.checked) return;
      input.checked = false;
      var none = document.getElementById("none-" + g.id);
      if (none) none.checked = true;
      dropped.push(c.name);
    }); });
    if (dropped.length) $("#modal-error").textContent = "Non proposé dans ce format, retiré de votre choix : " + dropped.join(", ") + ".";
    /* Tant qu'il reste une place parmi les inclus, le même ingrédient ne se prend pas en supplément payant : sa case
       est grisée. S'il était déjà coché (une place vient de se libérer), il passe parmi les inclus, sans supplément. */
    var checkedIds = function () { return $$("input:checked", $("#modal-options")).map(function (el) { return el.value; }).filter(Boolean); };
    var moved = [], blocked = {}, guard = 0;
    while (guard++ < 60) {
      var early = chargedBeforeIncluded(modalItem, checkedIds(), selected.format).filter(function (entry) { var el = document.getElementById("choice-" + entry.choice.id); return el && el.checked; })[0];
      if (!early) break;
      var twin = document.getElementById("choice-" + early.twin.id);
      document.getElementById("choice-" + early.choice.id).checked = false;
      if (twin) { twin.disabled = false; twin.checked = true; moved.push(early.choice.name); }
    }
    /* Groupe à nombre de choix limité (n° 29 Spéciale : trois ingrédients inclus) : le plafond atteint, les cases
       encore libres sont grisées ; décocher un choix les rend. Un ingrédient de plus se prend dans les suppléments. */
    (modalItem.optionGroups || []).forEach(function (g) {
      if (g.maxChoices <= 1 || g.maxChoices >= g.choices.length) return;
      var inputs = g.choices.map(function (c) { return document.getElementById("choice-" + c.id); }).filter(Boolean);
      var full = inputs.filter(function (input) { return input.checked; }).length >= g.maxChoices;
      inputs.forEach(function (input) { if (full && !input.checked) input.disabled = true; });
    });
    chargedBeforeIncluded(modalItem, checkedIds(), selected.format).forEach(function (entry) {
      var el = document.getElementById("choice-" + entry.choice.id);
      if (el) { el.disabled = true; blocked[entry.choice.id] = entry.included.maxChoices; }
    });
    /* Un groupe dont tous les choix attendent les inclus (n° 29 Spéciale, avant les trois ingrédients compris) est
       replié en une ligne : sur téléphone, c'étaient plusieurs écrans de cases grisées. Il s'ouvre dès qu'un choix se libère. */
    (modalItem.optionGroups || []).forEach(function (g) {
      var first = g.choices[0] && document.getElementById("choice-" + g.choices[0].id), box = first && first.closest(".opt");
      if (!box) return;
      var wait = g.choices.length > 1 && g.choices.every(function (c) { return blocked[c.id]; });
      var note = box.querySelector(".opt__attente");
      box.classList.toggle("opt--attente", wait);
      if (wait && !note) { note = document.createElement("p"); note.className = "fineprint opt__attente"; box.appendChild(note); }
      if (note) { note.hidden = !wait; if (wait) note.textContent = "À choisir d’abord parmi les " + blocked[g.choices[0].id] + " ingrédients inclus ci-dessus. Les suppléments s’ouvrent ensuite, avec leurs prix."; }
    });
    if (moved.length) $("#modal-error").textContent = (moved.length > 1 ? "Comptés parmi vos ingrédients inclus, sans supplément : " : "Compté parmi vos ingrédients inclus, sans supplément : ") + moved.join(", ") + ".";
    if (dropped.length || moved.length) selected = selectedOptions();
    var price = (Math.round(modalItem.prix * 100) + selected.deltaCents) / 100;
    var badPrice = (modalItem.optionGroups || []).some(function (g) { return g.choices.some(function (c) { return selected.ids.indexOf(c.id) >= 0 && effectiveChoicePrice(c, selected.format) == null; }); });
    $("#modal-price").textContent = badPrice ? "Option non proposée dans ce format : retirez-la ou changez de format" : money(price);
    /* seul le montant change : réécrire le bouton entre l'appui et le relâchement de la souris ferait perdre le clic */
    $("b", $("#modal-ok")).textContent = badPrice ? "—" : money(price * q);
    $$("[data-choice-price]", $("#modal-options")).forEach(function (el) {
      var choice;
      modalItem.optionGroups.some(function (g) { choice = g.choices.find(function (c) { return c.id === el.getAttribute("data-choice-price"); }); return !!choice; });
      var delta = effectiveChoicePrice(choice, selected.format);
      el.textContent = delta == null ? " (non proposé dans ce format)" : blocked[choice.id] ? " (à choisir d’abord parmi les " + blocked[choice.id] + " inclus)" : delta ? " (" + (delta > 0 ? "+" : "−") + money(Math.abs(delta) / 100) + ")" : "";
    });
  }
  function openModal(item, optKeys) {
    modal = $("#modal");
    modalItem = item;
    $("#modal-title").textContent = typo(item.nom);
    $("#modal-desc").textContent = typo(item.desc);
    $("#modal-base-price").textContent = "Prix de base de la carte : " + money(item.prix) + ". Choisissez vos options ci-dessous.";
    $("#modal-price").textContent = money(item.prix);
    $("#modal-options").innerHTML = remoteOptions(item);
    $("#modal-options").onchange = function () { $("#modal-error").textContent = ""; modalTotal(); };
    $("#modal-error").textContent = "";
    $("#modal-qty").value = 1;
    $("#modal-note").value = "";
    modalTotal();
    lastFocus = document.activeElement;
    modal.hidden = false;
    /* chaque fiche s'ouvre en haut : sinon elle garde le défilement de la précédente et cache les choix obligatoires */
    var scroller = $(".modal__scroll", modal);
    if (scroller) scroller.scrollTop = 0;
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
    var selected = selectedOptions();
    if (selected.invalid) { $("#modal-error").textContent = "Vérifiez votre choix pour « " + selected.invalid + " »."; return; }
    addLine(modalItem, selected.labels, modalQty(), $("#modal-note").value.trim().slice(0, 100), selected.ids, selected.delta, selected.label);
    closeModal();
  }

  /* ---------- panier ---------- */
  function optLabel(line) {
    if (typeof line.label === "string") return line.label;
    var options = line.options || {};
    return Object.keys(options).map(function (k) { return options[k]; }).join(" · ");
  }
  /* Clé d'une ligne : produit, choix (identifiants triés) et note. Deux sélections qui portent les mêmes noms dans des
     groupes différents (« Olives » inclus, « Olives » en supplément) n'ont pas le même prix : ce sont deux lignes. */
  function addLine(item, options, qty, note, choiceIds, delta, label) {
    var key = lineKey(item.id, choiceIds, note);
    var existing = state.cart.filter(function (l) { return l.key === key; })[0];
    if (!existing && state.cart.length >= 50) { toast("La commande est limitée à 50 lignes. Appelez-nous pour une commande de groupe."); return; }
    if (existing) existing.qty = Math.min(20, existing.qty + qty);
    else state.cart.push({ key: key, id: item.id, nom: item.nom, prix: (Math.round(item.prix * 100) + Math.round((delta || 0) * 100)) / 100, qty: qty, options: options, label: typeof label === "string" ? label : optLabel({ options: options }), note: note, choiceIds: choiceIds || [] });
    save();
    renderCart();
    flashCart(item.nom);
  }
  function changeQty(key, delta) {
    var idx = -1;
    state.cart.forEach(function (l, i) { if (l.key === key) idx = i; });
    state.cart = state.cart.map(function (l) {
      if (l.key === key) l.qty = Math.min(QTY_MAX, l.qty + delta);
      return l;
    }).filter(function (l) { return l.qty > 0; });
    save();
    renderCart();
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
      lines.innerHTML = '<div class="panier__vide">' + mark() + "<strong>Rien dans le cadre.</strong>" +
        '<span>Touchez <i class="plus-ex" aria-hidden="true">+</i><span class="visually-hidden">le bouton plus</span> sur un plat pour commencer.</span>' +
        '<button type="button" class="btn btn--ghost" id="panier-voir-carte">Voir la carte</button></div>';
      $("#panier-voir-carte").addEventListener("click", function () {
        toggleDrawer(false);
        scrollTo($("#carte"));
      });
    } else {
      lines.innerHTML = state.cart.map(function (l) {
        return '<div class="ligne">' +
          '<div class="ligne__info"><strong>' + T(l.nom) + "</strong>" +
          (optLabel(l) ? '<span class="ligne__opt">' + T(optLabel(l)) + "</span>" : "") +
          (l.note ? '<span class="ligne__opt">«' + NBSP + T(l.note) + NBSP + "»</span>" : "") + "</div>" +
          '<div class="ligne__qty"><button type="button" aria-label="Retirer un : ' + T(l.nom) + '" data-key="' + esc(l.key) + '" data-d="-1">−</button><span class="tnum">' + l.qty + '</span><button type="button" aria-label="Ajouter un : ' + T(l.nom) + '" data-key="' + esc(l.key) + '" data-d="1">+</button></div>' +
          '<div class="ligne__prix tnum">' + money(l.prix * l.qty) + "</div></div>";
      }).join("");
      $$(".ligne__qty button", lines).forEach(function (b) {
        b.addEventListener("click", function () { changeQty(b.getAttribute("data-key"), parseInt(b.getAttribute("data-d"), 10)); });
      });
    }
    var fee = deliveryFee();
    $("#panier-sous-total").textContent = money(subtotal());
    $("#panier-livraison").textContent = state.mode === "livraison" ? (!fraisValides() ? "À confirmer" : (!state.cart.length ? "—" : (fee ? money(fee) : "Offerte"))) : "—";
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
    } else if (!fraisValides()) {
      warn.hidden = true;
    } else if (state.mode === "livraison" && !minimumOk()) {
      var liv = s.livraison;
      warn.hidden = false;
      warn.textContent = "Minimum de commande en livraison" + NBSP + ": " + money(liv.minimum) + " (il manque " + money(liv.minimum - subtotal()) + ").";
    } else if (state.mode === "livraison" && nextTier(s, subtotal())) {
      /* le prochain palier du barème : combien il manque, et ce que la livraison coûtera alors */
      var tier = nextTier(s, subtotal());
      warn.hidden = false;
      warn.textContent = "Plus que " + money((toCents(tier.des) - toCents(subtotal())) / 100) + (tier.frais ? " pour une livraison à " + money(tier.frais) + "." : " pour la livraison offerte.");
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
    box.innerHTML = '<p class="label label--plain">Et pour finir' + NNBSP + '?</p><div class="sugg">' + ids.map(function (id) {
      var f = findItem(id);
      if (!f) return "";
      return '<button type="button" data-id="' + esc(id) + '" aria-label="Ajouter ' + T(f.item.nom) + ", " + money(f.item.prix) + '"><span>' + T(f.item.nom) + '</span><em class="tnum">' + money(f.item.prix) + "</em>" + PLUS + "</button>";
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
    if (catalogueLoading || (state.secteur && state.secteur !== activeRestaurant)) return;
    if (!state.cart.length) return;
    if (!sector()) { editLocation("Choisissez d’abord votre secteur" + NBSP + ": code postal, commune ou l’un des deux restaurants ci-dessous."); return; }
    toggleDrawer(false);
    $("#etape-coordonnees").hidden = false;
    $$(".livraison-only").forEach(function (el) { el.hidden = state.mode !== "livraison"; });
    $$(".livraison-only input").forEach(function (i) { i.required = state.mode === "livraison"; });
    renderSlots();
    renderRecap();
    if (connected) prefillAccount();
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
      return "<li><span>" + l.qty + NBSP + "×" + NBSP + T(l.nom) + (optLabel(l) ? " <em>(" + T(optLabel(l)) + ")</em>" : "") + '</span><span class="tnum">' + money(l.prix * l.qty) + "</span></li>";
    }).join("") + (deliveryFee() ? '<li><span>Livraison</span><span class="tnum">' + money(deliveryFee()) + "</span></li>" : (horsLivraison() ? "<li><span>Livraison</span><span>À confirmer</span></li>" : ""));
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
      lines.push(l.qty + " x " + l.nom + (optLabel(l) ? " (" + optLabel(l) + ")" : "") + (l.note ? " – " + l.note : "") + " : " + moneyTxt(l.prix * l.qty));
    });
    if (order.livraison) lines.push("Livraison : " + moneyTxt(order.livraison));
    else if (order.mode === "livraison" && !fraisValides()) lines.push("Livraison : frais à confirmer avec le restaurant");
    else if (order.mode === "livraison") lines.push("Livraison : offerte");
    lines.push((order.mode === "livraison" && !fraisValides() ? "TOTAL hors livraison : " : "TOTAL : ") + moneyTxt(order.total));
    lines.push("");
    lines.push(order.client.prenom + " " + order.client.nom + " · " + order.client.telephone);
    if (order.mode === "livraison") lines.push(order.client.adresse + ", " + order.client.cp + " " + order.client.ville);
    lines.push("Paiement : " + order.paiement);
    if (order.client.note) lines.push("Note : " + order.client.note);
    return lines.join("\n");
  }
  function submitOrder(form) {
    if (catalogueLoading || state.secteur !== activeRestaurant) { $("#form-msg").textContent = "Choisissez le restaurant et attendez le chargement de sa carte."; return; }
    if (connected) { submitRemoteOrder(form); return; }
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
    if (btn.disabled) return;
    btn.disabled = true;
    var endpoint = (MENU.commande.endpoint || "").trim();
    var finish = function (sent) {
      btn.disabled = false;
      keepOrder(order, sent);
      showConfirmation(order, sent);
      if (sent) { state.cart = []; save(); renderCart(); }
    };
    if (!endpoint) { finish(false); return; }
    var safeEndpoint = api && api.safeURL(endpoint);
    if (!safeEndpoint) { finish(false); return; }
    fetch(safeEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order), credentials: "same-origin", mode: "same-origin", redirect: "error" })
      .then(function (r) { if (!r.ok) throw new Error(r.statusText); finish(true); })
      .catch(function () { finish(false); });
  }
  /* L'envoi : scène noire et ticket de papier. Tant que « sent » est faux, rien n'est parti :
     le titre le dit, et le ticket porte « À envoyer ». */
  function showConfirmation(order, sent) {
    var s = sector();
    var box = $("#confirmation");
    var text = orderText(order);
    var smsHref = "sms:" + s.tel_lien + "?&body=" + encodeURIComponent(text);
    var isLiv = order.mode === "livraison";
    var hors = isLiv && !fraisValides();
    /* L'appel est le geste sûr. Le SMS n'est proposé que si menu.json → commande.sms_commande est vrai
       (à n'activer qu'une fois confirmé que le restaurant lit les SMS sur ce numéro) ; il passe alors devant
       sur téléphone, et l'appel reste devant sur grand écran avec souris, où un lien sms: ne mène nulle part. */
    var sms = MENU.commande.sms_commande === true;
    var callFirst = !sms || !!(window.matchMedia && window.matchMedia("(min-width: 900px) and (hover: hover) and (pointer: fine)").matches);
    var smsBtn = sms
      ? '<a class="btn btn--lg confirm__sms ' + (callFirst ? "btn--ghost" : "btn--primary") + '" href="' + smsHref + '">Envoyer par SMS</a>' : "";
    var telBtn = '<a class="btn btn--lg confirm__tel ' + (callFirst ? "btn--primary" : "btn--ghost") + '" href="tel:' + esc(s.tel_lien) + '">Appeler le ' + tel(s.telephone) + "</a>";
    var rows = order.lignes.map(function (l) {
      return '<li><b class="tnum">' + l.qty + "</b><span>" + T(l.nom) +
        (optLabel(l) ? "<em>" + T(optLabel(l)) + "</em>" : "") +
        (l.note ? "<em>«" + NBSP + T(l.note) + NBSP + "»</em>" : "") + '</span><i class="tnum">' + money(l.prix * l.qty) + "</i></li>";
    }).join("");
    box.innerHTML =
      '<div class="contours" data-contours aria-hidden="true"></div>' +
      '<div class="wrap confirm">' +
      '<h1 class="visually-hidden">Votre commande O’Cadre' + NBSP + ": " + (sent ? "envoyée" : "à transmettre") + "</h1>" +
      '<div class="confirm__say">' +
      '<p class="label">' + (sent ? "Commande envoyée" : "Dernier geste") + "</p>" +
      '<h2 tabindex="-1">' + (sent ? "C’est <em>envoyé.</em>" : (sms ? "Il ne reste qu’à <em>l’envoyer.</em>" : "Il ne reste qu’à <em>appeler.</em>")) + "</h2>" +
      (sent
        ? '<p class="lead">' + T(s.restaurant) + " a bien reçu votre commande.</p>"
        : '<p class="lead">Votre commande n’a pas été envoyée. Votre panier est conservé. ' + (sms
            ? "Appelez le restaurant, ou envoyez-la par SMS" + NBSP + ": c’est lui qui vous la confirme."
            : "Appelez " + T(s.restaurant) + " et annoncez-la, ticket sous les yeux" + NBSP + ": c’est le restaurant qui vous la confirme.") + "</p>" +
          '<div class="confirm__actions">' + (callFirst ? telBtn + smsBtn : smsBtn + telBtn) + "</div>" +
          '<p class="confirm__more"><button type="button" class="link" id="copier">Copier la commande</button><span role="status" id="copier-msg"></span></p>') +
      '<p class="confirm__alt"><a class="link" id="nouvelle-commande" href="commander.html">Préparer une nouvelle commande</a>' +
      /* le lien « Espace client » reste quand le bloc ocadre.com juste dessous n'est pas affiché ; sinon le bloc mène déjà à cette adresse */
      (s.espace_client && (sent || ordersOpenHere()) ? '<span> · Déjà un compte' + NNBSP + '? <a class="link" href="' + esc(s.espace_client) + '" target="_blank" rel="noopener">Espace client ' + T(s.nom) + "</a></span>" : "") + "</p>" +
      (sent || ordersOpenHere() ? "" : '<div class="commande-ocadre commande-ocadre--confirm" data-commande-ocadre data-bouton="btn--ghost"></div>') +
      "</div>" +
      '<div class="ticket-wrap"><article class="ticket sec--creme entaille entaille--libre" aria-label="Votre ticket de commande">' +
      '<div class="ticket__corps">' +
      '<header class="ticket__head">' + mark() + '<div><small class="micro">Commande</small><strong class="tnum">' + esc(order.numero) + "</strong></div></header>" +
      '<dl class="ticket__meta"><div><dt>' + (isLiv ? "Livraison" : "À emporter") + "</dt><dd>" + T(order.creneau.jour) + '<b class="ticket__hour">' + hfmt(order.creneau.heure) + "</b></dd></div>" +
      "<div><dt>Restaurant</dt><dd>" + T(s.restaurant) + '<br><span class="tnum">' + tel(s.telephone) + "</span>" +
      (!isLiv && !hasPlace(s) ? "<br>Retrait" + NBSP + ": lieu à confirmer" : "") + "</dd></div></dl>" +
      '<ul class="ticket__lines">' + rows + (isLiv && !hors ? '<li class="ticket__livraison"><b></b><span>Livraison</span><i class="tnum">' + (order.livraison ? money(order.livraison) : "Offerte") + "</i></li>" : "") + "</ul>" +
      '<p class="ticket__total"><span>' + (hors ? "Total hors livraison" : "Total") + '</span><strong class="tnum">' + money(order.total) + "</strong></p>" +
      '<p class="ticket__note">' + (MENU.tarifs_valides === true ? "" : "Le restaurant confirme la commande et le total. ") + (hors ? "Frais de livraison à confirmer avec le restaurant." : "") + "</p>" +
      '<dl class="ticket__meta ticket__meta--client"><div><dt>Pour</dt><dd>' + esc(order.client.prenom + " " + order.client.nom) + '<br><span class="tnum">' + esc(order.client.telephone) + "</span></dd></div>" +
      "<div><dt>" + (isLiv ? "Adresse" : "Paiement prévu") + "</dt><dd>" + (isLiv ? esc(order.client.adresse) + "<br>" + esc(order.client.cp + " " + order.client.ville) : esc(order.paiement)) + "</dd></div>" +
      (isLiv ? "<div><dt>Paiement prévu</dt><dd>" + esc(order.paiement) + "</dd></div>" : "") +
      (order.client.note ? "<div><dt>Note</dt><dd>" + esc(order.client.note) + "</dd></div>" : "") + "</dl>" +
      '<p class="ticket__foot">Goûtez la différence.</p>' +
      "</div>" +
      '<p class="entaille__onglet ticket__state"><span>Ticket</span> <b>' + (sent ? "envoyé" : sms ? "à envoyer" : "à annoncer") + "</b></p>" +
      "</article></div>" +
      '<pre class="confirm__recap visually-hidden">' + esc(text) + "</pre>" +
      "</div>";
    box.hidden = false;
    renderExternalOrder();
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

  function applyCatalogue(catalogue, restaurants, restaurantId) {
    if (!catalogue || !Array.isArray(catalogue.categories) || !catalogue.categories.length || !restaurants || !Array.isArray(restaurants.items) || !restaurants.items.length) throw new Error("Catalogue indisponible");
    if (!restaurants.items.some(function (r) { return r.id === restaurantId && r.isActive !== false; })) throw new Error("Restaurant indisponible");
    var originals = MENU.categories;
    MENU.categories = catalogue.categories.map(function (c) {
      var old = originals.find(function (x) { return x.id === c.id || x.id === c.slug; }) || {};
      return { id: c.id, nom: c.name, sous_titre: (activeRestaurant === "forbach" ? c.description || old.sous_titre : old.sous_titre || c.description) || "", image: old.image, image_largeur: old.image_largeur || 160, options: [], items: c.products.map(function (p) {
        var oldItem = (old.items || []).find(function (x) { return x.id === p.id; }) || {};
        var image = productPhoto(p.imageUrl) ? p.imageUrl : oldItem.image;
        var oldChoices = (oldItem.optionGroups || []).reduce(function (choices, group) { return choices.concat(group.choices); }, []);
        var groups = (p.optionGroups || []).map(function (group) {
          return Object.assign({}, group, { choices: group.choices.map(function (choice) {
            var oldChoice = oldChoices.find(function (c) { return c.id === choice.id; });
            return Object.assign({}, choice, { description: choice.description || (oldChoice && oldChoice.description) });
          }) });
        });
        if (!cents(p.basePriceCents) || p.basePriceCents < 0) throw new Error("Prix API invalide");
        var product = Object.assign({}, oldItem, { id: p.id, nom: p.name, desc: p.description, prix: p.basePriceCents / 100, image: image, populaire: p.isFeatured, available: p.isAvailable, optionGroups: groups, allergens: p.allergens,
          prix_min_cents: p.minimumPriceCents, prix_formats: p.priceFormats ? p.priceFormats.map(function (f) { return { nom: f.name, prix: f.priceCents / 100 }; }) : undefined,
          numero: p.menuNumber == null ? oldItem.numero : p.menuNumber, halal_carte: p.halalOnMenu == null ? oldItem.halal_carte : p.halalOnMenu });
        prepareItem(product, null, true);
        if (!product.prix_formats) {
          var format = product.optionGroups.find(function (g) { return g.kind === "format"; });
          if (format) product.prix_formats = format.choices.map(function (choice) { return { nom: choice.name, prix: (p.basePriceCents + choice.priceDeltaCents) / 100 }; });
        }
        return product;
      }) };
    });
    var oldSectors = MENU.secteurs;
    MENU.secteurs = restaurants.items.filter(function (r) { return ACTIVE_RESTAURANTS.indexOf(r.id) >= 0 && r.isActive !== false; }).map(function (r) {
      var old = oldSectors.find(function (x) { return x.id === r.id || x.id === r.slug; });
      return Object.assign({}, old || {}, { id: r.id, nom: old ? old.nom : r.city, restaurant: r.name, adresse: [r.street, r.postalCode, r.city].join(" "), telephone: r.phone, tel_lien: r.phone.replace(/\s/g, ""),
        codes_postaux: r.deliveryPostalCodes, communes: old ? old.communes : [r.city], espace_client: "compte.html", isOpenNow: r.isOpenNow, acceptsOrders: r.isOpenForOrders,
        modes: r.deliveryEnabled ? ["livraison", "emporter"] : ["emporter"],
        site_commande: old ? old.site_commande || old.espace_client : "",
        livraison: { minimum: (r.minimumDeliveryCents || 0) / 100, paliers: (r.deliveryFeeTiers || []).map(function (tier) { return { des: tier.fromCents / 100, frais: tier.feeCents / 100 }; }) } });
    });
  }

  function remoteOptions(item) {
    return (item.optionGroups || []).map(function (g) {
      var multi = g.maxChoices > 1;
      var minimum = Math.max(g.minChoices, g.isRequired ? 1 : 0);
      var defaults = g.choices.filter(function (c) { return c.isDefault; }).map(function (c) { return c.id; });
      if (!defaults.length && minimum && !multi && g.choices[0]) defaults.push(g.choices[0].id);
      var none = !minimum && !multi ? '<input type="radio" name="' + esc(g.id) + '" id="none-' + esc(g.id) + '" value=""' + (!defaults.length ? ' checked' : '') + '><label for="none-' + esc(g.id) + '">Aucun</label>' : '';
      return '<fieldset class="opt"><legend>' + esc(g.name) + (minimum ? ' (obligatoire)' : ' (facultatif)') + (multi ? ' · ' + minimum + ' à ' + g.maxChoices + ' choix' : '') + '</legend><div class="opt__choices">' + none + g.choices.map(function (c) {
        return '<input type="' + (multi ? 'checkbox' : 'radio') + '" name="' + esc(g.id) + '" id="choice-' + esc(c.id) + '" value="' + esc(c.id) + '"' + (defaults.indexOf(c.id) >= 0 ? ' checked' : '') + '><label for="choice-' + esc(c.id) + '">' + esc(c.name) + '<span data-choice-price="' + esc(c.id) + '"></span>' + (c.description ? '<small>' + T(c.description) + '</small>' : '') + '</label>';
      }).join("") + '</div></fieldset>';
    }).join("");
  }

  function selectedOptions() {
    var ids = $$("input:checked", $("#modal-options")).map(function (el) { return el.value; }).filter(Boolean);
    return selection(modalItem, ids);
  }

  function message(text, isError) { var box = $("#checkout-message"); box.textContent = text; box.hidden = !text; box.classList.toggle("is-error", !!isError); }

  function toast(text) { var t = $("#toast"); t.textContent = text; t.classList.add("is-visible"); clearTimeout(flashCart.timer); flashCart.timer = setTimeout(function () { t.classList.remove("is-visible"); }, 3500); }

  async function refreshFavorites() {
    if (!connected || !api.isAuthenticated()) { updateFavorites(); return; }
    var generation = authGeneration;
    try { var result = await api.request("/favorites"); if (generation !== authGeneration || !api.isAuthenticated()) return; favorites = result.productIds; updateFavorites(); } catch (_) { /* Le panier reste utilisable. */ }
  }

  function updateFavorites() { $$("[data-favorite]").forEach(function (b) { var active = favorites.indexOf(b.dataset.favorite) >= 0; b.setAttribute("aria-pressed", String(active)); b.textContent = active ? "♥" : "♡"; }); }

  async function toggleFavorite(button) {
    if (!connected || !api.isAuthenticated()) { toast("Connectez-vous dans Mon compte pour enregistrer vos favoris."); return; }
    var id = button.dataset.favorite, active = favorites.indexOf(id) >= 0;
    var generation = authGeneration;
    button.disabled = true;
    try {
      await api.request("/favorites/" + encodeURIComponent(id), { method: active ? "DELETE" : "PUT" });
      if (generation !== authGeneration || !api.isAuthenticated()) return;
      favorites = favorites.filter(function (x) { return x !== id; });
      if (!active) favorites.push(id);
      updateFavorites();
    } catch (error) { toast(error.message); } finally { button.disabled = false; }
  }

  function parisDate() {
    var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    function part(t) { return parts.find(function (p) { return p.type === t; }).value; }
    return part("year") + "-" + part("month") + "-" + part("day");
  }

  async function prefillAccount() {
    var generation = authGeneration;
    var note = $("#checkout-account");
    note.hidden = false;
    $("#prenom").required = false;
    $("#nom").required = false;
    $$("input[name=paiement]").forEach(function (el) { el.disabled = true; });
    $("#payment-help").textContent = "La commande sera enregistrée en attente de paiement. Le paiement sécurisé sera proposé ensuite si disponible.";
    if (!api.isAuthenticated()) { note.innerHTML = 'Connectez-vous pour commander et retrouver le suivi dans votre compte. <a href="compte.html?retour=commande">Se connecter ou créer un compte</a>. Votre panier est conservé.'; return; }
    note.innerHTML = 'Commande avec votre compte O’Cadre. <a href="compte.html">Gérer mon profil</a>.';
    var results = await Promise.allSettled([api.request("/auth/me"), api.request("/addresses")]);
    if (generation !== authGeneration || !api.isAuthenticated()) return;
    if (results[0].status === "fulfilled") {
      var user = results[0].value.user, names = user.name.split(" ");
      if (!$("#prenom").value) $("#prenom").value = names.shift() || "";
      if (!$("#nom").value) $("#nom").value = names.join(" ");
      if (!$("#telephone").value) $("#telephone").value = user.phone || "";
    }
    if (results[1].status === "fulfilled") {
      addresses = results[1].value.items;
      var select = $("#saved-address");
      select.innerHTML = '<option value="">Saisir une nouvelle adresse</option>' + addresses.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.label + ' · ' + a.street + ', ' + a.city) + '</option>'; }).join("");
      select.onchange = function () { var a = addresses.find(function (x) { return x.id === select.value; }); if (!a) { $("#adresse").value = ""; $("#cp2").value = ""; $("#ville").value = ""; } if (a) { $("#adresse").value = a.street; $("#cp2").value = a.postalCode; $("#ville").value = a.city; } };
      var defaultAddress = addresses.find(function (a) { return a.isDefault; });
      if (defaultAddress && !$("#adresse").value) { select.value = defaultAddress.id; select.onchange(); }
    }
  }

  async function submitRemoteOrder(form) {
    if (submitting) return;
    if (catalogueLoading || state.secteur !== activeRestaurant) { message("Attendez le chargement de la carte de votre restaurant.", true); return; }
    await api.ready;
    if (submitting) return;
    if (!api.isAuthenticated()) { message("Connectez-vous depuis le lien Mon compte ci-dessus, puis reprenez votre commande.", true); return; }
    if (!settings.ordersEnabled) { message("La commande en ligne est fermée. Appelez le restaurant pour commander.", true); return; }
    if (!state.cart.length || !minimumOk()) { message("Vérifiez votre panier et le minimum de livraison.", true); return; }
    if (state.cart.length > 50) { message("Limitez votre commande à 50 lignes ou appelez le restaurant.", true); return; }
    var phone = $("#telephone").value.trim();
    if (!/^(?:\+33|0)[1-9](?:\s?\d{2}){4}$/.test(phone)) { message("Indiquez un numéro de téléphone français valide.", true); return; }
    var generation = authGeneration;
    var btn = $("button[type=submit]", form);
    submitting = true;
    btn.disabled = true;
    message("Enregistrement de votre commande…", false);
    try {
      var addressId;
      if (state.mode === "livraison") {
        var street = $("#adresse").value.trim(), cp = $("#cp2").value.trim(), city = $("#ville").value.trim();
        var match = addresses.find(function (a) { return a.street === street && a.postalCode === cp && a.city === city; });
        if (!match) { match = await api.request("/addresses", { method: "POST", body: { label: "Commande web", street: street, postalCode: cp, city: city } }); addresses.push(match); }
        addressId = match.id;
      }
      var notes = [$("#note").value.trim()].concat(state.cart.filter(function (l) { return l.note; }).map(function (l) { return l.nom + ' : ' + l.note; })).filter(Boolean).join(" ; ");
      if (notes.length > 300) throw new Error("Limitez l’ensemble de vos précisions à 300 caractères.");
      if (generation !== authGeneration || !api.isAuthenticated()) return;
      var payload = { restaurantId: state.secteur, mode: state.mode === "livraison" ? "DELIVERY" : "PICKUP", slotStart: $("#heure").value, addressId: addressId,
        contactPhone: phone, note: notes || undefined, items: state.cart.map(function (l) { return { productId: l.id, quantity: l.qty, choiceIds: Array.from(new Set(l.choiceIds || [])) }; }) };
      payload.clientRequestId = await orderRequestId(payload);
      if (generation !== authGeneration || !api.isAuthenticated()) return;
      var order = await api.request("/orders", { method: "POST", body: payload });
      clearOrderRequest();
      if (generation !== authGeneration || !api.isAuthenticated()) return;
      state.cart = []; save(); renderCart();
      showRemoteConfirmation(order);
    } catch (error) { if (generation === authGeneration) message(error.message + " Votre panier est conservé. Si la connexion a été interrompue, vérifiez vos commandes dans Mon compte avant de réessayer.", true); }
    finally { submitting = false; btn.disabled = false; }
  }

  function clearOrderRequest() { pendingRequest = null; try { sessionStorage.removeItem(REQUEST_KEY); } catch (_) { /* privé */ } }
  async function orderRequestId(payload) {
    var user = api.getSession().user.id;
    /* Le stockage ne contient que l’identifiant aléatoire et une empreinte SHA-256. */
    if (!window.crypto || !window.crypto.getRandomValues || !window.crypto.subtle) throw new Error("Une connexion sécurisée est nécessaire pour commander.");
    var source = JSON.stringify({ user: user, payload: payload });
    var digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
    var fingerprint = Array.from(new Uint8Array(digest), function (b) { return b.toString(16).padStart(2, "0"); }).join(""), saved = pendingRequest;
    try { saved = saved || JSON.parse(sessionStorage.getItem(REQUEST_KEY) || "null"); } catch (_) { /* privé */ }
    if (saved && saved.fingerprint === fingerprint && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.id)) return saved.id;
    var bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes); bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    var hex = Array.from(bytes, function (x) { return x.toString(16).padStart(2, "0"); }).join("");
    var id = hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
    pendingRequest = { id: id, fingerprint: fingerprint };
    try { sessionStorage.setItem(REQUEST_KEY, JSON.stringify(pendingRequest)); } catch (_) { /* La requête reste dédupliquée durant ce chargement. */ }
    return id;
  }


  function renderRemoteSlots() {
    var s = sector(), day = $("#jour"), time = $("#heure"), box = $("#slots");
    if (!s) return;
    var today = parisDate();
    var days = [0, 1].map(function (i) {
      var d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i);
      return { value: d.toISOString().slice(0, 10), label: (i ? "Demain" : "Aujourd’hui") + " · " + new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" }).format(d) };
    });
    day.innerHTML = days.map(function (d) { return '<option value="' + d.value + '">' + esc(d.label) + '</option>'; }).join("");
    var currentSlots = [];
    function chips(focus) {
      box.innerHTML = '<div class="slots__days" role="group" aria-label="Jour">' + days.map(function (d) {
        var active = day.value === d.value;
        return '<button type="button" data-day="' + d.value + '" aria-pressed="' + active + '"' + (active ? ' class="is-on"' : '') + '>' + esc(d.label) + '</button>';
      }).join("") + '</div><div class="slots__times" role="group" aria-label="Heure de Paris">' + currentSlots.map(function (slot) {
        var active = time.value === slot.start;
        return '<button type="button" class="tnum' + (active ? ' is-on' : '') + '" data-time="' + esc(slot.start) + '" aria-pressed="' + active + '">' + esc(slot.label) + '</button>';
      }).join("") + '</div>';
      $$("[data-day]", box).forEach(function (b) { b.onclick = function () { day.value = b.dataset.day; fill(); }; });
      $$("[data-time]", box).forEach(function (b) { b.onclick = function () { time.value = b.dataset.time; slotError(""); chips("[data-time].is-on"); }; });
      if (focus) { var f = $(focus, box); if (f) f.focus({ preventScroll: true }); }
    }
    async function fill() {
      var generation = ++slotGeneration;
      currentSlots = []; time.disabled = true;
      time.innerHTML = '<option value="">Chargement des créneaux…</option>'; chips();
      $("#slot-help").textContent = "Disponibilités du restaurant, heure de Paris.";
      slotError("");
      try {
        var response = await api.request("/restaurants/" + encodeURIComponent(s.id) + "/slots?mode=" + (state.mode === "livraison" ? "DELIVERY" : "PICKUP") + "&date=" + day.value);
        if (generation !== slotGeneration) return;
        currentSlots = response.slots.filter(function (x) { return x.available; });
        time.innerHTML = '<option value="">' + (currentSlots.length ? "Choisir une heure" : "Aucun créneau disponible") + '</option>' + currentSlots.map(function (x) { return '<option value="' + esc(x.start) + '">' + esc(x.label) + '</option>'; }).join("");
        time.disabled = !currentSlots.length;
        chips();
        if (!currentSlots.length) $("#slot-help").textContent = "Aucun créneau ce jour. Essayez demain ou appelez le restaurant.";
      } catch (error) {
        if (generation === slotGeneration) { time.innerHTML = '<option value="">Créneaux indisponibles</option>'; slotError(error.message); }
      }
    }
    day.onchange = fill;
    time.onchange = function () { if (time.value) slotError(""); chips(); };
    fill();
  }
  function showRemoteConfirmation(order) {
    var box = $("#confirmation");
    var rows = (order.items || []).map(function (line) { return '<li><b class="tnum">' + line.quantity + '</b><span>' + T(line.productName) + (line.choices && line.choices.length ? '<em>' + T(line.choices.map(function (c) { return c.choiceName; }).join(' · ')) + '</em>' : '') + '</span><i class="tnum">' + money(line.lineTotalCents / 100) + '</i></li>'; }).join("");
    var slot = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short" }).format(new Date(order.slotStart));
    box.innerHTML = '<div class="contours" data-contours aria-hidden="true"></div><div class="wrap confirm"><div class="confirm__say"><p class="label">Commande enregistrée</p><h2 tabindex="-1">À vous de <em>jouer.</em></h2><p class="lead">Votre commande n° ' + esc(order.orderNumber) + ' est enregistrée. Paiement en attente. Son état est confirmé par le serveur.</p><div class="confirm__actions">' + (settings.paymentsEnabled ? '<button class="btn btn--primary btn--lg" type="button" id="pay-order">Payer par carte</button>' : '<p>Le paiement en ligne est indisponible. Contactez le restaurant avant votre déplacement.</p>') + '<a class="btn btn--paper" href="compte.html?commande=' + encodeURIComponent(order.id) + '">Suivre ma commande</a></div><p class="confirm__alt"><a class="link" href="commander.html">Nouvelle commande</a></p><p id="payment-error" class="form-msg is-err" role="alert"></p></div><div class="ticket-wrap"><article class="ticket sec--creme entaille entaille--libre" aria-label="Votre ticket de commande"><div class="ticket__corps"><header class="ticket__head">' + mark() + '<div><small class="micro">Commande</small><strong class="tnum">' + esc(order.orderNumber) + '</strong></div></header><dl class="ticket__meta"><div><dt>Créneau</dt><dd>' + esc(slot) + '</dd></div><div><dt>Restaurant</dt><dd>' + T(order.restaurant ? order.restaurant.name : sector().restaurant) + '</dd></div></dl><ul class="ticket__lines">' + rows + '</ul><p class="ticket__total"><span>Total</span><strong class="tnum">' + money(order.totalCents / 100) + '</strong></p><p class="ticket__note">Paiement en attente</p><p class="ticket__foot">Goûtez la différence.</p></div><p class="entaille__onglet ticket__state"><span>Commande</span><b>enregistrée</b></p></article></div></div>';
    box.hidden = false;
    ["#etape-coordonnees", "#etape-ou", "#carte", "#panier"].forEach(function (id) { $(id).hidden = true; });
    document.body.classList.remove("is-checkout"); document.body.classList.add("is-confirmed"); dropOrder();
    var pay = $("#pay-order");
    if (pay) pay.onclick = async function () {
      pay.disabled = true;
      try { var result = await api.request("/orders/" + encodeURIComponent(order.id) + "/checkout?client=web", { method: "POST" }); var url = api.validCheckoutURL(result.checkoutUrl); if (!url) throw new Error("Lien de paiement invalide. Consultez Mon compte."); location.assign(url); }
      catch (error) { $("#payment-error").textContent = error.message; pay.disabled = false; }
    };
    setStep(4); window.scrollTo({ top: 0, behavior: "auto" }); $("h2", box).focus({ preventScroll: true });
  }

  /* Les mots suivent l'état réel : tant que la commande n'est pas ouverte ici, la page prépare un brouillon
     (« Continuer », « Voir mon récapitulatif », étape « Appel ») ; « Commander » et « Valider » ne reviennent
     qu'avec le serveur et la commande ouverte. */
  function renderOrderLabels() {
    var open = ordersOpenHere();
    var go = $("#panier-commander span"), ok = $("#form-valider span"), last = $$(".stepper li span")[3];
    if (go) go.textContent = open ? "Commander" : "Continuer";
    if (ok) ok.textContent = open ? "Valider ma commande" : "Voir mon récapitulatif";
    if (last) last.textContent = open ? "Envoi" : "Appel";
    $$(".panier__fine").forEach(function (el) {
      el.textContent = open
        ? "Connectez-vous pour commander et retrouver le suivi dans votre compte."
        : connected ? "Commande en ligne fermée. Vous pouvez préparer votre panier et contacter le restaurant."
        : "Brouillon uniquement : le restaurant doit confirmer votre commande, le prix et le créneau.";
    });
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
    updateCatalogueText();
    photoNotice($("#carte-nav"));
    var chapters = 0;
    blocks.forEach(function (box) {
      var ids = (box.getAttribute("data-carte-cats") || "").split(/\s+/).filter(Boolean);
      var cats = MENU.categories.filter(function (c) { return ids.indexOf(c.id) >= 0; });
      var chapter = box.closest(".chap");
      if (chapter) chapter.hidden = !cats.length;
      if (!cats.length) { box.innerHTML = ""; return; }
      if (chapter) { chapters++; var number = $(".entaille__onglet b", chapter); if (number) number.textContent = String(chapters).padStart(2, "0"); }
      box.innerHTML = cats.map(function (c) {
        return (cats.length > 1 ? '<h3 class="label items__sub">' + T(c.nom) + "</h3>" : "") +
          '<div class="items items--lecture items--photos">' + c.items.map(function (it) { return itemCard(it, c, true, cats.length > 1 ? 4 : 3); }).join("") + "</div>";
      }).join("");
      box.hidden = false;
    });
    $$("[data-carte-note]").forEach(function (el) { el.hidden = false; });
    $$("[data-tarifs-notice]").forEach(function (el) { el.hidden = MENU.tarifs_valides === true; });
    /* un lien direct carte.html#pates : les listes viennent d'allonger la page, on y retourne */
    var hid = ""; try { hid = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : ""; } catch (_) { /* URL invalide */ }
    var hel = hid ? document.getElementById(hid) : null;
    if (hel && hel.scrollIntoView) hel.scrollIntoView();
  }

  /* ---------- init ---------- */
  function init() {
    load();
    $("#order-service").innerHTML = connected
      ? (settings.ordersEnabled ? 'Compte, favoris et commandes au même endroit. <a class="link" href="compte.html?retour=commande">Mon compte</a>.' : 'La commande n’est pas encore ouverte sur ce site. <a class="link" href="compte.html">Mon compte</a>.')
      : ""; /* sans serveur : rien à annoncer, le texte d'ouverture dit déjà comment transmettre la commande */
    var qs = param("secteur") || (param("produit") ? activeRestaurant : null);
    if (qs && MENU.secteurs.some(function (s) { return s.id === qs; })) state.secteur = qs;
    var qm = param("mode");
    if (qm === "livraison" || qm === "emporter") state.mode = qm;
    if (unavailableRestaurantRequested) {
      state.secteur = null; state.slot = null;
      $("#order-service").textContent = unavailableRestaurantMessage;
      $("#order-service").setAttribute("role", "status");
    }
    /* un secteur enregistré qui n'existe plus dans menu.json est oublié */
    if (state.secteur && !sector()) state.secteur = null;
    save();

    $("#tarifs-notice").hidden = !!MENU.tarifs_valides;
    renderOrderLabels();

    renderSectors();
    renderSectorInfo();
    renderMenu();
    updateCatalogueText();
    renderCart();
    $("#saved-address").hidden = !connected;
    $("label[for=saved-address]").hidden = !connected;
    $("#carte-liste").addEventListener("click", function (e) { var b = e.target.closest("[data-favorite]"); if (b) toggleFavorite(b); });
    window.addEventListener("ocadre:auth", function () {
      authGeneration++; favorites = []; addresses = []; refreshFavorites(); dropOrder(); clearOrderRequest();
      ["#prenom", "#nom", "#telephone", "#adresse", "#cp2", "#ville", "#note"].forEach(function (id) { $(id).value = ""; });
      $("#saved-address").replaceChildren();
      if (connected && !$("#etape-coordonnees").hidden) prefillAccount();
    });
    refreshFavorites();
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
        if (r.s.id !== activeRestaurant || catalogueLoading) { cpSet = true; changeRestaurant(r.s.id); return; }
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
    $("#retour-carte").addEventListener("click", function () { leaveCheckout(false); });

    var form = $("#form-commande");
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
      $$("[aria-invalid]", form).forEach(function (el) { el.removeAttribute("aria-invalid"); });
      if (bad.length) {
        bad.forEach(function (el) { el.setAttribute("aria-invalid", "true"); });
        msg.textContent = bad.length === 1 && bad[0].id === "telephone" && bad[0].value
          ? "Le numéro de téléphone semble incomplet" + NBSP + ": dix chiffres, par exemple 06 12 34 56 78."
          : "Il manque une information" + NBSP + ": les champs marqués * sont obligatoires.";
        var vis = bad.filter(function (el) { return el.offsetWidth; })[0];
        if (vis) vis.focus();
        return;
      }
      submitOrder(form);
    });

    $$("input", form).forEach(function (el) {
      el.addEventListener("input", function () { if (el.getAttribute("aria-invalid") && el.checkValidity()) el.removeAttribute("aria-invalid"); });
    });

    setStep(state.secteur ? 2 : 1);
    var product = param("produit");
    if (product && findItem(product)) { $("#recherche").value = findItem(product).item.nom; filterMenu($("#recherche").value); setTimeout(function () { scrollTo($("#carte")); }, 150); }
    document.body.classList.add("order-ready");
    document.documentElement.classList.remove("order-failed");

    /* rechargement ou retour arrière sur un ticket pas encore transmis : on le remet à l'écran
       (une visite normale de la page repart de zéro) */
    var navType = "";
    try { navType = (performance.getEntriesByType("navigation")[0] || {}).type || ""; } catch (e) { /* ignoré */ }
    var kept = keptOrder();
    if (!connected && kept && kept.order.secteur === activeRestaurant && (navType === "reload" || navType === "back_forward") && MENU.secteurs.some(function (x) { return x.id === kept.order.secteur; })) {
      state.secteur = kept.order.secteur;
      state.mode = kept.order.mode;
      showConfirmation(kept.order, kept.sent);
      return;
    }
    if (kept && navType === "navigate") dropOrder();
    /* #cat-… : les sections sont créées ici, après le chargement du JSON : le navigateur ne peut pas défiler seul */
    var hid = ""; try { hid = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : ""; } catch (_) { /* URL invalide */ }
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
  function restaurantName(id) { return id === "forbach" ? "Forbach" : id === "merlebach" ? "Freyming" : "Restaurant indisponible"; }
  function updateCatalogueText() {
    var pizzas = MENU.categories.find(function (c) { return c.id === "pizzas"; }), flamms = MENU.categories.find(function (c) { return c.id === "flamms"; });
    var pizzaCount = pizzas ? pizzas.items.length : 0, flammCount = flamms ? flamms.items.length : 0;
    var count = MENU.categories.reduce(function (n, c) { return n + c.items.length; }, 0);
    var local = activeRestaurant === "forbach", name = restaurantName(activeRestaurant);
    $$("[data-menu-headline]").forEach(function (el) { el.innerHTML = pizzaCount + ' pizzas, <em>' + flammCount + '&nbsp;flamms.</em>'; });
    $$("[data-menu-overview]").forEach(function (el) { el.textContent = MENU.categories.length + " familles · " + count + " choix · " + name; });
    $$("[data-menu-intro]").forEach(function (el) { el.textContent = local ? "La carte complète de Forbach, avec ses formats, compositions et suppléments au choix." : "La carte complète de " + name + ", avec ses formats, compositions et suppléments au choix."; });
    $$("[data-menu-count]").forEach(function (el) { var category = MENU.categories.find(function (c) { return c.id === el.getAttribute("data-menu-count"); }); el.textContent = category ? category.items.length + " " + category.nom.toLowerCase() : ""; });
    $$("[data-tarifs-notice], #tarifs-notice").forEach(function (el) { el.textContent = MENU.mention_prix || ""; });
    renderExternalOrder();
    $$("#carte-nav a").forEach(function (a) { if (!commande) a.hidden = !MENU.categories.some(function (c) { return a.hash === "#" + c.id; }); });
    $$(".chap .lead[data-source-copy]").forEach(function (el) { el.hidden = !local; });
    $$(".chap .more").forEach(function (a) { var u = new URL(a.href); u.searchParams.set("secteur", activeRestaurant); a.href = u.href; });
    var selector = $("#carte-restaurant"); if (selector) selector.value = activeRestaurant;
  }
  async function loadCatalogue(restaurantId) {
    if (ACTIVE_RESTAURANTS.indexOf(restaurantId) < 0) throw new Error("Restaurant indisponible");
    var generation = ++catalogueGeneration, filename = restaurantId === "forbach" ? "menu.json" : "menu-autres.json";
    if (!localCatalogues[filename]) {
      var response = await fetch("assets/data/" + filename);
      if (!response.ok) throw new Error("Carte indisponible");
      localCatalogues[filename] = await response.json();
    }
    if (generation !== catalogueGeneration) return false;
    var data = JSON.parse(JSON.stringify(localCatalogues[filename]));
    if (data.restaurant_ids && data.restaurant_ids.indexOf(restaurantId) < 0) throw new Error("Carte d’un autre restaurant");
    data.secteurs = data.secteurs.filter(function (s) { return ACTIVE_RESTAURANTS.indexOf(s.id) >= 0; });
    MENU = data;
    MENU.categories.forEach(function (cat) { cat.items.forEach(function (item) { prepareItem(item, cat, false); }); });
    connected = false;
    settings = { ordersEnabled: false, paymentsEnabled: false, tarifsValides: false };
    if (api && api.config.enabled) {
      try {
        var remote = await Promise.all([api.request("/menu?restaurantId=" + encodeURIComponent(restaurantId)), api.request("/restaurants"), api.request("/settings")]);
        if (generation !== catalogueGeneration) return false;
        if (remote[0].categories.some(function (category) { return category.products.some(function (product) { return (Array.isArray(product.restaurantIds) && product.restaurantIds.indexOf(restaurantId) < 0) || (restaurantId === "forbach" ? product.id.indexOf("forbach--") !== 0 : product.id.indexOf("forbach--") === 0); }); })) throw new Error("Produits d’un autre restaurant");
        applyCatalogue(remote[0], remote[1], restaurantId); settings = remote[2]; MENU.tarifs_valides = !!settings.tarifsValides; connected = true;
      } catch (_) { if (generation !== catalogueGeneration) return false; connected = false; }
    }
    activeRestaurant = restaurantId;
    return true;
  }
  async function changeRestaurant(restaurantId) {
    if (ACTIVE_RESTAURANTS.indexOf(restaurantId) < 0 || submitting) return;
    if (!catalogueLoading && commande) save();
    state.secteur = restaurantId;
    catalogueLoading = true;
    if (commande) {
      closeModal(); state.cart = []; state.slot = null; slotGeneration++; authGeneration++;
      dropOrder(); clearOrderRequest();
      $("#etape-coordonnees").hidden = true; document.body.classList.remove("is-checkout");
      $("#carte-liste").setAttribute("inert", "");
      renderSectors(); renderSectorInfo(); renderCart();
      $("#panier-commander").disabled = true;
    }
    try {
      if (!await loadCatalogue(restaurantId)) return;
      catalogueLoading = false;
      if (history.replaceState) {
        var currentURL = new URL(location.href);
        currentURL.searchParams.delete(commande ? "restaurant" : "secteur");
        currentURL.searchParams.set(commande ? "secteur" : "restaurant", restaurantId);
        currentURL.searchParams.delete("produit");
        history.replaceState(null, "", currentURL.href);
      }
      if (commande) {
        load(true); save(); renderSectors(); renderSectorInfo(); renderMenu(); renderCart(); updateCatalogueText();
        $("#carte-liste").removeAttribute("inert"); $("#recherche").value = "";
        $("#tarifs-notice").hidden = !!MENU.tarifs_valides;
        $("#order-service").textContent = "Carte de " + restaurantName(activeRestaurant) + ". Votre panier est conservé séparément pour chaque restaurant.";
        renderOrderLabels();
        refreshFavorites();
      } else initLecture(lecture);
    } catch (_) {
      catalogueLoading = false;
      if (commande) { $("#carte-liste").innerHTML = '<p role="alert">Cette carte est indisponible. Réessayez en choisissant votre restaurant.</p>'; $("#carte-liste").removeAttribute("inert"); }
    }
  }
  var requested = param("secteur") || param("restaurant");
  if (!requested && commande) { try { requested = JSON.parse(localStorage.getItem(STORE_KEY) || "null").secteur; } catch (_) { /* premier panier */ } }
  if (!param("secteur") && commande && param("produit")) {
    if (param("produit").indexOf("forbach--") === 0) requested = "forbach";
    else if (!requested || requested === "forbach") requested = "merlebach";
  }
  unavailableRestaurantRequested = !!requested && ACTIVE_RESTAURANTS.indexOf(requested) < 0;
  if (unavailableRestaurantRequested) {
    dropOrder(); clearOrderRequest();
    if (history.replaceState) { var fallbackURL = new URL(location.href); fallbackURL.searchParams.delete("secteur"); fallbackURL.searchParams.delete("restaurant"); fallbackURL.searchParams.delete("produit"); history.replaceState(null, "", fallbackURL.href); }
  }
  if (ACTIVE_RESTAURANTS.indexOf(requested) < 0) requested = "forbach";
  loadCatalogue(requested).then(function () {
    if (commande) init(); else {
      initLecture(lecture);
      if (unavailableRestaurantRequested) { var intro = $("[data-menu-intro]"); if (intro) { intro.textContent = unavailableRestaurantMessage; intro.setAttribute("role", "status"); } }
      var selector = $("#carte-restaurant");
      if (selector) selector.addEventListener("change", function () { changeRestaurant(this.value); });
    }
  }).catch(function () {
      /* la carte n'a pas pu être chargée : les commandes mortes sont masquées (CSS .order-failed),
         il reste le message et les deux numéros */
      if (commande) document.documentElement.classList.add("order-failed");
    });
})();
