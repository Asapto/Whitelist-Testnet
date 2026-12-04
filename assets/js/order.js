/* O’Cadre : le moteur de commande (v7), sans dépendance.
   1. LE MOTEUR : charge assets/data/menu.json (seule source des produits et des prix), tient le ticket,
      calcule chaque prix en centimes entiers et expose window.OCadre.commande (contrat : SPEC § 4).
      Sur une page sans #commande-app (carte.html), il n’écrit rien dans le DOM.
   2. LA PAGE COMMANDER (#commande-app) : où ? · le ticket · les coordonnées · l’appel.
   Rien n’est envoyé par le site : le client appelle le restaurant, ticket sous les yeux
   (menu.json → commande.endpoint est vide, sms_commande est faux).
   Stockage : localStorage["ocadre-commande-v7"] = { v, secteur, mode, lignes: [{ cle, selection, qte }] }.
   Aucun prix n’est stocké : chaque ligne est re-tarifée à la lecture.
   Heure : toujours celle de Paris. Jours fériés : seul le soir est connu comme ouvert. */
(function () {
  "use strict";

  var OC = (window.OCadre = window.OCadre || {});
  var CLE = "ocadre-commande-v7", CLE_V6 = "ocadre-order";
  var CLE_TICKET = "ocadre-derniere-commande-v7", CLE_TICKET_V6 = "ocadre-last-order";
  var DEFAUT = "forbach"; /* carte affichée avant tout choix (dite comme telle à l’écran) */
  var QTE_MAX = 20; /* au-delà, c’est une commande de groupe : mieux vaut appeler */
  var NOTE_MAX = 140;
  var NNBSP = " ", NBSP = " ";

  var MENU = null;
  var P = {}, ING = {}, SECT = {}; /* index : produits, ingrédients, secteurs */
  var etat = { secteur: null, mode: "livraison", lignes: [] }; /* lignes : { cle, selection, qte } */
  var retireesLecture = [];

  /* ======================================================================
     1. LE MOTEUR
     ====================================================================== */
  function a(o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); }
  function copie(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function geler(o) {
    if (o && typeof o === "object" && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.keys(o).forEach(function (k) { geler(o[k]); });
    }
    return o;
  }
  function cts(x) { return Math.round(x * 100); }
  function euros(n) { return (Math.round(n * 100) / 100).toFixed(2).replace(".", ",") + NNBSP + "€"; }
  function sans(s) { /* comparaison sans casse ni accents */
    s = String(s == null ? "" : s).toLowerCase().replace(/œ/g, "oe");
    return s.normalize ? s.normalize("NFD").replace(/[̀-ͯ]/g, "") : s;
  }
  function sec(s) { return a(SECT, s) ? s : secteurAffiche(); }
  function secteurAffiche() { return etat.secteur || DEFAUT; }
  function nomSecteur(s) { return a(SECT, s) ? SECT[s].nom : ""; }
  /* le prix d’une option pour un format : celui du format, sinon le prix « unique », sinon non proposé */
  function prixOption(obj, format) {
    if (!obj) return undefined;
    if (a(obj, format)) return obj[format];
    if (a(obj, "unique")) return obj.unique;
    return undefined;
  }
  function resolu(p, s, champ) {
    var ps = p.par_secteur && p.par_secteur[s];
    return ps && a(ps, champ) ? ps[champ] : p[champ];
  }
  function libFormat(id) {
    if (id === "unique") return "";
    var t = MENU.tailles.filter(function (x) { return x.id === id; })[0];
    return t ? t.nom : id;
  }
  /* le nom tel qu’on le dit au téléphone : « Flamm Gratinée », « Salade Océane », « Sodas 33 cl » */
  function nomDit(p, s) {
    var n = resolu(p, sec(s), "nom");
    if (p.cat === "flamms" && sans(n).indexOf("flamm") !== 0) n = "Flamm " + n;
    if (p.cat === "salades" && sans(n).indexOf("salade") < 0) n = "Salade " + n;
    if (p.contenance) n += " " + p.contenance;
    return n;
  }
  function designation(p, s) { return (p.cat === "pizzas" && p.numero != null ? "n° " + p.numero + " " : "") + nomDit(p, s); }
  function aTailles(p) { return p.cat === "pizzas" || p.cat === "flamms"; }

  function disponible(id, s) { return a(P, id) && !!P[id].prix[sec(s)]; }
  function formats(id, s) {
    var px = a(P, id) ? P[id].prix[sec(s)] : null;
    return px ? Object.keys(px).map(function (k) { return { id: k, libelle: libFormat(k), prix: px[k] }; }) : [];
  }
  function optionsPate(id, format, s) {
    s = sec(s);
    var p = P[id], px = p && p.prix[s], o = MENU.options, out;
    if (!px || !aTailles(p) || !a(px, format) || (resolu(p, s, "format_impose") || []).length) return [];
    out = [{ id: "classique", libelle: "Classique", prix: 0 }];
    /* un montant imprimé une seule fois, sans taille : proposé au-delà du 29 cm, mais dit « à confirmer » */
    function option(id, def) {
      var v = prixOption(def.prix[s], format), x;
      if (v == null) return;
      x = { id: id, libelle: def.libelle, prix: v };
      if (!a(def.prix[s], format) && format !== MENU.tailles[0].id) x.a_confirmer = o.note_taille;
      out.push(x);
    }
    if (p.calzone && p.calzone[s] === true) option("calzone", o.calzone);
    if (p.cat === "pizzas") { option("epaisse", o.pate_epaisse); option("double", o.double_pate); }
    return out;
  }
  function ingredientDuSecteur(i, s) { return !i.secteurs || i.secteurs.indexOf(s) >= 0; }
  function supplementsPossibles(id, format, s) {
    s = sec(s);
    var p = P[id], cats = {};
    if (!p || !p.prix[s] || !aTailles(p) || !a(p.prix[s], format)) return [];
    ((MENU.options.supplements.categories || {})[s] || []).forEach(function (c) { cats[c.id] = c; });
    return MENU.ingredients.filter(function (i) {
      var c = i.supplement && i.supplement[s];
      return c && a(cats, c) && a(cats[c].prix, format) && ingredientDuSecteur(i, s);
    }).map(function (i) {
      var c = cats[i.supplement[s]];
      return { ingredient: i.id, nom: i.nom, groupe: i.groupe, categorie: c.id, categorie_imprimee: c.libelle_imprime, prix: c.prix[format] };
    });
  }
  function ingredientsSpeciale(s) {
    s = sec(s);
    return MENU.ingredients.filter(function (i) { return i.speciale === true && ingredientDuSecteur(i, s); })
      .map(function (i) { return { id: i.id, nom: i.nom, groupe: i.groupe }; });
  }
  function marque(m, s) { return m === true || !!(m && m[s] === true); }
  function pates(s) {
    s = sec(s);
    var D = MENU.pates, g = D.fromages.gratine;
    return {
      titre: D.titre, mention: D.mention, mention_sauces: D.mention_sauces, structure_imprimee: D.structure_imprimee,
      bases: D.bases.map(function (b) {
        return { id: b.id, nom: b.nom, prix: b.prix, choix_libelle: b.choix_libelle, choix: copie(b.choix[s] || []) };
      }),
      sauces: D.sauces.filter(function (x) { return x.disponible && x.disponible[s] === true; }).map(function (x) {
        var o = { id: x.id, nom: resolu(x, s, "nom_imprime") || x.nom, supplement: x.supplement, halal: marque(x.halal, s), piment: marque(x.piment, s) };
        var d = resolu(x, s, "detail");
        if (d) o.detail = d;
        return o;
      }),
      fromages: {
        choix: D.fromages.choix.slice(), minimum: D.fromages.minimum, maximum: D.fromages.maximum,
        deuxieme_supplement: D.fromages.deuxieme_supplement,
        gratine: g && g.supplement[s] != null ? { libelle: g.libelle, supplement: g.supplement[s] } : null
      }
    };
  }
  function vue(id, s) {
    s = sec(s);
    var p = P[id];
    if (!p) return null;
    var v = {
      id: p.id, cat: p.cat, nom: resolu(p, s, "nom"), composition: resolu(p, s, "composition") || null,
      garnitures: (resolu(p, s, "garnitures") || []).slice(), base: (resolu(p, s, "base") || []).slice(),
      formats: formats(id, s), disponible: !!p.prix[s],
      halal: marque(p.halal, s), piment: marque(p.piment, s), sans_viande_ni_poisson: p.sans_viande_ni_poisson === true,
      calzone: false, format_impose: (resolu(p, s, "format_impose") || []).slice(),
      collection: p.collection, tags: (p.tags || []).slice(), voisines: (p.voisines || []).slice()
    };
    if (p.numero != null) v.numero = p.numero;
    ["mention", "unite", "contenance", "degre_alcool", "nom_imprime"].forEach(function (k) {
      var x = resolu(p, s, k);
      if (x) v[k] = x;
    });
    v.calzone = v.formats.some(function (f) {
      return optionsPate(id, f.id, s).some(function (o) { return o.id === "calzone"; });
    });
    if (p.choix && p.choix[s]) v.choix = copie(p.choix[s]);
    if (p.choix_note && p.choix_note[s]) v.choix_note = p.choix_note[s];
    if (p.variation_de) v.variation_de = copie(p.variation_de);
    if (p.au_choix) v.au_choix = true;
    var ph = MENU.photos;
    if (ph && ph.depliants_actives === true) {
      (ph.liste || []).forEach(function (x) {
        if (x.produit === id) v.photo = { src: x.src, largeur: x.largeur, hauteur: x.hauteur, legende: ph.legende };
      });
    }
    return v;
  }
  function parNumero(n, s) {
    s = sec(s);
    n = parseInt(n, 10);
    var r = MENU.produits.filter(function (p) { return p.cat === "pizzas" && p.numero === n && p.prix[s]; })[0];
    return r || null;
  }
  function prixMin(ids, s) {
    s = sec(s);
    var m = null;
    (ids || []).forEach(function (id) {
      formats(id, s).forEach(function (f) { if (m === null || f.prix < m) m = f.prix; });
    });
    return m;
  }

  /* ---------- le devis d’une sélection ---------- */
  function evaluer(sel, s) {
    s = sec(s);
    var E = { ok: false, erreurs: [], unitaire: 0, detail: [], type: "", id: "", nom: "", designation: "", format: "", format_libelle: "", details: [], note: "", selection: null, c: 0 };
    function ko(code, message, champ) {
      var e = { code: code, message: message };
      if (champ) e.champ = champ;
      E.erreurs.push(e);
    }
    function plus(libelle, montant) { E.c += cts(montant); E.detail.push({ libelle: libelle, montant: montant }); }
    function sup(x) { return x ? " (+ " + euros(x) + ")" : ""; }
    if (!sel || typeof sel !== "object") { ko("produit_inconnu", "Cette sélection est illisible."); return E; }
    E.note = sel.note == null ? "" : String(sel.note).replace(/\s+/g, " ").trim();
    if (E.note.length > NOTE_MAX) ko("note_longue", "La précision est limitée à " + NOTE_MAX + " caractères.", "note");
    var N = {}; /* la sélection normalisée, celle qui est gardée */

    if (sel.type === "pates") {
      var D = pates(s), b = D.bases.filter(function (x) { return x.id === sel.base; })[0];
      E.type = "pates";
      if (!b) { ko("produit_inconnu", "Choisissez pâtes ou raviolis.", "base"); return E; }
      E.id = b.id;
      E.nom = E.designation = b.id === "pates" ? D.titre : b.nom;
      plus(E.nom, b.prix);
      N = { type: "pates", base: b.id };
      var ch = b.choix.filter(function (x) { return x.nom === sel.choix; })[0];
      if (sel.choix == null || sel.choix === "") ko("choix_requis", "Choisissez " + (b.id === "raviolis" ? "la farce." : "la forme."), "choix");
      else if (!ch) ko("choix_invalide", "« " + sel.choix + " » n’est pas sur la carte de " + nomSecteur(s) + ".", "choix");
      else {
        N.choix = ch.nom;
        plus(b.choix_libelle + " " + ch.nom, ch.supplement || 0);
        E.details.push((b.id === "raviolis" ? "farce " : "") + ch.nom + sup(ch.supplement));
      }
      var sa = MENU.pates.sauces.filter(function (x) { return x.id === sel.sauce; })[0];
      var sv = D.sauces.filter(function (x) { return x.id === sel.sauce; })[0];
      if (sel.sauce == null || sel.sauce === "") ko("sauce_requise", "Choisissez une sauce.", "sauce");
      else if (!sv) ko("sauce_indisponible", (sa ? "La sauce " + sa.nom : "Cette sauce") + " n’est pas sur la carte de " + nomSecteur(s) + ".", "sauce");
      else {
        N.sauce = sv.id;
        plus("Sauce " + sv.nom, sv.supplement || 0);
        E.details.push("sauce " + sv.nom + sup(sv.supplement));
      }
      var fr = Array.isArray(sel.fromages) ? sel.fromages : [], F = D.fromages, noms = [], bon = true;
      fr.forEach(function (x) {
        var m = F.choix.filter(function (c) { return sans(c) === sans(x); })[0];
        if (!m) { bon = false; ko("fromage_invalide", "« " + x + " » n’est pas un fromage de la carte.", "fromages"); }
        else if (noms.indexOf(m) < 0) noms.push(m);
      });
      if (bon && (noms.length !== fr.length || noms.length < F.minimum || noms.length > F.maximum)) {
        ko("fromages_nombre", "Choisissez un fromage, ou deux fromages différents.", "fromages");
      } else if (bon) {
        N.fromages = noms;
        var s2 = noms.length > (MENU.pates.fromages.inclus || 1) ? F.deuxieme_supplement : 0;
        plus("Fromage : " + noms.join(" + "), s2);
        E.details.push(noms.join(" + ").toLowerCase() + sup(s2));
      }
      if (sel.gratine === true) {
        if (!F.gratine) ko("gratine_indisponible", "Le gratiné n’est pas sur la carte de " + nomSecteur(s) + ".", "gratine");
        else { N.gratine = true; plus(F.gratine.libelle, F.gratine.supplement); E.details.push("gratiné" + sup(F.gratine.supplement)); }
      }
    } else {
      var p = a(P, sel.id) ? P[sel.id] : null;
      if (!p) { ko("produit_inconnu", "Ce produit n’est pas sur la carte.", "id"); return E; }
      var spe = p.id === MENU.speciale.produit;
      E.type = spe ? "speciale" : "produit";
      E.id = p.id;
      if (p.numero != null) E.numero = p.numero;
      E.nom = nomDit(p, s);
      E.designation = designation(p, s);
      var px = p.prix[s];
      if (!px) { ko("indisponible_secteur", E.designation + " n’est pas sur la carte de " + nomSecteur(s) + ".", "id"); return E; }
      var cles = Object.keys(px), f = sel.format == null || sel.format === "" ? (cles.length === 1 ? cles[0] : "") : String(sel.format);
      if (!f) { ko("format_requis", "Choisissez une taille.", "format"); return E; }
      if (!a(px, f)) { ko("format_invalide", "Ce format n’est pas sur la carte de " + nomSecteur(s) + " pour ce produit.", "format"); return E; }
      E.format = f;
      E.format_libelle = libFormat(f);
      plus(E.designation + (E.format_libelle ? " · " + E.format_libelle : ""), px[f]);
      N = { type: E.type, id: p.id, format: f };
      if (spe) {
        var li = ingredientsSpeciale(s), ig = Array.isArray(sel.ingredients) ? sel.ingredients : [], vus = [], nb = MENU.speciale.nombre;
        ig.forEach(function (x) {
          if (!li.some(function (i) { return i.id === x; })) ko("ingredient_invalide", "« " + x + " » n’est pas proposé pour la n° " + p.numero + ".", "ingredients");
          else if (vus.indexOf(x) < 0) vus.push(x);
        });
        if (vus.length !== nb || ig.length !== nb) ko("ingredients_nombre", "Choisissez " + nb + " ingrédients différents.", "ingredients");
        else { N.ingredients = vus; E.details.push(vus.map(function (x) { return ING[x].nom; }).join(", ")); }
      }
      var pate = sel.pate == null || sel.pate === "" ? "classique" : String(sel.pate);
      if (pate !== "classique") {
        var op = optionsPate(p.id, f, s).filter(function (o) { return o.id === pate; })[0];
        if (!op) {
          ko("pate_invalide", pate === "calzone" && p.calzone && p.calzone[s] === true
            ? "Le calzone n’est pas tarifé en " + E.format_libelle.replace(/ cm$/, "") + " sur cette carte."
            : "Cette pâte n’est pas proposée pour " + E.designation + " sur la carte de " + nomSecteur(s) + ".", "pate");
        } else {
          N.pate = pate;
          plus(op.libelle, op.prix);
          E.details.push((pate === "calzone" ? "en calzone" : op.libelle.charAt(0).toLowerCase() + op.libelle.slice(1)) + (op.a_confirmer && op.prix ? " (+ " + euros(op.prix) + ", à confirmer)" : sup(op.prix)));
        }
      }
      var su = Array.isArray(sel.supplements) ? sel.supplements : [];
      if (su.length) {
        var poss = supplementsPossibles(p.id, f, s), max = MENU.options.supplements.maximum_par_ligne, gardes = [];
        if (su.length > max) ko("supplements_trop", max + " ingrédients en plus au maximum par ligne.", "supplements");
        su.forEach(function (x) {
          var o = poss.filter(function (q) { return q.ingredient === (x && x.ingredient); })[0];
          if (!o) ko("supplement_invalide", "« " + (x && a(ING, x.ingredient) ? ING[x.ingredient].nom : (x && x.ingredient)) + " » en supplément n’a pas de prix imprimé sur la carte de " + nomSecteur(s) + (aTailles(p) ? "." : " pour ce produit."), "supplements");
          else { gardes.push({ ingredient: o.ingredient }); plus("+ " + o.nom, o.prix); E.details.push("+ " + o.nom + sup(o.prix)); }
        });
        if (gardes.length) N.supplements = gardes;
      }
      var cx = p.choix && p.choix[s], cv = sel.choix, vide = cv == null || cv === "" || (Array.isArray(cv) && !cv.length);
      if (cx && cx.type === "un") {
        if (vide) ko("choix_requis", cx.libelle + " : précisez (" + cx.valeurs.join(", ") + ").", "choix");
        else if (Array.isArray(cv) || cx.valeurs.indexOf(cv) < 0) ko("choix_invalide", "« " + cv + " » n’est pas dans la liste imprimée.", "choix");
        else { N.choix = cv; E.details.push(cv); }
      } else if (cx && !vide) {
        var lst = Array.isArray(cv) ? cv : [cv];
        if (lst.some(function (x, i) { return cx.valeurs.indexOf(x) < 0 || lst.indexOf(x) !== i; })) ko("choix_invalide", cx.libelle + " : choisissez dans la liste imprimée.", "choix");
        else { N.choix = lst.slice(); E.details.push(lst.join(", ")); }
      } else if (!cx && !vide) {
        ko("choix_invalide", "Aucun choix n’est imprimé pour " + E.designation + " sur la carte de " + nomSecteur(s) + ".", "choix");
      }
    }
    if (E.note) N.note = E.note;
    E.selection = N;
    E.unitaire = E.c / 100;
    E.ok = !E.erreurs.length;
    return E;
  }
  /* la clé d’une ligne : une empreinte courte de la sélection, indépendante de l’ordre des ingrédients */
  function cleDe(N) {
    var k = copie(N), h = 2166136261, i, t;
    ["ingredients", "fromages"].forEach(function (c) { if (Array.isArray(k[c])) k[c].sort(); });
    if (Array.isArray(k.choix)) k.choix.sort();
    if (k.supplements) k.supplements = k.supplements.map(function (x) { return x.ingredient; }).sort();
    t = JSON.stringify(Object.keys(k).sort().map(function (c) { return [c, k[c]]; }));
    for (i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "l" + (h >>> 0).toString(36);
  }
  function ligneDe(E, cle, qte) {
    var l = { cle: cle, type: E.type, id: E.id, nom: E.nom, designation: E.designation, format: E.format, format_libelle: E.format_libelle,
      details: E.details.slice(), note: E.note, unitaire: E.unitaire, qte: qte, total: (E.c * qte) / 100, selection: copie(E.selection) };
    if (E.numero != null) l.numero = E.numero;
    return l;
  }
  function ligneMorte(x, E) { /* une ligne retirée : ce qu’on en sait encore, et pourquoi */
    var l = ligneDe(E, x.cle, x.qte);
    l.selection = copie(x.selection);
    l.raison = E.erreurs.length ? E.erreurs[0].message : "";
    return l;
  }
  function texteLigne(l) {
    var d = l.designation || ((l.numero != null ? "n° " + l.numero + " " : "") + l.nom);
    return l.qte + " x " + d + (l.format_libelle ? " · " + l.format_libelle : "") +
      (l.details || []).map(function (x) { return " · " + x; }).join("") + " : " + euros(l.total) + (l.note ? " – " + l.note : "");
  }
  function lignes(s) {
    var out = [];
    etat.lignes.forEach(function (x) {
      var E = evaluer(x.selection, s);
      if (E.ok) out.push(ligneDe(E, x.cle, x.qte));
    });
    return out;
  }
  function panier() {
    var L = lignes(secteurAffiche()), n = 0, c = 0;
    L.forEach(function (l) { n += l.qte; c += cts(l.total); });
    return { secteur: etat.secteur, mode: etat.mode, lignes: L, nombre: n, sous_total: c / 100 };
  }
  function prix(sel, s) {
    var E = evaluer(sel, s);
    return { ok: E.ok, unitaire: E.ok ? E.unitaire : 0, detail: E.ok ? E.detail : [], erreurs: E.erreurs };
  }

  /* ---------- stockage, événements ---------- */
  function ecrire() {
    try { localStorage.setItem(CLE, JSON.stringify({ v: 7, secteur: etat.secteur, mode: etat.mode, lignes: etat.lignes })); } catch (e) { /* stockage indisponible : en mémoire */ }
  }
  /* relit le ticket gardé ; rend les lignes devenues invalides (retirées) */
  function relire() {
    var mortes = [], g = null;
    etat = { secteur: null, mode: "livraison", lignes: [] };
    try { localStorage.removeItem(CLE_V6); sessionStorage.removeItem(CLE_TICKET_V6); } catch (e) { /* ignoré */ }
    try { g = JSON.parse(localStorage.getItem(CLE) || "null"); } catch (e) { g = null; }
    if (!g || g.v !== 7) return mortes;
    if (a(SECT, g.secteur)) etat.secteur = g.secteur;
    if (g.mode === "livraison" || g.mode === "emporter") etat.mode = g.mode;
    (Array.isArray(g.lignes) ? g.lignes : []).forEach(function (x) {
      var q = parseInt(x && x.qte, 10), E = evaluer(x && x.selection, secteurAffiche());
      if (!(q >= 1)) return;
      q = Math.min(QTE_MAX, q);
      if (!E.ok) { mortes.push(ligneMorte({ cle: (x && x.cle) || "", selection: x && x.selection, qte: q }, E)); return; }
      var c = cleDe(E.selection), deja = etat.lignes.filter(function (y) { return y.cle === c; })[0];
      if (deja) deja.qte = Math.min(QTE_MAX, deja.qte + q);
      else etat.lignes.push({ cle: c, selection: E.selection, qte: q });
    });
    if (mortes.length) ecrire();
    return mortes;
  }
  function emettre(nom, detail) {
    document.dispatchEvent(new CustomEvent(nom, { detail: detail }));
  }
  function change(cause, plusDe) {
    var d = { panier: panier(), cause: cause }, k;
    for (k in plusDe || {}) d[k] = plusDe[k];
    ecrire();
    emettre("ocadre:panier", d);
    return d.panier;
  }
  function refus(code, message, champ) {
    var e = { code: code, message: message };
    if (champ) e.champ = champ;
    return { ok: false, erreurs: [e] };
  }
  function trouver(cle) {
    for (var i = 0; i < etat.lignes.length; i++) if (etat.lignes[i].cle === cle) return i;
    return -1;
  }
  function ligneCourante(cle) { return lignes(secteurAffiche()).filter(function (l) { return l.cle === cle; })[0] || null; }

  function ajouter(sel, qte) {
    if (!etat.secteur) return refus("secteur_requis", "Pour quel restaurant ? Choisissez-le d’abord.", "secteur");
    qte = qte == null ? 1 : qte;
    if (typeof qte !== "number" || qte % 1 !== 0 || qte < 1 || qte > QTE_MAX) return refus("quantite", "La quantité va de 1 à " + QTE_MAX + ".", "qte");
    var E = evaluer(sel, etat.secteur);
    if (!E.ok) return { ok: false, erreurs: E.erreurs };
    var c = cleDe(E.selection), i = trouver(c);
    if (i >= 0) etat.lignes[i].qte = Math.min(QTE_MAX, etat.lignes[i].qte + qte);
    else etat.lignes.push({ cle: c, selection: E.selection, qte: qte });
    var l = ligneDe(E, c, etat.lignes[i >= 0 ? i : etat.lignes.length - 1].qte);
    return { ok: true, ligne: l, panier: change("ajout", { ligne: l }) };
  }
  function remplacer(cle, sel) {
    var i = trouver(cle);
    if (i < 0) return refus("produit_inconnu", "Cette ligne n’est plus sur le ticket.", "cle");
    var E = evaluer(sel, secteurAffiche());
    if (!E.ok) return { ok: false, erreurs: E.erreurs };
    var c = cleDe(E.selection), j = trouver(c), q = etat.lignes[i].qte;
    if (j >= 0 && j !== i) { /* la nouvelle sélection existe déjà : les deux lignes n’en font qu’une */
      q = etat.lignes[j].qte = Math.min(QTE_MAX, etat.lignes[j].qte + q);
      etat.lignes.splice(i, 1);
    } else etat.lignes[i] = { cle: c, selection: E.selection, qte: q };
    var l = ligneDe(E, c, q);
    return { ok: true, ligne: l, panier: change("remplacement", { ligne: l }) };
  }
  function retirer(cle) {
    var i = trouver(cle), l;
    if (i < 0) return panier();
    l = ligneCourante(cle);
    etat.lignes.splice(i, 1);
    return change("retrait", l ? { ligne: l } : null);
  }
  function quantite(cle, q) {
    var i = trouver(cle);
    q = parseInt(q, 10);
    if (i < 0 || isNaN(q)) return panier();
    if (q <= 0) return retirer(cle);
    etat.lignes[i].qte = Math.min(QTE_MAX, q);
    return change("quantite", { ligne: ligneCourante(cle) });
  }
  function vider() { etat.lignes = []; return change("vide"); }

  /* d’une carte à l’autre, deux écarts d’écriture ne valent pas un retrait : une forme imprimée autrement
     (« Penne » / « Penne Rigate ») et un choix sans liste imprimée dans le nouveau secteur (il passe en précision) */
  function adapter(sel, s) {
    if (evaluer(sel, s).ok) return sel;
    var n = copie(sel), p = P[sel.id], b, c, t;
    if (sel.type === "pates") {
      b = MENU.pates.bases.filter(function (x) { return x.id === sel.base; })[0];
      c = b && (b.choix[s] || []).filter(function (x) { var u = sans(x.nom), v = sans(sel.choix); return v && (u.indexOf(v) === 0 || v.indexOf(u) === 0); })[0];
      if (c) n.choix = c.nom;
    } else if (p && p.prix[s] && !(p.choix && p.choix[s]) && n.choix != null) {
      t = (n.note ? n.note + " · " : "") + [].concat(n.choix).join(", ");
      delete n.choix;
      if (t.length <= NOTE_MAX) n.note = t;
    }
    return n;
  }
  function apercuSecteur(id) {
    var r = { retirees: [], modifiees: [] };
    if (!a(SECT, id)) return r;
    var cur = secteurAffiche();
    etat.lignes.forEach(function (x) {
      var A = evaluer(x.selection, cur), B = evaluer(adapter(x.selection, id), id), av = ligneDe(A, x.cle, x.qte), ap;
      if (!B.ok) { av.raison = B.erreurs[0].message; r.retirees.push(av); return; }
      ap = ligneDe(B, x.cle, x.qte);
      if (texteLigne(av) !== texteLigne(ap)) r.modifiees.push({ avant: av, apres: ap });
    });
    return r;
  }
  function definirSecteur(id) {
    if (!a(SECT, id)) return { ok: false, retirees: [], modifiees: [], erreurs: [{ code: "secteur_inconnu", message: "Ce secteur n’existe pas." }] };
    var r = apercuSecteur(id), avant = etat.secteur, garde = [];
    etat.lignes.forEach(function (x) {
      var E = evaluer(adapter(x.selection, id), id), c, d;
      if (!E.ok) return;
      c = cleDe(E.selection);
      d = garde.filter(function (y) { return y.cle === c; })[0];
      if (d) d.qte = Math.min(QTE_MAX, d.qte + x.qte); else garde.push({ cle: c, selection: E.selection, qte: x.qte });
    });
    etat.secteur = id;
    etat.lignes = garde;
    ecrire();
    emettre("ocadre:secteur", { secteur: id, precedent: avant });
    change("secteur", { retirees: r.retirees });
    return { ok: true, retirees: r.retirees, modifiees: r.modifiees };
  }
  var CLE_AVEC = "ocadre-avec-vues";
  function suggestionsVues() { try { return JSON.parse(sessionStorage.getItem(CLE_AVEC) || "[]") || []; } catch (e) { return []; } }
  function noterSuggestion(id) {
    var v = suggestionsVues();
    if (v.indexOf(id) < 0) { v.push(id); try { sessionStorage.setItem(CLE_AVEC, JSON.stringify(v)); } catch (e) { /* ignoré */ } }
  }
  function definirMode(m) { /* hors contrat : la page Commander seule s’en sert */
    if ((m === "livraison" || m === "emporter") && m !== etat.mode) { etat.mode = m; change("mode"); }
    return etat.mode;
  }

  var API = (OC.commande = OC.commande || {});
  API.version = 7;
  function exposer() {
    var f = {
      secteurs: function () { return copie(MENU.secteurs); },
      secteur: function () { return etat.secteur; },
      secteurAffiche: secteurAffiche, apercuSecteur: apercuSecteur, definirSecteur: definirSecteur, definirMode: definirMode,
      menu: function () { return MENU; },
      produit: function (id) { return a(P, id) ? P[id] : null; },
      parNumero: parNumero, disponible: disponible, vue: vue, formats: formats, optionsPate: optionsPate,
      supplementsPossibles: supplementsPossibles, ingredientsSpeciale: ingredientsSpeciale, pates: pates, prixMin: prixMin,
      prix: prix, ajouter: ajouter, remplacer: remplacer, quantite: quantite, retirer: retirer, vider: vider, panier: panier,
      texteLigne: texteLigne, euros: euros, suggestionsVues: suggestionsVues, noterSuggestion: noterSuggestion
    }, k;
    for (k in f) API[k] = f[k];
  }
  function demarrer(data) {
    MENU = geler(data);
    MENU.produits.forEach(function (p) { P[p.id] = p; });
    MENU.ingredients.forEach(function (i) { ING[i.id] = i; });
    MENU.secteurs.forEach(function (s) { SECT[s.id] = s; });
    retireesLecture = relire();
    /* ?mode= et ?secteur= (liens « Commander à Forbach », « à emporter ») : appliqués d’emblée si le ticket est vide ;
       avec un ticket rempli, seule la page Commander propose le changement, après en avoir montré l’effet */
    var q = /[?&]mode=([^&#]*)/.exec(location.search), qs = /[?&]secteur=([^&#]*)/.exec(location.search);
    if (q && (q[1] === "livraison" || q[1] === "emporter")) etat.mode = q[1];
    if (qs && a(SECT, qs[1]) && !etat.lignes.length) etat.secteur = qs[1];
    if (q || qs) ecrire();
    exposer();
    window.addEventListener("storage", function (e) {
      if (e.key !== CLE && e.key !== null) return;
      relire();
      emettre("ocadre:panier", { panier: panier(), cause: "autre-onglet" });
    });
    return API;
  }

  var APP = document.getElementById("commande-app");
  API.pret = (window.fetch ? fetch("assets/data/menu.json").then(function (r) {
    if (!r.ok) throw new Error("menu.json : " + r.status);
    return r.json();
  }) : Promise.reject(new Error("fetch indisponible"))).then(demarrer);
  API.pret.then(function () {
    if (APP) { try { page(); } catch (e) { echec(); throw e; } }
    emettre("ocadre:pret", { api: API });
    emettre("ocadre:panier", { panier: panier(), cause: "relecture", retirees: retireesLecture });
  }, echec);
  function echec() {
    /* la carte n’a pas pu être chargée : sur la page Commander il reste le message et les numéros (.order-failed) */
    document.documentElement.classList.add("carte-failed");
    if (APP) document.documentElement.classList.add("order-failed");
  }

  /* ======================================================================
     2. LA PAGE COMMANDER
     ====================================================================== */
  function page() {
    var REDUCE = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var $ = function (sel, root) { return (root || document).querySelector(sel); };
    var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
    /* le repère : trois carrés concentriques (ticket vide et tête du ticket final) */
    function mark() {
      return '<svg class="mark" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="3" stroke="currentColor" stroke-width="1.5" opacity=".45"/>' +
        '<rect class="mark__ring" x="10" y="10" width="28" height="28" rx="2" stroke="currentColor" stroke-width="2"/><rect x="19" y="19" width="10" height="10" fill="currentColor"/></svg>';
    }
    var confirme = false, cpSet = false, attente = null, refusees = [];

    /* ---------- l’heure de Paris, les jours fériés (même bloc que dans main.js) ---------- */
    function parisNow() {
      var d = new Date();
      try {
        var p = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Paris" }));
        if (!isNaN(p.getTime())) return p;
      } catch (e) { /* fuseau indisponible : heure de l’appareil */ }
      return d;
    }
    /* jours fériés en Moselle : 9 dates fixes (dont le 26 décembre), Vendredi saint, lundi de Pâques,
       Ascension, lundi de Pentecôte. Seul fait connu : « ouvert les jours fériés le soir ». */
    function isHoliday(d) {
      var y = d.getFullYear(), k = (d.getMonth() + 1) * 100 + d.getDate();
      if ([101, 501, 508, 714, 815, 1101, 1111, 1225, 1226].indexOf(k) >= 0) return true;
      var g = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * g + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
      var i = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((g + 11 * h + 22 * i) / 451);
      var easter = new Date(y, Math.floor((h + i - 7 * m + 114) / 31) - 1, ((h + i - 7 * m + 114) % 31) + 1);
      return [-2, 1, 39, 50].some(function (n) {
        var e = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + n);
        return e.getMonth() === d.getMonth() && e.getDate() === d.getDate();
      });
    }

    /* ---------- utilitaires d’affichage ---------- */
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    /* micro-typographie à l’affichage : les données restent simples, l’écran est composé */
    function typo(s) {
      return String(s == null ? "" : s)
        .replace(/'/g, "’")
        .replace(/Freyming-Merlebach/g, "Freyming‑Merlebach")
        .replace(/Saint-Avold/g, "Saint‑Avold")
        .replace(/n° (\d)/g, "n°" + NBSP + "$1")
        .replace(/(\d) (cl|cm|L)\b/g, "$1" + NBSP + "$2")
        .replace(/(\d) ?€/g, "$1" + NNBSP + "€")
        .replace(/ ([?!;%])/g, NNBSP + "$1")
        .replace(/ :/g, NBSP + ":");
    }
    function T(s) { return esc(typo(s)); }
    function brut(s) { return String(s).replace(/[  ]/g, " ").replace(/‑/g, "-"); } /* texte copié : espaces simples */
    function phrase(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); } /* « LIVRAISON SUR SECTEUR » → « Livraison sur secteur » */
    function tel(s) { return esc(String(s).replace(/ /g, NBSP)); }
    function hfmt(t) { var p = t.split(":"); return parseInt(p[0], 10) + NNBSP + "h" + (p[1] === "00" ? "" : NNBSP + p[1]); }
    function norm(s) { return sans(String(s || "").replace(/[’‑]/g, function (c) { return c === "’" ? "'" : "-"; })); }
    function param(name) {
      var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
      return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : null;
    }
    function hasPlace(s) { return !!(s && s.adresse); } /* Saint-Avold : pas d’adresse de rue connue, on ne l’invente pas */
    function sector() { return etat.secteur ? SECT[etat.secteur] : null; }
    function modeLabel() { return etat.mode === "livraison" ? "Livraison" : "À emporter"; }
    function topOffset() { var h = $(".entete"); return h ? h.offsetHeight : 80; }
    function scrollTo(el) {
      if (!el) return;
      window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - topOffset() - 8), behavior: REDUCE ? "auto" : "smooth" });
    }
    function dire(texte) { /* zone « status » : retraits, quantités, changements de carte */
      var t = $("#toast");
      t.textContent = "";
      setTimeout(function () { t.textContent = texte; }, 30);
    }
    function nArticles(n) { return n + (n > 1 ? " articles" : " article"); }
    function mentionPrix(s) { return MENU.mention_prix.replace(" restaurant,", " restaurant (carte de " + s.nom + "),"); }

    /* ---------- le ticket gardé pour l’onglet (rechargement, retour arrière) : trois heures au plus ---------- */
    function keepOrder(order) { try { sessionStorage.setItem(CLE_TICKET, JSON.stringify({ t: Date.now(), order: order })); } catch (e) { /* ignoré */ } }
    function dropOrder() { try { sessionStorage.removeItem(CLE_TICKET); } catch (e) { /* ignoré */ } }
    function keptOrder() {
      try {
        var k = JSON.parse(sessionStorage.getItem(CLE_TICKET) || "null");
        if (k && k.order && Date.now() - k.t < 3 * 3600 * 1000) return k;
      } catch (e) { /* ignoré */ }
      return null;
    }

    /* ---------- la livraison imprimée : affichée « à confirmer », jamais dans un total ---------- */
    /* les lignes du barème qui correspondent au sous-total (lecture du texte imprimé : « plus de », « de … à … »,
       « moins de » ; à la borne exacte, les deux lignes voisines sont données) ; par secteur : les deux zones */
    function paliers(sid, st) {
      var L = MENU.livraison_imprimee[sid], out = [];
      if (!L) return out;
      if (L.modele === "par secteur") return L.paliers.map(function (p) { return phrase(p.titre_imprime) + " " + String(p.condition_imprimee || "").toLowerCase(); });
      L.paliers.forEach(function (p, i) {
        var n = (p.commande.match(/\d+(?:,\d+)?/g) || []).map(function (x) { return parseFloat(x.replace(",", ".")); });
        var ok = /^plus/.test(p.commande) ? st > n[0] : /^moins/.test(p.commande) ? st < n[0] : n.length === 2 && st >= n[0] && st <= n[1];
        if (ok && L.texte_imprime[i]) out.push(L.texte_imprime[i]);
      });
      return out.length ? out : L.texte_imprime.slice();
    }
    function renderLivraison() {
      var box = $("#cm-livraison"), s = sector(), L = s && MENU.livraison_imprimee[s.id];
      if (!s || !L || etat.mode !== "livraison") { box.hidden = true; box.innerHTML = ""; return; }
      var h = '<p class="mono">Livraison · carte de ' + T(s.nom) + "</p><p>Livraison" + NBSP + ": " + T(MENU.livraison_imprimee.mention.charAt(0).toLowerCase() + MENU.livraison_imprimee.mention.slice(1)) + "</p><ul>";
      if (L.modele === "par secteur") {
        h += L.paliers.map(function (p) {
          return "<li><b>" + T(phrase(p.titre_imprime)) + "</b> " + T(String(p.condition_imprimee || "").toLowerCase()) +
            "<span>" + T((p.communes_imprimees || []).join(", ").replace(/AUTRES/, "autres")) + "</span></li>";
        }).join("");
      } else h += L.texte_imprime.map(function (t) { return "<li>" + T(t) + "</li>"; }).join("");
      box.innerHTML = h + "</ul>";
      box.hidden = false;
    }

    /* ---------- étape 1 : mode et secteur ---------- */
    function renderSectors() {
      var wrap = $("#secteurs");
      wrap.innerHTML = MENU.secteurs.map(function (s, i) {
        var on = s.id === etat.secteur;
        return '<button type="button" class="secteur sector-pick' + (on ? " is-active" : "") + '" data-secteur="' + esc(s.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
          '<span class="secteur__no">' + ("0" + (i + 1)).slice(-2) + " · " + esc(s.codes_postaux[0] || "") + "</span>" +
          /* trait d’union insécable + <wbr> : « Freyming‑ / Merlebach » se coupe là, et nulle part ailleurs */
          '<span class="secteur__nom sector-pick__name">' + T(s.nom).replace(/‑/g, "‑<wbr>") + "</span></button>";
      }).join("");
      $$(".mode-pick").forEach(function (b) {
        var on = b.getAttribute("data-mode") === etat.mode;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    function setCpMsg(text, cls) {
      var msg = $("#cp-msg");
      msg.textContent = text;
      msg.className = "cp-msg" + (cls ? " " + cls : "");
    }
    /* le champ « code postal ou commune » : comparé sans accents, traits d’union ni apostrophes ; « st » vaut « saint ».
       Rend { s } si un seul secteur correspond, { wait } s’il faut continuer à écrire, { none } sinon. */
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
    /* le message sous le champ : une proposition, pas une promesse */
    function cpMessage(s) {
      return etat.mode !== "livraison" ? "Secteur proposé : " + s.restaurant + "." : "Secteur proposé : " + s.nom + ". Zone de livraison à confirmer avec le restaurant.";
    }
    function renderSectorInfo() {
      var box = $("#secteur-info"), s = sector();
      document.body.classList.toggle("has-secteur", !!s);
      renderContext();
      renderLivraison();
      if (!s) { box.hidden = true; box.innerHTML = ""; return; }
      var open = isOpenNow(s), reopen = open ? "" : nextOpening(s), now = parisNow();
      /* jour férié avant le service du soir : ni « ouvert » ni « fermé » pour le midi, on ne le sait pas */
      var ferie = !open && isHoliday(now) && now.getHours() * 60 + now.getMinutes() < hm(s.horaires.soir[0]);
      box.hidden = false;
      box.innerHTML =
        (ferie
          ? '<p class="secteur-info__state"><span class="dot" aria-hidden="true"></span>Jour férié<span> · ouvert ce soir dès ' + hfmt(s.horaires.soir[0]) + "</span></p>"
          : '<p class="secteur-info__state" data-open="' + (open ? "1" : "0") + '"><span class="dot" aria-hidden="true"></span>' +
            (open ? "Ouvert en ce moment" : "Fermé en ce moment" + (reopen ? "<span> · réouverture " + reopen + "</span>" : "")) + "</p>") +
        "<p><strong>" + T(s.restaurant) + "</strong>" + (hasPlace(s) ? " · " + T(s.adresse) : " · secteur desservi") + ' · <a class="lien tel6" href="tel:' + esc(s.tel_lien) + '">' + tel(s.telephone) + "</a></p>" +
        '<p class="secteur-info__fine">' +
        (open ? "" : "Vous pouvez préparer votre commande dès maintenant" + NBSP + ": vous choisissez votre créneau plus bas. ") +
        (etat.mode === "livraison"
          ? "Livraison" + NBSP + ": zone et frais à confirmer avec le restaurant."
          : (hasPlace(s)
            ? "À emporter" + NBSP + ": retrait au restaurant à l’heure choisie."
            : "À emporter" + NBSP + ": lieu de retrait à confirmer avec le restaurant au " + tel(s.telephone) + ".")) + "</p>";
    }
    /* la ligne de contexte (« 57600 · Livraison · Forbach · Modifier ») */
    function renderContext() {
      var s = sector(), ctx = $("#ctx");
      ctx.hidden = !s;
      if (s) {
        $("#ctx-cp").textContent = s.codes_postaux[0] || "";
        $("#ctx-label").textContent = modeLabel() + " · " + typo(s.nom);
      }
    }
    /* posée sur <html> : le <head> la pose avant le premier affichage quand le secteur est déjà connu */
    function setLocated(on) { document.documentElement.classList.toggle("is-located", !!on); }
    function editLocation(message) {
      setLocated(false);
      setStep(1);
      scrollTo($(".order-hero"));
      if (message) setCpMsg(message, "is-err");
      setTimeout(function () {
        var f = message ? $("#cp") : ($(".sector-pick.is-active") || $(".mode-pick.is-active"));
        if (f) f.focus({ preventScroll: true });
      }, REDUCE ? 0 : 350);
    }
    /* changer de carte avec un ticket non vide : on montre d’abord ce que cela change, puis on demande */
    function demanderSecteur(id) {
      if (id === etat.secteur) { fermerAttente(); return true; }
      var ap = apercuSecteur(id);
      if (etat.lignes.length && (ap.retirees.length || ap.modifiees.length)) { ouvrirAttente(id, ap); return false; }
      appliquerSecteur(id);
      return true;
    }
    function appliquerSecteur(id) {
      fermerAttente();
      var r = definirSecteur(id), s = SECT[id];
      var nm = r.modifiees.filter(function (m) { return m.avant.total !== m.apres.total; }).length, ne = r.modifiees.length - nm; /* même règle que l’aperçu */
      if (r.retirees.length || r.modifiees.length) {
        dire("Carte de " + typo(s.nom) + ". " + [r.retirees.length ? r.retirees.length + (r.retirees.length > 1 ? " lignes retirées." : " ligne retirée.") : "",
          nm ? nm + (nm > 1 ? " prix modifiés." : " prix modifié.") : "", ne ? ne + (ne > 1 ? " lignes écrites autrement." : " ligne écrite autrement.") : ""].filter(Boolean).join(" "));
      }
    }
    function ouvrirAttente(id, ap) {
      var box = $("#cm-secteur-confirm"), s = SECT[id], cur = sector(), nr = ap.retirees.length;
      var ne = ap.modifiees.filter(function (m) { return m.avant.total === m.apres.total; }).length, nm = ap.modifiees.length - ne; /* ne : même prix, écrit autrement */
      attente = id;
      box.innerHTML = '<p class="cm-attente__dit" id="cm-attente-dit" tabindex="-1">En passant à la carte de ' + T(s.nom) + NBSP + ": " +
        [nr ? nr + (nr > 1 ? " lignes retirées" : " ligne retirée") : "", nm ? nm + (nm > 1 ? " prix modifiés" : " prix modifié") : "", ne ? ne + (ne > 1 ? " lignes écrites autrement" : " ligne écrite autrement") : ""].filter(Boolean).join(", ") + ". Continuer" + NNBSP + "?</p><ul>" +
        ap.retirees.map(function (l) { return "<li><b>Retirée</b> " + T(l.raison || l.designation) + "</li>"; }).join("") +
        ap.modifiees.map(function (m) {
          var d = T(m.avant.designation + (m.avant.format_libelle ? " · " + m.avant.format_libelle : "")) + NBSP + ": ";
          return "<li>" + d + (m.avant.total === m.apres.total ? T(m.apres.details.join(" · ") + (m.apres.note ? " – " + m.apres.note : "")) : "<s>" + euros(m.avant.total) + "</s> <b>" + euros(m.apres.total) + "</b>") + "</li>";
        }).join("") + '</ul><div class="cm-attente__actes">' +
        '<button type="button" class="btn btn--sombre" id="cm-attente-oui">Passer à la carte de ' + T(s.nom) + "</button>" +
        '<button type="button" class="btn btn--gris" id="cm-attente-non">Garder la carte de ' + T(cur ? cur.nom : nomSecteur(DEFAUT)) + "</button></div>";
      box.hidden = false;
      setLocated(false);
      $("#cm-attente-oui").addEventListener("click", function () {
        appliquerSecteur(id);
        var b = $('.sector-pick[data-secteur="' + id + '"]');
        if (b) b.focus({ preventScroll: true });
      });
      $("#cm-attente-non").addEventListener("click", function () {
        var k = etat.secteur;
        fermerAttente();
        if (cpSet) { cpSet = false; $("#cp").value = ""; setCpMsg("", ""); }
        var b = $('.sector-pick[data-secteur="' + k + '"]');
        if (b) b.focus({ preventScroll: true });
      });
      if (box.scrollIntoView) box.scrollIntoView({ block: "nearest", behavior: REDUCE ? "auto" : "smooth" });
      $("#cm-attente-dit").focus({ preventScroll: true });
    }
    function fermerAttente() {
      var box = $("#cm-secteur-confirm");
      attente = null;
      box.hidden = true;
      box.innerHTML = "";
    }

    /* ---------- horaires et créneaux ---------- */
    function hm(str) { var p = str.split(":"); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
    function windowsFor(s, date) {
      var wins = [];
      /* jour férié : seul le soir est proposé (le midi n’est pas confirmé) */
      if ((s.horaires.ferme_midi || []).indexOf(date.getDay()) < 0 && !isHoliday(date)) wins.push(s.horaires.midi);
      wins.push(s.horaires.soir);
      return wins;
    }
    function isOpenNow(s) {
      var now = parisNow(), m = now.getHours() * 60 + now.getMinutes();
      return windowsFor(s, now).some(function (w) { return m >= hm(w[0]) && m < hm(w[1]); });
    }
    var DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
    var MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    function nextOpening(s) {
      var now = parisNow(), m = now.getHours() * 60 + now.getMinutes();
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
      var step = MENU.commande.pas_creneau_min || 15, lead = MENU.commande.delai_preparation_min || 30, now = parisNow();
      var minM = isToday ? now.getHours() * 60 + now.getMinutes() + lead : 0, out = [];
      windowsFor(s, date).forEach(function (w) {
        for (var m = hm(w[0]); m <= hm(w[1]); m += step) {
          if (m >= minM) out.push(("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2));
        }
      });
      return out;
    }
    var slotsDe = ""; /* le secteur et le mode pour lesquels les créneaux sont à l’écran */
    function renderSlots(force) {
      var s = sector(), daySel = $("#jour"), timeSel = $("#heure");
      if (!s) return;
      $("#slot-help").textContent = etat.mode === "livraison"
        ? "Créneau de livraison souhaité *"
        : (hasPlace(s) ? "Heure de retrait souhaitée au restaurant *" : "Heure de retrait souhaitée * (lieu à confirmer avec le restaurant)");
      if (!force && slotsDe === s.id) return;
      slotsDe = s.id;
      var days = [];
      for (var i = 0; i <= (MENU.commande.jours_a_l_avance || 2); i++) {
        var d = parisNow();
        d.setDate(d.getDate() + i);
        var slots = slotsFor(s, d, i === 0);
        var dn = i === 0 ? "Aujourd’hui" : i === 1 ? "Demain" : DAYS[d.getDay()].charAt(0).toUpperCase() + DAYS[d.getDay()].slice(1);
        /* aucun créneau : aujourd’hui, c’est qu’il est trop tard ; il n’y a pas de notion de « complet » */
        days.push({ slots: slots, ferie: isHoliday(d), off: i === 0 ? "plus de créneau" : "fermé", label: dn + " " + d.getDate() + " " + MONTHS[d.getMonth()] });
      }
      daySel.innerHTML = days.map(function (d, i) {
        return '<option value="' + i + '"' + (d.slots.length ? "" : " disabled") + ">" + esc(d.label) + (d.slots.length ? "" : " — " + d.off) + "</option>";
      }).join("");
      var first = -1;
      days.forEach(function (d, i) { if (first < 0 && d.slots.length) first = i; });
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
        var box = $("#slots"), cur = days[parseInt(daySel.value, 10)] || days[0];
        box.innerHTML =
          '<div class="slots__days" role="group" aria-label="Jour">' + days.map(function (d, i) {
            var on = String(i) === String(daySel.value);
            return '<button type="button" data-day="' + i + '"' + (d.slots.length ? "" : " disabled") + ' aria-pressed="' + (on ? "true" : "false") + '"' + (on ? ' class="is-on"' : "") + ">" +
              T(d.label) + (d.slots.length ? (d.ferie ? "<small>jour férié</small>" : "") : "<small>" + d.off + "</small>") + "</button>";
          }).join("") + "</div>" +
          /* deux services, deux rangées : le midi, puis le soir (coupure à 16 h, entre les deux plages) */
          ([["Midi", function (t) { return hm(t) < 960; }], ["Soir", function (t) { return hm(t) >= 960; }]].map(function (g) {
            var list = cur.slots.filter(g[1]);
            if (!list.length) return "";
            return '<div class="slots__times" role="group" aria-label="' + g[0] + '"><span class="slots__when">' + g[0] + "</span>" + list.map(function (t) {
              var on = timeSel.value === t;
              return '<button type="button" tabindex="-1" class="slots__h' + (on ? " is-on" : "") + '" data-time="' + t + '" aria-pressed="' + (on ? "true" : "false") + '">' + hfmt(t) + "</button>";
            }).join("") + "</div>";
          }).join("") || '<p class="slots__note">Aucun créneau ce jour-là.</p>') +
          (cur.ferie ? '<p class="slots__note">Jour férié' + NBSP + ": créneaux du soir seulement. Pour le midi, appelez le restaurant au " + tel(s.telephone) + ".</p>" : "");
        $$("[data-day]", box).forEach(function (b) {
          b.addEventListener("click", function () { daySel.value = b.getAttribute("data-day"); fillTimes(); chips("[data-day].is-on"); });
        });
        $$("[data-time]", box).forEach(function (b) {
          b.addEventListener("click", function () { timeSel.value = b.getAttribute("data-time"); slotError(""); chips("[data-time].is-on"); });
        });
        /* les heures ne font qu’un arrêt de tabulation (celle choisie, sinon la première) ; les flèches passent de l’une à l’autre */
        var heures = $$("[data-time]", box), porte = $("[data-time].is-on", box) || heures[0];
        if (porte) porte.tabIndex = 0;
        heures.forEach(function (b, i) {
          b.addEventListener("keydown", function (e) {
            var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], n = e.key === "Home" ? heures[0] : e.key === "End" ? heures[heures.length - 1] : d ? heures[i + d] : null;
            if (!n) return;
            e.preventDefault();
            heures.forEach(function (x) { x.tabIndex = -1; });
            n.tabIndex = 0;
            n.focus();
          });
        });
        if (focus) { var f = $(focus, box); if (f) f.focus({ preventScroll: true }); }
      }
      daySel.onchange = function () { fillTimes(); chips(); };
      timeSel.onchange = function () { if (timeSel.value) slotError(""); chips(); };
      fillTimes();
      chips();
      slotError("");
    }
    function slotError(text) {
      $("#slots-msg").textContent = text;
      $("#slots").classList.toggle("is-err", !!text);
      if (text) $("#slots").setAttribute("aria-invalid", "true"); else $("#slots").removeAttribute("aria-invalid");
    }

    /* ---------- étape 2 : le ticket ---------- */
    function lienModifier(l) {
      var p = P[l.id];
      var q = "?ligne=" + encodeURIComponent(l.cle) + "&de=commande"; /* de=commande : après la mise à jour, la carte ramène ici */
      if (l.type === "pates") return "carte.html#/pates" + q;
      if (l.type === "speciale") return "carte.html#/composer" + q;
      if (p && (aTailles(p) || (p.choix && p.choix[secteurAffiche()]) || formats(l.id).length > 1)) return "carte.html#/p/" + encodeURIComponent(l.id) + q;
      return "";
    }
    function renderTicket(pn, focus) {
      var box = $("#cm-lignes"), vide = $("#cm-vide"), s = sector();
      vide.hidden = pn.lignes.length > 0;
      box.hidden = !pn.lignes.length;
      $("#cm-suite").hidden = !pn.lignes.length;
      $("#cm-ticket-note").textContent = typo(s ? mentionPrix(s) : MENU.mention_prix);
      box.innerHTML = pn.lignes.map(function (l) {
        var m = lienModifier(l), nom = T(l.nom), pz = l.numero != null && P[l.id] && P[l.id].cat === "pizzas";
        return '<li class="cm-ligne' + (pz ? "" : " cm-ligne--nue") + '" data-cle="' + esc(l.cle) + '">' +
          (pz ? '<span class="cm-ligne__no" aria-hidden="true">' + ("0" + l.numero).slice(-2) + "</span>" : "") +
          '<div class="cm-ligne__dit"><h3 class="cm-ligne__nom">' + (pz ? '<span class="sr">n°' + NBSP + l.numero + " </span>" : "") + nom + "</h3>" +
          (l.format_libelle ? '<p class="cm-ligne__format">' + T(l.format_libelle) + " · " + euros(P[l.id].prix[secteurAffiche()][l.format]) + "</p>" : "") +
          (l.details.length ? '<ul class="cm-ligne__details">' + l.details.map(function (d) { return "<li>" + T(d) + "</li>"; }).join("") + "</ul>" : "") +
          (l.note ? '<p class="cm-ligne__note">«' + NBSP + T(l.note) + NBSP + "»</p>" : "") + "</div>" +
          '<p class="cm-ligne__prix"><b>' + euros(l.total) + "</b>" + (l.qte > 1 ? "<small>" + l.qte + NBSP + "×" + NBSP + euros(l.unitaire) + "</small>" : "") + "</p>" +
          '<div class="cm-ligne__actes"><div class="cm-qte"><button type="button" data-d="-1" aria-label="Retirer un' + NBSP + ": " + nom + '"' + (l.qte <= 1 ? " disabled" : "") + ">−</button>" +
          '<input type="number" inputmode="numeric" min="1" max="' + QTE_MAX + '" value="' + l.qte + '" aria-label="Quantité' + NBSP + ": " + nom + '">' +
          '<button type="button" data-d="1" aria-label="Ajouter un' + NBSP + ": " + nom + '"' + (l.qte >= QTE_MAX ? " disabled" : "") + ">+</button></div>" +
          (m ? '<a class="lien cm-ligne__modif" href="' + esc(m) + '">Modifier sur la carte<span class="sr">' + NBSP + ": " + nom + "</span></a>" : "") +
          '<button type="button" class="lien cm-ligne__retirer" data-retirer>Retirer<span class="sr">' + NBSP + ": " + nom + "</span></button></div></li>";
      }).join("");
      $$(".cm-ligne", box).forEach(function (li) {
        var cle = li.getAttribute("data-cle"), inp = $("input", li);
        $$("[data-d]", li).forEach(function (b) {
          b.addEventListener("click", function () { changer(cle, (parseInt(inp.value, 10) || 1) + parseInt(b.getAttribute("data-d"), 10), b.getAttribute("data-d")); });
        });
        inp.addEventListener("change", function () { changer(cle, Math.max(1, parseInt(inp.value, 10) || 1), "input"); });
        $("[data-retirer]", li).addEventListener("click", function () { changer(cle, 0, "x"); });
      });
      if (focus) {
        /* le rendu recrée les boutons : le focus revient sur le même, ou sur la ligne voisine si celle-ci a disparu */
        var lis = $$(".cm-ligne", box), li = lis.filter(function (x) { return x.getAttribute("data-cle") === focus.cle; })[0] || lis[Math.min(focus.rang, lis.length - 1)];
        var f = li ? ($(focus.quoi === "x" ? "[data-retirer]" : focus.quoi === "input" ? "input" : '[data-d="' + focus.quoi + '"]:not(:disabled)', li) || $("input", li)) : $("#cm-vide a");
        if (f) f.focus({ preventScroll: true });
      }
    }
    var foyer = null;
    function changer(cle, q, quoi) {
      var L = lignes(secteurAffiche()), rang = -1, l = null;
      L.forEach(function (x, i) { if (x.cle === cle) { rang = i; l = x; } });
      if (!l) return;
      foyer = { cle: cle, rang: rang, quoi: quoi };
      q = Math.min(QTE_MAX, q);
      var pn = q <= 0 ? retirer(cle) : quantite(cle, q);
      dire((q <= 0 ? "Retiré du ticket" + NBSP + ": " + typo(l.designation) + ". " : typo(l.designation) + NBSP + ": quantité " + q + ". ") + nArticles(pn.nombre) + ", " + euros(pn.sous_total) + ".");
    }
    function renderSomme(pn) {
      var s = sector(), liv = etat.mode === "livraison", pal = s && liv && pn.lignes.length ? paliers(s.id, pn.sous_total) : [];
      $("#cm-count").textContent = pn.nombre;
      $("#cm-somme-ctx").textContent = s ? modeLabel() + " · " + typo(s.nom) : "Carte affichée : " + nomSecteur(DEFAUT) + ". Votre restaurant reste à choisir.";
      $("#cm-sous-total").textContent = euros(pn.sous_total);
      $("#cm-livraison-row").hidden = !liv;
      $("#cm-total-label").textContent = liv ? "Total hors livraison" : "Total";
      $("#cm-total").textContent = euros(pn.sous_total);
      var pl = $("#cm-palier");
      pl.hidden = !pal.length;
      pl.innerHTML = pal.length ? "<span>Selon la carte publiée, à confirmer avec le restaurant" + NBSP + ":</span>" + pal.map(function (t) { return "<b>" + T(t) + "</b>"; }).join("") : "";
      $("#cm-fine").textContent = typo(s ? mentionPrix(s) : MENU.mention_prix) + " " + "Rien n’est envoyé par le site" + NBSP + ": vous appelez le restaurant, ticket sous les yeux.";
      var go = $("#cm-continuer");
      go.hidden = !pn.lignes.length;
      $("#cm-somme").classList.toggle("is-vide", !pn.lignes.length);
    }
    /* « Avec ça » : au plus une proposition, tirée de editorial.suggestions selon la dernière ligne ; un produit réel,
       son prix imprimé, jamais d’alcool, jamais précochée, refusable */
    function renderSuggestion(pn) {
      var box = $("#cm-avec"), l = pn.lignes[pn.lignes.length - 1], s = secteurAffiche(), id = null;
      box.hidden = true;
      box.innerHTML = "";
      if (!l || !etat.secteur) return;
      var pl = P[l.id];
      ((MENU.editorial || {}).suggestions || []).some(function (r) {
        var ap = r.apres || {};
        var ok = ap.type ? ap.type === l.type : (pl && (ap.cat || []).indexOf(pl.cat) >= 0 && (!ap.format || ap.format.indexOf(l.format) >= 0));
        if (!ok) return false;
        id = (r.proposer || []).filter(function (x) {
          return disponible(x, s) && !P[x].degre_alcool && refusees.indexOf(x) < 0 && suggestionsVues().indexOf(x) < 0 && !pn.lignes.some(function (y) { return y.id === x; });
        })[0] || null;
        return true;
      });
      if (!id) return;
      var p = P[id], fs = formats(id, s), direct = fs.length === 1 && !(p.choix && p.choix[s] && p.choix[s].type === "un");
      box.innerHTML = '<p class="mono">Avec ça' + NNBSP + "?</p>" +
        '<p class="cm-avec__dit"><b>' + T(nomDit(p, s)) + "</b><span>" + (fs.length > 1 ? "dès " : "") + euros(prixMin([id], s)) + "</span></p>" +
        '<div class="cm-avec__actes">' + (direct
          ? '<button type="button" class="btn btn--gris btn--sm" id="cm-avec-oui">Ajouter<span class="sr"> ' + T(nomDit(p, s)) + ", " + euros(fs[0].prix) + "</span></button>"
          : '<a class="btn btn--gris btn--sm" href="carte.html#/p/' + encodeURIComponent(id) + '">Choisir<span class="sr"> ' + T(nomDit(p, s)) + " sur la carte</span></a>") +
        '<button type="button" class="lien" id="cm-avec-non">Non merci</button></div>';
      box.hidden = false;
      if (direct) $("#cm-avec-oui").addEventListener("click", function () {
        var r = ajouter({ type: "produit", id: id, format: fs[0].id });
        if (r.ok) dire("Ajouté au ticket" + NBSP + ": " + typo(r.ligne.designation) + ". " + nArticles(r.panier.nombre) + ".");
      });
      $("#cm-avec-non").addEventListener("click", function () {
        refusees.push(id);
        noterSuggestion(id);
        renderSuggestion(panier());
        var f = $("#cm-ajouter");
        if (f) f.focus({ preventScroll: true });
      });
    }

    /* ---------- étape 3 : les coordonnées ---------- */
    function renderForm(pn) {
      var sec3 = $("#etape-coordonnees"), s = sector(), liv = etat.mode === "livraison";
      sec3.hidden = !pn.lignes.length || !s;
      if (sec3.hidden) return;
      $("#recap-mode").textContent = modeLabel() + " · " + typo(s.nom);
      $$(".livraison-only").forEach(function (el) { el.hidden = !liv; });
      $$(".livraison-only input").forEach(function (i) { i.required = liv; });
      var cb = MENU.paiement_imprime.carte_en_livraison || {};
      $("#pay-aide").textContent = typo("Moyens de paiement de la carte publiée, à confirmer." + (liv && cb[s.id] ? " La carte imprime : « " + phrase(cb[s.id]) + " »." : "") + " Aucun paiement en ligne : vous indiquez seulement le moyen prévu.");
      renderSlots(false);
    }
    function renderPaiement() {
      $("#pay-radios").innerHTML = MENU.paiement_imprime.moyens.map(function (m, i) {
        return '<input type="radio" name="paiement" id="pay-' + i + '" value="' + esc(m) + '" required><label for="pay-' + i + '">' + T(m) + "</label>";
      }).join("");
    }
    /* le texte brut du ticket : ce que le client lit au téléphone, et « Copier le ticket » */
    function orderText(order) {
      var s = SECT[order.secteur], liv = order.mode === "livraison";
      var out = [
        "Commande O’Cadre " + order.numero,
        (liv ? "Livraison" : "À emporter") + " · " + s.restaurant + (!liv && !hasPlace(s) ? " (lieu de retrait à confirmer)" : ""),
        order.creneau.jour + " à " + order.creneau.heure,
        mentionPrix(s),
        ""
      ];
      order.lignes.forEach(function (l) { out.push(texteLigne(l)); });
      out.push("");
      if (liv) {
        out.push("Livraison : frais à confirmer avec le restaurant");
        order.paliers.forEach(function (t) { out.push("  carte publiée : " + t); });
      }
      out.push((liv ? "TOTAL hors livraison : " : "TOTAL : ") + euros(order.total));
      out.push("");
      out.push(order.client.prenom + " " + order.client.nom + " · " + order.client.telephone);
      if (liv) out.push(order.client.adresse + ", " + order.client.cp + " " + order.client.ville);
      out.push("Paiement prévu : " + order.paiement);
      if (order.client.note) out.push("Note : " + order.client.note);
      return brut(typo(out.join("\n")));
    }
    function submitOrder(form) {
      var s = sector(), fd = new FormData(form), daySel = $("#jour"), pn = panier();
      var order = {
        numero: "OC-" + Date.now().toString(36).toUpperCase().slice(-6),
        secteur: s.id, restaurant: s.restaurant, mode: etat.mode,
        creneau: { jour: daySel.options[daySel.selectedIndex].text.replace(/ — .*/, ""), heure: fd.get("heure") },
        lignes: pn.lignes, sous_total: pn.sous_total, total: pn.sous_total,
        paliers: etat.mode === "livraison" ? paliers(s.id, pn.sous_total) : [],
        paiement: fd.get("paiement"),
        client: { prenom: fd.get("prenom"), nom: fd.get("nom"), telephone: fd.get("telephone"), adresse: fd.get("adresse") || "", cp: fd.get("cp") || "", ville: fd.get("ville") || "", note: fd.get("note") || "" }
      };
      var btn = $("button[type=submit]", form), endpoint = (MENU.commande.endpoint || "").trim();
      var finish = function (sent) {
        btn.disabled = false;
        order.transmis = !!sent;
        keepOrder(order);
        showConfirmation(order);
        vider();
      };
      btn.disabled = true;
      /* endpoint vide (c’est le cas) : rien ne part, le client appelle. Le chemin reste, inactif. */
      if (!endpoint) { finish(false); return; }
      fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order) })
        .then(function (r) { if (!r.ok) throw new Error(r.statusText); finish(true); })
        .catch(function () { finish(false); });
    }
    /* L’APPEL : surface blanche, le ticket est la carte verte à onglet. Rien n’est parti : le titre le dit,
       et le ticket porte « à annoncer ». */
    function showConfirmation(order) {
      var s = SECT[order.secteur], box = $("#confirmation"), text = orderText(order), isLiv = order.mode === "livraison", sent = order.transmis === true;
      /* L’appel est le geste sûr. Le SMS n’existe que si menu.json → commande.sms_commande est vrai (il est faux). */
      var sms = MENU.commande.sms_commande === true;
      var smsBtn = sms ? '<a class="btn btn--lg btn--gris confirm__sms" href="sms:' + esc(s.tel_lien) + "?&body=" + encodeURIComponent(text) + '">Écrire le SMS</a>' : "";
      var telBtn = '<a class="btn btn--lg btn--primary confirm__tel" href="tel:' + esc(s.tel_lien) + '">Appeler le ' + tel(s.telephone) + "</a>";
      var rows = order.lignes.map(function (l) {
        return "<li><b>" + l.qte + "</b><span>" + T(l.designation) + (l.format_libelle ? "<em>" + T(l.format_libelle) + "</em>" : "") +
          l.details.map(function (d) { return "<em>" + T(d) + "</em>"; }).join("") +
          (l.note ? "<em>«" + NBSP + T(l.note) + NBSP + "»</em>" : "") + "</span><i>" + euros(l.total) + "</i></li>";
      }).join("");
      var h1 = $("#t-commande");
      if (h1) h1.parentNode.removeChild(h1); /* un seul h1 : celui du ticket prend la place */
      confirme = true;
      box.innerHTML =
        '<div class="boite confirm">' +
        '<h1 class="sr">Votre commande O’Cadre' + NBSP + ": " + (sent ? "transmise au restaurant" : "à annoncer au restaurant") + "</h1>" +
        '<div class="confirm__say">' +
        '<p class="mono">Étape 04 · L’appel</p>' +
        '<h2 class="ts-titre" tabindex="-1">' + (sent ? "C’est <em>transmis.</em>" : "Il ne reste qu’à <em>appeler.</em>") + "</h2>" +
        (sent
          ? '<p class="lead">Votre ticket a été transmis à ' + T(s.restaurant) + ". En cas de doute, appelez le restaurant.</p>"
          : '<p class="lead">Votre ticket est prêt, mais rien n’est parti. Appelez ' + T(s.restaurant) + " et lisez-le, ticket sous les yeux" + NBSP + ": c’est le restaurant qui confirme les prix et le créneau.</p>") +
        '<div class="confirm__actions">' + telBtn + smsBtn + "</div>" +
        '<p class="confirm__more"><button type="button" class="lien" id="copier">Copier le ticket</button><span role="status" id="copier-msg"></span></p>' +
        '<p class="confirm__alt"><button type="button" class="lien" id="cm-reprendre">Modifier ce ticket</button><span> · <a class="lien" id="nouvelle-commande" href="commander.html">Recommencer à zéro</a></span></p>' +
        "</div>" +
        '<div class="ticket-wrap"><article class="ticket verte verte--onglet verte--cran" aria-label="Votre ticket">' +
        '<div class="ticket__corps">' +
        '<p class="mono ticket__state"><span>Ticket</span> <b>' + (sent ? "transmis" : "à annoncer") + "</b></p>" +
        '<header class="ticket__head">' + mark() + '<div><small class="mono">Commande</small><strong>' + esc(order.numero) + "</strong></div></header>" +
        '<dl class="ticket__meta"><div><dt>' + (isLiv ? "Livraison" : "À emporter") + "</dt><dd>" + T(order.creneau.jour) + '<b class="ticket__hour">' + hfmt(order.creneau.heure) + "</b></dd></div>" +
        "<div><dt>Restaurant</dt><dd>" + T(s.restaurant) + "<br><span>" + tel(s.telephone) + "</span>" +
        (!isLiv && !hasPlace(s) ? "<br>Retrait" + NBSP + ": lieu à confirmer" : "") + "</dd></div></dl>" +
        '<p class="ticket__note cm-ticket-prix">' + T(mentionPrix(s)) + "</p>" +
        '<ul class="ticket__lines">' + rows + "</ul>" +
        '<p class="ticket__total"><span>' + (isLiv ? "Total hors livraison" : "Total") + "</span><strong>" + euros(order.total) + "</strong></p>" +
        (isLiv ? '<p class="ticket__note">Livraison' + NBSP + ": frais à confirmer avec le restaurant." + (order.paliers.length ? " Selon la carte publiée" + NBSP + ": " + order.paliers.map(T).join(" · ") : "") + "</p>" : "") +
        '<dl class="ticket__meta ticket__meta--client"><div><dt>Pour</dt><dd>' + esc(order.client.prenom + " " + order.client.nom) + "<br><span>" + esc(order.client.telephone) + "</span></dd></div>" +
        "<div><dt>" + (isLiv ? "Adresse" : "Paiement prévu") + "</dt><dd>" + (isLiv ? esc(order.client.adresse) + "<br>" + esc(order.client.cp + " " + order.client.ville) : T(order.paiement)) + "</dd></div>" +
        (isLiv ? "<div><dt>Paiement prévu</dt><dd>" + T(order.paiement) + "</dd></div>" : "") +
        (order.client.note ? "<div><dt>Note</dt><dd>" + esc(order.client.note) + "</dd></div>" : "") + "</dl>" +
        '<p class="ticket__foot">Goûtez la différence.</p>' +
        "</div></article></div>" +
        '<pre class="confirm__recap sr">' + esc(text) + "</pre>" +
        "</div>";
      box.hidden = false;
      document.body.classList.add("is-confirmed");
      $("#nouvelle-commande", box).addEventListener("click", dropOrder);
      /* « Modifier ce ticket » : les lignes reviennent sur le ticket, re-tarifées, et la page repart de l’étape 2 */
      $("#cm-reprendre", box).addEventListener("click", function () {
        definirSecteur(order.secteur);
        definirMode(order.mode);
        order.lignes.forEach(function (l) { ajouter(l.selection, l.qte); });
        dropOrder();
        location.href = "commander.html";
      });
      $("#copier", box).addEventListener("click", function () {
        var done = function () { $("#copier-msg", box).textContent = "Copié."; };
        var fail = function () { $("#copier-msg", box).textContent = "La copie n’a pas fonctionné : sélectionnez le ticket à la main."; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail);
        else fail();
      });
      setStep(4);
      window.scrollTo({ top: 0, behavior: "auto" });
      var h = $("h2", box);
      if (h) h.focus({ preventScroll: true });
    }

    /* ---------- étapes ---------- */
    var etape = 0, saisie = false;
    function setStep(n) {
      etape = n;
      $$(".stepper li").forEach(function (li, i) {
        li.classList.toggle("is-done", i + 1 < n);
        li.classList.toggle("is-current", i + 1 === n);
        if (i + 1 === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
    }
    function rendre(d) {
      if (confirme) return;
      var pn = (d && d.panier) || panier();
      if (!pn.lignes.length) saisie = false;
      renderSectors();
      renderSectorInfo();
      renderTicket(pn, foyer);
      foyer = null;
      renderSomme(pn);
      renderSuggestion(pn);
      renderForm(pn);
      document.body.classList.toggle("has-cart", pn.nombre > 0);
      setStep(!etat.secteur ? 1 : (saisie && pn.lignes.length ? 3 : 2));
      if (d && d.retirees && d.retirees.length && d.cause !== "secteur") {
        $("#cm-relecture").hidden = false;
        $("#cm-relecture").textContent = typo((d.retirees.length > 1 ? "Lignes retirées du ticket : " : "Ligne retirée du ticket : ") + d.retirees.map(function (l) { return l.raison || l.designation; }).join(" "));
      }
    }

    /* ---------- init ---------- */
    /* anciennes ancres de la v6 : la carte ne se choisit plus ici */
    if (/^#cat-/.test(location.hash)) { location.replace("carte.html#/carte"); return; }
    var qs = param("secteur");

    renderPaiement();
    rendre({ panier: panier(), retirees: retireesLecture });
    setLocated(!!etat.secteur);
    document.addEventListener("ocadre:panier", function (e) { rendre(e.detail); });

    $("#secteurs").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".sector-pick") : null;
      if (!b) return;
      var id = b.getAttribute("data-secteur");
      cpSet = false;
      $("#cp").value = "";
      setCpMsg("", "");
      if (demanderSecteur(id)) {
        /* le focus reste sur le carré choisi, que le rendu vient de recréer ; la suite est amenée à l’écran */
        var again = $('.sector-pick[data-secteur="' + id + '"]');
        if (again) again.focus({ preventScroll: true });
        var nx = $("#etape1-suivant");
        if (nx.scrollIntoView) nx.scrollIntoView({ block: "nearest", behavior: REDUCE ? "auto" : "smooth" });
      }
    });
    $$(".mode-pick").forEach(function (b) {
      b.addEventListener("click", function () {
        definirMode(b.getAttribute("data-mode"));
        var cur = sector();
        if (cpSet && cur && $("#cp").value.trim()) setCpMsg(typo(cpMessage(cur)), "is-ok");
        var again = $('.mode-pick[data-mode="' + etat.mode + '"]');
        if (again) again.focus({ preventScroll: true });
      });
    });
    $("#cp").addEventListener("input", function () {
      var r = detectSector(this.value);
      if (r.s) {
        cpSet = true;
        if (demanderSecteur(r.s.id)) setCpMsg(typo(cpMessage(r.s)), "is-ok");
        else setCpMsg("Secteur proposé" + NBSP + ": " + typo(r.s.nom) + ". Confirmez le changement de carte ci-dessous.", "");
        return;
      }
      if (attente) fermerAttente();
      if (r.none) {
        var kept = sector();
        setCpMsg("Nous ne trouvons pas cette commune" + NBSP + ": " + (kept ? "secteur conservé, " + typo(kept.nom) + "." : "choisissez le secteur le plus proche ci-dessous."), kept ? "" : "is-err");
      } else setCpMsg(r.many ? "Plusieurs communes correspondent" + NBSP + ": continuez à écrire." : "", "");
    });
    $("#etape1-suivant").addEventListener("click", function () {
      if (!etat.secteur) { setCpMsg("Choisissez d’abord votre secteur" + NBSP + ": code postal, commune ou l’un des trois carrés.", "is-err"); $("#cp").focus(); return; }
      setLocated(true);
      scrollTo($("#ticket"));
      var t2 = $("#t-ticket");
      t2.focus({ preventScroll: true });
    });
    $("#ctx-edit").addEventListener("click", function () { editLocation(""); });
    $("#cm-continuer").addEventListener("click", function () {
      if (!etat.secteur) { editLocation("Choisissez d’abord votre secteur" + NBSP + ": code postal, commune ou l’un des trois carrés."); return; }
      saisie = true;
      setStep(3);
      scrollTo($("#etape-coordonnees"));
      $("#t-etape3").focus({ preventScroll: true });
    });

    var form = $("#form-commande");
    form.addEventListener("focusin", function () { if (!saisie) { saisie = true; setStep(3); } });
    /* le message d’un champ : une ligne sous le champ, reliée par aria-describedby ; texte vide = elle se vide */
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
      if (text) el.setAttribute("aria-describedby", id); else el.removeAttribute("aria-describedby");
    }
    function payError(text) {
      $("#pay-msg").textContent = text;
      $("#pay-radios").classList.toggle("is-err", !!text);
      if (text) $("#pay-radios").setAttribute("aria-invalid", "true"); else $("#pay-radios").removeAttribute("aria-invalid");
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("#form-msg");
      msg.textContent = "";
      payError("");
      if (!etat.lignes.length || !sector()) return;
      $$("[aria-invalid]", form).forEach(function (el) { el.removeAttribute("aria-invalid"); fieldError(el, ""); });
      /* tout est contrôlé d’un coup : le créneau, chaque champ, le paiement. Un seul message annoncé (#form-msg),
         chaque champ fautif porte aria-invalid et sa ligne d’explication */
      var sansHeure = !$("#heure").value;
      if (sansHeure) slotError("Choisissez une heure pour continuer.");
      var bad = $$("input:not([type=radio]), textarea", form).filter(function (el) { return el.willValidate && !el.checkValidity(); });
      var pay = !!$("input[name=paiement]:checked", form);
      if (sansHeure || bad.length || !pay) {
        var manque = false, tl = false;
        bad.forEach(function (el) {
          el.setAttribute("aria-invalid", "true");
          var vide = el.validity && el.validity.valueMissing;
          if (vide) manque = true; else if (el.id === "telephone") tl = true;
          fieldError(el, vide ? "Champ obligatoire." : (el.id === "telephone" ? "Vérifiez le numéro" + NBSP + ": dix chiffres, par exemple 06 12 34 56 78." : "Vérifiez cette saisie."));
        });
        if (!pay) payError("Choisissez le moyen de paiement prévu.");
        msg.textContent = [sansHeure ? "Il manque le créneau" + NBSP + ": choisissez une heure." : "",
          manque ? "Il manque une information" + NBSP + ": les champs marqués * sont obligatoires." : "",
          tl ? "Le numéro de téléphone semble incomplet" + NBSP + ": dix chiffres, par exemple 06 12 34 56 78." : "",
          !pay ? "Il manque le moyen de paiement prévu." : "",
          !sansHeure && !manque && !tl && pay ? "Vérifiez les champs signalés." : ""].filter(Boolean).join(" ");
        var vis = sansHeure ? ($('#slots [data-time][tabindex="0"]') || $("#slots [data-time]")) : null;
        if (sansHeure) scrollTo($(".slots-field"));
        vis = vis || bad.filter(function (el) { return el.offsetWidth; })[0] || (!pay ? $("#pay-radios input") : null);
        if (vis) vis.focus({ preventScroll: sansHeure });
        return;
      }
      submitOrder(form);
    });
    $$("input", form).forEach(function (el) {
      el.addEventListener("input", function () { if (el.getAttribute("aria-invalid") && el.checkValidity()) { el.removeAttribute("aria-invalid"); fieldError(el, ""); } });
    });
    $("#pay-radios").addEventListener("change", function () { payError(""); });

    document.body.classList.add("order-ready");
    document.documentElement.classList.remove("order-failed");

    /* rechargement ou retour arrière sur un ticket prêt : on le remet à l’écran (une visite normale repart de zéro) */
    var navType = "";
    try { navType = (performance.getEntriesByType("navigation")[0] || {}).type || ""; } catch (e) { /* ignoré */ }
    var kept = keptOrder();
    if (kept && (navType === "reload" || navType === "back_forward") && a(SECT, kept.order.secteur)) { showConfirmation(kept.order); return; }
    if (kept && navType === "navigate") dropOrder();
    /* ?secteur= différent du ticket en cours : on montre ce que cela change avant d’appliquer */
    if (qs && a(SECT, qs) && qs !== etat.secteur) demanderSecteur(qs);
    else if (location.hash === "#ticket" || (etat.secteur && etat.lignes.length && qs)) setTimeout(function () { scrollTo($("#ticket")); }, 150);
  }
})();
