/* O'Cadre v7 — la carte-découverte (carte.html). Sans dépendance.
   Le HTML porte déjà toute la carte et ses prix (docs/donnees/generer_carte.py). Ce script n'en montre qu'une
   vue à la fois, cherche, filtre et trie les lignes existantes, et bâtit dans #vue la fiche, le compositeur de la
   n° 29, les pâtes, le panneau des numéros et le ticket. Il ne calcule AUCUN prix et ne touche à aucun stockage :
   tout passe par window.OCadre.commande (order.js, SPEC § 4). Si ce moteur manque ou échoue, la page reste la
   carte statique entière (classe ct-statique). Rien n'est envoyé : le client appelle le restaurant. */
(function () {
  "use strict";
  const D = document, H = D.documentElement;
  const $ = (s, r) => (r || D).querySelector(s);
  const $$ = (s, r) => Array.from((r || D).querySelectorAll(s));
  const statique = () => { H.classList.add("ct-statique"); H.removeAttribute("data-vue"); };
  const C = window.OCadre && window.OCadre.commande;
  if (!C || C.version !== 7 || !C.pret) return statique();

  const vueEl = $("#vue"), carteEl = $("#carte"), choixEl = $("#secteur-choix"), ditEl = $("#secteur-dit"), confEl = $("#secteur-conf");
  const TITRE = "La carte · O’Cadre";
  const T = {
    etoile: "Étoile verte de la carte : viande halal", piment: "Piment de la carte",
    svp: "Sans viande ni poisson (d’après la composition)", calzone: "Calzone possible",
    rien: "Rien n’est envoyé par le site : vous appelez le restaurant, ticket sous les yeux."
  };
  const GROUPES = { legumes: "Légumes et herbes", fromages: "Fromages", viandes: "Viandes et charcuteries", mer: "Mer", autres: "Autres" };
  const DECOUPES = { "tomates fraîches": "tomate", "tomates cerises": "tomate", basilic: "basilic", champignons: "champignon", olives: "olive", oignons: "oignon" };
  const PIMENT = '<svg viewBox="0 0 16 16" aria-hidden="true"><use href="#i-piment"/></svg>';
  let api = null, M = null, origine = { hash: "#/", titre: "La carte" }, garde = null, etatVue = null;

  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const norm = (t) => String(t || "").toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[̀-ͯ]/g, "");
  const eur = (n) => api.euros(n);
  const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const pluriel = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
  const secteurNom = (id) => (M.secteurs.find((s) => s.id === (id || api.secteurAffiche())) || {}).nom || "";
  const cat = (id) => M.categories.find((c) => c.id === id) || {};
  const nomLong = (v) => (v.numero != null ? "n° " + v.numero + " " : v.cat === "flamms" && v.nom !== "Flamm" ? "Flamm " : v.cat === "salades" && norm(v.nom).indexOf("salade") < 0 ? "Salade " : "") + v.nom + (v.contenance ? " " + v.contenance : "");
  const annonce = (() => {
    const el = D.createElement("p");
    el.className = "sr"; el.setAttribute("role", "status");
    D.body.appendChild(el);
    return (t) => { el.textContent = ""; setTimeout(() => { el.textContent = t; }, 30); };
  })();
  const decoupe = (nom, cls) => DECOUPES[nom] ? `<img${cls ? ' class="' + cls + '"' : ""} src="assets/img/carte/${DECOUPES[nom]}-96.webp" srcset="assets/img/carte/${DECOUPES[nom]}-96.webp 1x, assets/img/carte/${DECOUPES[nom]}-192.webp 2x" alt="" width="96" height="96" loading="lazy" decoding="async">` : "";

  /* ---------------------------------------------------------------- routes */
  const pos = {}, posHash = {};
  let cour = null, compteur = Date.now() % 1e6, hashCour = location.hash, reprise = false;
  try { history.scrollRestoration = "manual"; } catch (e) {}
  const remplacer = (h) => history.replaceState(history.state, "", h);

  function lire() {
    let h = location.hash, m;
    if ((m = /^#envie-(.+)$/.exec(h))) h = "#/envie/" + m[1];
    else if ((m = /^#p-(.+)$/.exec(h))) h = "#/p/" + m[1];
    else if ((m = /^#carte-(.+)$/.exec(h))) h = "#/carte?c=" + m[1];
    else if (h === "#carte") h = "#/carte";
    if (h !== location.hash) remplacer(h);
    if (h.slice(0, 2) !== "#/") return { nom: "entree", ancre: h.length > 1 ? h : "", q: new URLSearchParams() };
    const [chemin, requete] = h.slice(2).split("?");
    const p = chemin.split("/").map(decodeURIComponent);
    return { nom: p[0] || "entree", id: p[1] || "", q: new URLSearchParams(requete || "") };
  }
  const montrer = (vue, envie) => {
    H.setAttribute("data-vue", vue);
    if (envie) H.setAttribute("data-envie", envie); else H.removeAttribute("data-envie");
  };
  const titrer = (t, focus) => {
    D.title = t ? t + " · " + TITRE : TITRE;
    if (focus) { try { focus.focus({ preventScroll: true }); } catch (e) {} }
  };

  function router(retour, premier) {
    const r = lire();
    let y = retour && pos[cour] != null ? pos[cour] : reprise && posHash[location.hash] != null ? posHash[location.hash] : 0, cible = null, b = "";
    const repris = reprise;
    reprise = false;
    if (r.nom === "envie" && r.id === "composer") { remplacer("#/composer"); return router(retour, premier); }
    if (r.nom === "entree") {
      montrer("entree"); titrer("", premier ? null : $("#entree-t"));
      origine = { hash: "#/", titre: "La carte" };
      if (r.ancre) cible = D.getElementById(r.ancre.slice(1));
    } else if (r.nom === "envie" && $("#envie-" + r.id)) {
      const t = $("#envie-" + r.id + " h2");
      montrer("envie", r.id); titrer(t.textContent, t);
      origine = { hash: "#/envie/" + r.id, titre: t.textContent };
    } else if (r.nom === "carte") {
      montrer("carte"); titrer("Toute la carte", premier && r.q.get("q") ? null : $("#carte-t"));
      origine = { hash: location.hash, titre: "Toute la carte" };
      b = "carte";
      if (api) { lireOutils(r.q); appliquer(false); }
      if (r.q.get("c")) cible = $("#carte-" + r.q.get("c"));
    } else {
      montrer("vue");
      b = r.nom === "numero" || r.nom === "ticket" ? r.nom : "";
      if (api) dessiner(r); else vueEl.innerHTML = "";
    }
    $$(".ct-barre__c").forEach((a) => { if (a.dataset.b === b) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    if (cible && !retour && !repris) cible.scrollIntoView(); else window.scrollTo(0, y);
  }
  function naviguer() {
    if (cour !== null) pos[cour] = window.scrollY;
    posHash[hashCour] = window.scrollY;
    hashCour = location.hash;
    const st = history.state;
    let retour = false;
    if (st && st.ct != null) { cour = st.ct; retour = pos[cour] != null; }
    else { cour = ++compteur; history.replaceState({ ct: cour }, ""); }
    router(retour, false);
  }
  const aller = (h) => { if (location.hash === h) naviguer(); else location.hash = h; };
  /* « Continuer » : retour à la vue d'où l'on vient, à la hauteur où on l'avait laissée */
  const reprendre = () => { reprise = true; aller(origine.hash); };

  /* ---------------------------------------------------------------- lignes : « + », recherche, filtres, tri */
  let index = [], sauces = [];
  function indexer() {
    index = $$(".ct-liste > .ct-l[data-id]", carteEl).map((el, i) => {
      const v = api.vue(el.dataset.id), ok = api.disponible(el.dataset.id);
      return {
        el, i, id: el.dataset.id, ok, liste: el.parentNode, numero: v && v.numero,
        texte: ok ? norm([v.nom, nomLong(v), v.composition, v.numero, cat(v.cat).nom, v.calzone ? "calzone" : "", v.halal ? "halal etoile verte" : "", v.piment ? "piment epice" : ""].join(" ")) : "",
        prix: ok ? api.prixMin([el.dataset.id]) : 0,
        svp: ok && v.sans_viande_ni_poisson, halal: ok && v.halal, epice: ok && v.piment
      };
    });
    const s = api.secteurAffiche();
    sauces = $$("[data-sauce]", carteEl).map((el) => {
      const x = M.pates.sauces.find((a) => a.id === el.dataset.sauce) || {};
      return { el, ok: el.offsetParent !== null || el.closest("[data-s]") === null || el.closest("[data-s]").dataset.s.split(" ").includes(s), texte: norm(el.textContent), halal: !!(x.halal && x.halal[s]), epice: !!x.piment };
    });
  }
  function poserPlus(racine) {
    $$(".ct-l[data-u]", racine).forEach((li) => {
      let b = $(".ct-plus", li);
      const id = li.dataset.id, v = api.disponible(id) && api.vue(id);
      if (!b) {
        b = D.createElement("button");
        b.type = "button"; b.className = "ct-plus"; b.textContent = "+";
        li.appendChild(b);
      }
      b.hidden = !v || !!(v.choix && v.choix.type === "un");
      if (v) b.setAttribute("aria-label", "Ajouter " + nomLong(v) + ", " + eur(v.formats[0].prix));
    });
  }
  function ajoutDirect(b) {
    const id = b.parentNode.dataset.id, r = api.ajouter({ type: "produit", id, format: "unique" }, 1);
    if (!r.ok) return aller("#/p/" + id);
    b.classList.add("is-ok"); b.textContent = "✓";
    annonce("Ajouté : " + r.ligne.nom + ", " + eur(r.ligne.unitaire) + ".");
    setTimeout(() => { b.classList.remove("is-ok"); b.textContent = "+"; }, 1400);
  }

  const outils = { q: "", f: [], tri: "numero" };
  let ordre = "";
  function lireOutils(q) {
    outils.q = q.get("q") || "";
    outils.f = (q.get("f") || "").split(",").filter((x) => M.editorial.filtres.some((f) => f.id === x));
    outils.tri = q.get("tri") === "prix" ? "prix" : "numero";
    $("#carte-q").value = outils.q;
    $$('#carte-outils [name="f"]').forEach((c) => { c.checked = outils.f.includes(c.value); });
    $$('#carte-outils [name="tri"]').forEach((c) => { c.checked = c.value === outils.tri; });
  }
  function appliquer(ecrire) {
    const q = norm(outils.q).trim(), mots = q.split(/\s+/).filter(Boolean), f = outils.f;
    const exact = /^\d+$/.test(q) ? +q : null, actif = !!(q || f.length);
    let n = 0;
    index.forEach((x) => {
      let ok = x.ok && f.every((k) => x[k === "epice" ? "epice" : k]);
      if (ok && mots.length) ok = exact !== null ? x.numero === exact || mots.every((m) => x.texte.includes(m)) : mots.every((m) => x.texte.includes(m));
      x.el.hidden = !ok;
      if (ok) n++;
    });
    /* ordre : celui de la carte, ou prix croissant ; un numéro exact passe en tête */
    const cle = outils.tri + "|" + (exact === null ? "" : exact) + "|" + api.secteurAffiche();
    if (cle !== ordre) {
      ordre = cle;
      replacerBandes();
      if (outils.tri === "prix" || exact !== null) {
        const listes = new Map();
        index.forEach((x) => { if (!listes.has(x.liste)) listes.set(x.liste, []); listes.get(x.liste).push(x); });
        listes.forEach((xs, ul) => {
          xs.slice().sort((a, b) => (exact !== null ? (b.numero === exact) - (a.numero === exact) : 0) || (outils.tri === "prix" ? a.prix - b.prix : 0) || a.i - b.i)
            .forEach((x) => ul.appendChild(x.el));
        });
      }
    }
    carteEl.classList.toggle("is-filtree", actif || outils.tri === "prix");
    /* pâtes : seules les sauces répondent aux filtres ; « sans viande ni poisson » n'en retient aucune et le dit */
    let ns = 0;
    sauces.forEach((s) => {
      const ok = s.ok && !f.includes("svp") && (!f.includes("halal") || s.halal) && (!f.includes("epice") || s.epice) && mots.every((m) => s.texte.includes(m) || "pates fraiches raviolis sauce".includes(m));
      s.el.hidden = actif && !ok;
      if (ok && s.ok) ns++;
    });
    const pates = $("#carte-pates");
    pates.hidden = actif && !ns && !f.includes("svp");
    pates.classList.toggle("is-filtree", actif);
    $("[data-note-pates]", pates).hidden = !f.includes("svp");
    $$(".ct-cat", carteEl).forEach((sec) => {
      if (sec.id === "carte-pates") return;
      sec.hidden = sec.id === "carte-options" ? actif : actif && !$$(".ct-l[data-id]", sec).some((li) => !li.hidden);
    });
    $$("[data-note]", carteEl).forEach((p) => { p.hidden = !f.includes(p.dataset.note); });
    /* état écrit en clair, annulable d'un tap */
    const dits = f.map((k) => M.editorial.filtres.find((x) => x.id === k).libelle.toLowerCase());
    if (outils.tri === "prix") dits.push("prix croissant");
    if (q) dits.unshift("« " + outils.q.trim() + " »");
    const etat = $("#carte-etat");
    etat.innerHTML = (actif || outils.tri === "prix")
      ? `<span>${n === 0 ? "Aucun plat" : n === 1 ? "1 plat" : n + " plats"}${actif && ns ? " · " + pluriel(ns, "sauce") : ""} · ${esc(dits.join(" · "))}</span><button type="button" data-tout>Tout afficher</button>` : "";
    const vide = $("#carte-vide");
    vide.hidden = !(actif && n === 0);
    if (!vide.hidden) {
      const epice = f.includes("epice") && !q && f.length === 1;
      vide.innerHTML = epice
        ? `<p>Sur cette carte, aucune pizza ne porte le piment. Côté pâtes : sauce Arrabbiata. Voir aussi l’envie <a class="ct-lien" href="#/envie/releve">« Relevé »</a>.</p>`
        : `<p>Aucun plat ne correspond.</p><button type="button" data-tout>${q ? "Effacer la recherche" : "Tout afficher"}</button>`;
    }
    if (ecrire) {
      const p = [];
      if (f.length) p.push("f=" + f.join(","));
      if (outils.tri === "prix") p.push("tri=prix");
      if (outils.q.trim()) p.push("q=" + encodeURIComponent(outils.q.trim()));
      remplacer("#/carte" + (p.length ? "?" + p.join("&") : ""));
      origine = { hash: location.hash, titre: "Toute la carte" };
    }
  }
  /* remet les lignes de pizzas dans l'ordre de la carte, chaque bande de prix devant sa première ligne */
  let bandesOrigine = null;
  function memoBandes() {
    bandesOrigine = $$(".ct-liste", carteEl).map((ul) => ({ ul, enfants: Array.from(ul.children) }));
  }
  function replacerBandes() {
    bandesOrigine.forEach((o) => o.enfants.forEach((el) => o.ul.appendChild(el)));
  }

  /* ---------------------------------------------------------------- secteur */
  function majSecteur() {
    const s = api.secteurAffiche(), choisi = !!api.secteur();
    $$(".ct-radio").forEach((r) => { r.checked = r.value === s; });
    H.setAttribute("data-secteur", s);
    H.classList.toggle("ct-secteur-ok", choisi);
    choixEl.classList.remove("is-ouvert");
    $(".ct-secteur__changer").setAttribute("aria-expanded", "false");
    $$(".ct-radio").forEach((r) => { r.tabIndex = choisi ? -1 : 0; });
    ditEl.textContent = choisi ? "Carte de" : "Carte affichée : " + secteurNom("forbach") + ". Votre restaurant ?";
    confEl.hidden = true;
  }
  function choisirSecteur(id) {
    if (api.secteur() === id) return majSecteur();
    const a = api.panier().nombre ? api.apercuSecteur(id) : { retirees: [], modifiees: [] };
    if (!a.retirees.length && !a.modifiees.length) return api.definirSecteur(id);
    confEl.innerHTML = `<p id="secteur-conf-dit">En passant à la carte de ${esc(secteurNom(id))} : ${pluriel(a.retirees.length, "ligne retirée").replace("lignes retirée", "lignes retirées")}, ${a.modifiees.length} prix modifié${a.modifiees.length > 1 ? "s" : ""}. Continuer ?</p>` +
      a.retirees.map((l) => `<p>${esc(l.nom)} n’est pas sur la carte de ${esc(secteurNom(id))}.</p>`).join("") +
      `<button class="btn btn--blanc" type="button" data-oui="${id}">Continuer</button><button class="btn btn--sombre" type="button" data-non>Annuler</button>`;
    confEl.hidden = false;
    $("button", confEl).focus();
  }

  /* ---------------------------------------------------------------- briques des vues dynamiques */
  const marques = (v) => {
    const r = [];
    if (v.halal) r.push(`<li><b class="ct-m ct-m--e" aria-hidden="true">✱</b>${T.etoile}</li>`);
    if (v.piment) r.push(`<li><b class="ct-m ct-m--p" aria-hidden="true">${PIMENT}</b>${T.piment}</li>`);
    if (v.sans_viande_ni_poisson) r.push(`<li>${T.svp}</li>`);
    if (v.calzone) r.push(`<li><b class="ct-m ct-m--c" aria-hidden="true">△</b>${T.calzone}</li>`);
    (v.format_impose || []).forEach((x) => r.push(`<li>${esc(maj(x))}</li>`));
    return r.length ? `<ul class="ct-marques">${r.join("")}</ul>` : "";
  };
  const ligneCompacte = (v) => `<li class="ct-l"><a class="ct-l__a" href="#/p/${v.id}">${v.numero != null ? `<span class="ct-no">${String(v.numero).padStart(2, "0")}</span>` : ""}<span class="ct-l__t"><span class="ct-l__nom"><b>${esc(v.numero != null ? v.nom : nomLong(v))}</b></span>${v.composition ? `<span class="ct-l__c">${esc(v.composition)}</span>` : ""}${v.sans_viande_ni_poisson ? `<span class="ct-l__svp">${T.svp}</span>` : ""}<span class="ct-px"><span><i>${v.formats.length > 1 ? "dès" : ""}</i> <b>${eur(api.prixMin([v.id]))}</b></span></span></span></a></li>`;
  const tete = (sur, h2, phrase, regle, sombre) => `<header class="ct-tete"><div class="ct-tete__boite"><p class="ct-sur">${esc(sur)}</p><h2 tabindex="-1">${esc(h2)}</h2>${phrase ? `<p class="ct-tete__phrase">${esc(phrase)}</p>` : ""}${regle ? `<p class="ct-tete__regle">${esc(regle)}</p>` : ""}</div></header>`;
  const fil = (droite) => `<p class="ct-fil"><a href="${esc(origine.hash)}">← ${esc(origine.titre)}</a><span>${esc(droite || "")}</span></p>`;
  const message = (h2, texte, liens) => {
    vueEl.innerHTML = `<div class="ct-page"><p class="ct-sur">Carte de ${esc(secteurNom())}</p><h2 tabindex="-1">${esc(h2)}</h2><p class="ct-message">${texte}</p><p class="ct-pied-vue">${(liens || "") + '<a class="ct-bouton" href="#/carte">Toute la carte</a>'}</p></div>`;
    titrer(h2, $("h2", vueEl));
  };
  const pictoFormat = (id) => `<i class="ct-fmt ct-fmt--${/^(29|40|40x60)$/.test(id) ? id : "autre"}" aria-hidden="true"></i>`;
  const taillesHTML = (formats, choisi, nom) => {
    if (formats.length === 1) return `<p class="ct-prix-seul">${formats[0].libelle ? `<small>${esc(formats[0].libelle)} seulement · </small>` : ""}${eur(formats[0].prix)}</p>`;
    const col = formats.some((f) => !/^(29|40|40x60)$/.test(f.id));
    return `<div class="ct-tailles${col ? " ct-tailles--col" : ""}">` + formats.map((f) => `<label class="ct-taille"><input type="radio" name="${nom}" value="${esc(f.id)}"${f.id === choisi ? " checked" : ""}><span>${col ? "" : pictoFormat(f.id)}<span>${esc(f.libelle)}</span><b>${eur(f.prix)}</b></span></label>`).join("") + "</div>";
  };

  /* barre d'action : total (demandé à prix()), ajout ou mise à jour, question du restaurant. Après l'ajout, la barre
     DEVIENT la confirmation (« Ajouté : … », Voir le ticket, Continuer) ; le bouton d'ajout ne revient que si le client
     change un choix ou demande « En ajouter une autre ». o.de === "commande" : la modification vient de la page Commander. */
  function action(zone, o) {
    zone.innerHTML = `<div class="ct-action"><p class="ct-action__total"><span>Total</span><b aria-live="polite"></b></p><button class="btn btn--accent" type="button" data-ajouter>${o.cle ? "Mettre à jour le ticket" : "Ajouter au ticket"}</button><p class="ct-action__msg" role="status"></p><div class="ct-action__fait" hidden></div></div><div class="ct-apres" hidden></div>`;
    const barre = $(".ct-action", zone), total = $("b", zone), bouton = $("[data-ajouter]", zone), msg = $(".ct-action__msg", zone), fait = $(".ct-action__fait", zone), apres = $(".ct-apres", zone);
    let cle = o.cle, confirme = false;
    etatVue = o.etat;
    const defaire = () => { confirme = false; fait.hidden = true; fait.innerHTML = ""; barre.classList.remove("is-fait"); apres.hidden = true; apres.innerHTML = ""; };
    const rafraichir = () => {
      if (confirme) defaire();
      const raison = o.raison(), d = api.prix(o.devis ? o.devis() : o.sel());
      total.textContent = d.ok ? eur(Math.round(d.unitaire * 100) * o.qte() / 100) : o.defaut ? o.defaut() : "";
      if (raison) bouton.setAttribute("aria-disabled", "true"); else bouton.removeAttribute("aria-disabled");
      msg.classList.remove("is-large");
      msg.textContent = raison || "";
      return d;
    };
    const demander = () => {
      msg.classList.add("is-large");
      msg.innerHTML = `Pour quel restaurant ?<span class="ct-action__q">${M.secteurs.map((s) => `<button class="btn btn--sombre" type="button" data-sec="${s.id}">${esc(s.nom)}</button>`).join("")}</span>`;
      $("button", msg).focus();
    };
    const confirmer = (l, maj) => {
      const sug = maj || o.de === "commande" ? "" : suggestion(o.sel(), l);
      const dit = `${maj ? "Ticket mis à jour" : "Ajouté"} : ${l.nom}${l.format_libelle ? ", " + l.format_libelle : ""}`;
      confirme = true;
      barre.classList.add("is-fait");
      fait.hidden = false;
      fait.innerHTML = `<p><b>${esc(dit)}.</b> <span>${eur(l.unitaire)}${l.qte > 1 ? " × " + l.qte : ""} · carte de ${esc(secteurNom())}</span></p>` +
        (o.de === "commande"
          ? `<a class="btn btn--accent" href="commander.html#ticket">Revenir à ma commande</a><a class="ct-bouton" href="#/carte">Voir la carte</a>`
          : `<a class="btn btn--accent" href="#/ticket">Voir le ticket</a><button class="ct-bouton" type="button" data-continuer>Continuer</button>${maj ? "" : `<button class="ct-lien" type="button" data-encore>En ajouter une autre</button>`}`);
      msg.textContent = "";
      annonce(dit + ", " + eur(l.unitaire) + ".");
      apres.hidden = !sug;
      apres.innerHTML = sug;
      try { $("a", fait).focus({ preventScroll: true }); } catch (e) {}
    };
    const valider = () => {
      const raison = o.raison();
      if (raison) { msg.textContent = raison; annonce(raison); if (o.manque) o.manque(); return; }
      const maj = !!cle;
      let r = maj ? api.remplacer(cle, o.sel()) : api.ajouter(o.sel(), o.qte());
      if (r.ok && maj && r.ligne.qte !== o.qte()) { api.quantite(r.ligne.cle, o.qte()); r.ligne.qte = o.qte(); }
      if (r.ok) { if (maj) cle = r.ligne.cle; return confirmer(r.ligne, maj); }
      if (r.erreurs[0].code === "secteur_requis") return demander();
      msg.textContent = r.erreurs[0].message || "Ce choix n’est pas possible sur cette carte.";
    };
    bouton.addEventListener("click", valider);
    zone.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sec]"), s = e.target.closest("[data-avec]");
      if (b) { const d = api.prix(o.devis ? o.devis() : o.sel()); garde = { etat: o.etat(), auto: true, prix: d.ok ? d.unitaire : null }; api.definirSecteur(b.dataset.sec); }
      else if (s) {
        const r = api.ajouter({ type: "produit", id: s.dataset.avec, format: s.dataset.format }, 1);
        if (r.ok) { s.outerHTML = "<span>Ajouté.</span>"; annonce("Ajouté : " + r.ligne.nom + "."); }
      } else if (e.target.closest("[data-continuer]")) reprendre();
      else if (e.target.closest("[data-encore]")) { rafraichir(); bouton.focus({ preventScroll: true }); }
    });
    rafraichir();
    /* retour de la question « Pour quel restaurant ? » : même prix, l'ajout se fait ; prix différent sur la carte choisie,
       il est dit et l'ajout attend un tap de plus */
    const reprise = (avant) => {
      const d = api.prix(o.devis ? o.devis() : o.sel());
      if (o.raison() || !d.ok) return;
      if (avant == null || Math.round(avant * 100) === Math.round(d.unitaire * 100)) return valider();
      msg.classList.add("is-large");
      msg.textContent = avant < 0 ? `Carte de ${secteurNom()} : ${eur(d.unitaire)}. Vérifiez la taille, puis touchez « Ajouter au ticket ».` : `Carte de ${secteurNom()} : ${eur(d.unitaire)}, et non ${eur(avant)}. Touchez « Ajouter au ticket » pour confirmer.`;
      annonce(msg.textContent);
      bouton.focus({ preventScroll: true });
    };
    return { rafraichir, valider, reprise };
  }
  /* « Avec ça » : au plus une suggestion, un produit réel de la carte du secteur, jamais d'alcool, jamais précochée,
     jamais deux fois dans la session (le moteur s'en souvient pour la page Commander) */
  function suggestion(sel, l) {
    const p = sel.type === "pates" ? null : api.produit(sel.id);
    const regle = M.editorial.suggestions.find((s) => sel.type === "pates" ? s.apres.type === "pates" : s.apres.cat && s.apres.cat.includes(p.cat) && s.apres.format.includes(sel.format));
    if (!regle) return "";
    const dans = api.panier().lignes.map((x) => x.id), vues = api.suggestionsVues();
    const id = regle.proposer.find((x) => api.disponible(x) && !dans.includes(x) && !vues.includes(x) && !api.produit(x).degre_alcool);
    if (!id) return "";
    api.noterSuggestion(id);
    const v = api.vue(id), direct = v.formats.length === 1 && !(v.choix && v.choix.type === "un");
    return `<p class="ct-avec"><span>Avec ça : ${esc(nomLong(v))} · <b>${v.formats.length > 1 ? "dès " : ""}${eur(api.prixMin([id]))}</b></span>${direct ? `<button class="ct-bouton" type="button" data-avec="${id}" data-format="${esc(v.formats[0].id)}">Ajouter</button>` : `<a class="ct-bouton" href="#/p/${id}">Choisir</a>`}</p>`;
  }

  /* ---------------------------------------------------------------- fiche recette, et compositeur de la n° 29 */
  function fiche(id, q) {
    const v = api.vue(id), s = api.secteurAffiche(), p = api.produit(id);
    if (!p) return message("Ce plat n’est pas sur la carte.", "L’adresse ne correspond à aucun plat.");
    if (!api.disponible(id)) {
      const autre = p.numero != null && api.parNumero(p.numero);
      return message(nomLong(Object.assign({}, p)), `${esc(nomLong(p))} n’est pas sur la carte de ${esc(secteurNom())}.` + (autre ? ` Sur cette carte, le n° ${p.numero} est la ${esc(autre.nom)}.` : ""),
        autre ? `<a class="ct-bouton ct-bouton--plein" href="#/p/${autre.id}">n° ${p.numero} ${esc(autre.nom)}</a>` : "");
    }
    const speciale = id === M.speciale.produit, cle = q.get("ligne");
    const ancienne = cle && api.panier().lignes.find((l) => l.cle === cle);
    const formats = v.formats;
    let e = { format: formats.some((f) => f.id === q.get("t")) ? q.get("t") : formats[0].id, pate: "classique", sup: [], ing: [], choix: v.choix && v.choix.type === "plusieurs" ? [] : "", note: "", qte: 1 };
    if (ancienne) { const a = ancienne.selection; e = { format: a.format, pate: a.pate || "classique", sup: (a.supplements || []).map((x) => x.ingredient), ing: (a.ingredients || []).slice(), choix: a.choix || e.choix, note: a.note || "", qte: ancienne.qte }; }
    let auto = false, prixAvant = null;
    if (garde && garde.etat.id === id) { e = garde.etat; auto = garde.auto; prixAvant = garde.prix; if (!formats.some((f) => f.id === e.format)) { e.format = formats[0].id; prixAvant = -1; } }
    garde = null;
    e.id = id;
    const palette = speciale ? api.ingredientsSpeciale() : [], N = M.speciale.nombre;
    e.ing = e.ing.filter((x) => palette.some((i) => i.id === x));
    const sel = () => {
      const o = { type: speciale ? "speciale" : "produit", id, format: e.format };
      if (e.pate !== "classique") o.pate = e.pate;
      if (e.sup.length) o.supplements = e.sup.map((x) => ({ ingredient: x }));
      if (speciale) o.ingredients = e.ing.slice();
      if (v.choix && e.choix && e.choix.length) o.choix = e.choix;
      if (e.note.trim()) o.note = e.note.trim();
      return o;
    };
    /* devis de la n° 29 incomplète : son prix ne dépend pas des ingrédients, on le demande avec quatre quelconques */
    const devis = () => {
      const o = sel();
      if (speciale && e.ing.length < N) o.ingredients = e.ing.concat(palette.map((i) => i.id).filter((x) => !e.ing.includes(x))).slice(0, N);
      if (v.choix && v.choix.type === "un" && !o.choix) o.choix = v.choix.valeurs[0];
      return o;
    };
    const raison = () => speciale && e.ing.length < N ? `Encore ${pluriel(N - e.ing.length, "ingrédient")}` : v.choix && v.choix.type === "un" && !e.choix ? `À choisir : ${v.choix.libelle.toLowerCase()}` : "";

    /* haut : fil, diptyque (ou carré 2 × 2) */
    const pizzas = M.produits.filter((x) => x.cat === "pizzas" && api.disponible(x.id)).sort((a, b) => a.numero - b.numero);
    let haut = fil(v.numero != null ? `n° ${v.numero} sur ${pizzas[pizzas.length - 1].numero}` : cat(v.cat).nom);
    if (speciale) {
      haut += `<div class="ct-composer__titre"><p class="ct-sur">N° ${v.numero} · ${esc(v.nom)}</p><h2 tabindex="-1">Quatre ingrédients, votre carré.</h2><p>La carte imprime : « ${esc(M.speciale.imprime)} ».</p></div>` +
        `<figure class="ct-c4"><img src="assets/img/carte/fil-720.webp" alt="" width="720" height="720" decoding="async"><div class="ct-c4__g" data-c4></div><figcaption>Image de synthèse</figcaption></figure><p class="ct-compteur" aria-live="polite" data-compteur></p>`;
    } else if (v.numero != null || v.garnitures.length || v.photo) {
      const g = v.garnitures.slice(0, 9), img = g.some((x) => DECOUPES[x]);
      const vis = v.photo
        ? `<img src="${esc(v.photo.src)}" alt="" width="${v.photo.largeur}" height="${v.photo.hauteur}" decoding="async">`
        : g.length ? `<div class="ct-compo ct-compo--${g.length <= 4 ? 2 : 3}">${g.map((x) => `<span>${decoupe(x)}${esc(x)}</span>`).join("")}</div>` : `<div class="ct-compo ct-compo--2"></div>`;
      haut += `<div class="ct-dip"><div class="ct-dip__no${v.numero != null ? "" : " ct-dip__no--mot"}">${v.numero != null ? `<small>N°</small>${String(v.numero).padStart(2, "0")}` : esc(cat(v.cat).nom)}</div><figure class="ct-dip__vis">${vis}</figure></div>` +
        `<p class="ct-legende-img">${v.photo ? esc(v.photo.legende) : g.length ? "Schéma de composition, pas une photo du plat." + (img ? " Ingrédients en images de synthèse." : "") : ""}</p>`;
    }
    /* corps */
    const bases = {};
    M.produits.forEach((x) => { if (x.cat === v.cat) { const k = (x.base || []).join("|"); bases[k] = (bases[k] || 0) + 1; } });
    const baseCat = Object.keys(bases).sort((a, b) => bases[b] - bases[a])[0];
    const precisions = [v.base.join("|") === baseCat ? cat(v.cat).base_imprimee : "", v.mention, v.unite && maj(v.unite.replace(/[()]/g, "")), [v.contenance, v.degre_alcool].filter(Boolean).join(" · ")].filter(Boolean);
    let corps = speciale ? "" : `<h2 tabindex="-1">${esc(v.numero != null ? v.nom : nomLong(v))}</h2>${v.composition ? `<p class="ct-fiche__compo">${esc(v.composition)}</p>` : ""}`;
    const apresPalette = speciale ? (precisions.length ? `<p class="ct-fiche__base">${precisions.map(esc).join(" ")}</p>` : "") + marques(v) : "";
    if (!speciale) { if (precisions.length) corps += `<p class="ct-fiche__base">${precisions.map(esc).join(" ")}</p>`; corps += marques(v); }
    if (speciale) {
      corps += `<div class="ct-gr ct-palette" data-palette>` + Object.keys(GROUPES).map((g) => {
        const xs = palette.filter((i) => i.groupe === g);
        return xs.length ? `<h3 class="ct-gr__t">${GROUPES[g]}</h3><div class="ct-pal">${xs.map((i) => `<button class="ct-ing" type="button" aria-pressed="false" data-ing="${esc(i.id)}">${decoupe(i.nom)}${esc(maj(i.nom))}</button>`).join("")}</div>` : "";
      }).join("") + `<p class="ct-aide">${esc(M.speciale.mention)}${palette.some((i) => DECOUPES[i.nom]) ? " Images de synthèse." : ""}</p></div>` + apresPalette;
    }
    corps += `<fieldset class="ct-gr"><legend>${formats.length > 1 ? "Taille et prix" : "Prix"}</legend>${taillesHTML(formats, e.format, "format")}<p class="ct-aide" data-aide-taille></p></fieldset>` +
      `<fieldset class="ct-gr" data-pate hidden><legend>Pâte</legend><div class="ct-opts"></div><p class="ct-aide" role="status"></p></fieldset>` +
      `<details class="ct-plus-ing" data-sup hidden><summary>Un ingrédient en plus<small data-sup-dit>4 au plus</small></summary><div></div></details>`;
    if (v.choix) corps += `<fieldset class="ct-gr"><legend>${esc(v.choix.libelle)}</legend><div class="ct-opts">${v.choix.valeurs.map((x) => `<label class="ct-opt"><input type="${v.choix.type === "un" ? "radio" : "checkbox"}" name="choix" value="${esc(x)}"${[].concat(e.choix).includes(x) ? " checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div></fieldset>`;
    else if (v.choix_note) corps += `<p class="ct-aide">${esc(v.choix_note)}</p>`;
    corps += `<label class="ct-champ"><span>Une précision ?</span><input type="text" name="note" maxlength="140" placeholder="Sans olives, bien cuite…" value="${esc(e.note)}" autocomplete="off"></label>` +
      `<div class="ct-qte"><span id="qte-t">Quantité</span><button type="button" data-q="-1" aria-label="Moins">−</button><output aria-labelledby="qte-t" aria-live="polite">${e.qte}</output><button type="button" data-q="1" aria-label="Plus">+</button></div><div data-action></div>`;
    const voisines = (v.voisines || []).filter((x) => api.disponible(x)).slice(0, 3).map((x) => ligneCompacte(api.vue(x)));
    if (voisines.length) corps += `<section class="ct-voisines"><h3>Dans le même esprit</h3><ul>${voisines.join("")}</ul></section>`;
    const k = pizzas.findIndex((x) => x.id === id);
    if (k >= 0) corps += `<nav class="ct-ps" aria-label="Numéros voisins">${[pizzas[k - 1], pizzas[k + 1]].map((x, j) => x ? `<a href="#/p/${x.id}"><small>${j ? "Suivante →" : "← Précédente"}</small>${x.numero} ${esc(x.nom)}</a>` : "").join("")}</nav>`;
    corps += `<p class="ct-mention" style="margin-top:24px">Carte de ${esc(secteurNom())}. ${esc(M.mention_prix)} ${T.rien}</p>`;
    vueEl.innerHTML = `<article class="ct-fiche${speciale ? " ct-composer" : ""}"><div class="ct-fiche__haut">${haut}</div><div class="ct-fiche__corps">${corps}</div></article>`;
    titrer(speciale ? `n° ${v.numero} ${v.nom}` : nomLong(v), $("h2", vueEl));

    const elPate = $("[data-pate]", vueEl), elSup = $("[data-sup]", vueEl), sortie = $("output", vueEl);
    let barre = null;
    const dependants = (dit) => {
      const ops = api.optionsPate(id, e.format).filter((o) => !(speciale && o.id === "calzone"));
      const perdue = e.pate !== "classique" && !ops.some((o) => o.id === e.pate);
      const ancienLib = perdue && ((M.options[{ calzone: "calzone", epaisse: "pate_epaisse", double: "double_pate" }[e.pate]] || {}).libelle || "Cette pâte");
      if (perdue) e.pate = "classique";
      elPate.hidden = ops.length < 2;
      $(".ct-opts", elPate).innerHTML = ops.map((o) => `<label class="ct-opt"><input type="radio" name="pate" value="${o.id}"${o.id === e.pate ? " checked" : ""}><span>${esc(o.libelle)}${o.prix ? ` <small>+ ${eur(o.prix)}${o.a_confirmer ? ", à confirmer" : ""}</small>` : ""}</span></label>`).join("");
      const flou = ops.find((o) => o.a_confirmer);
      const f = formats.find((x) => x.id === e.format);
      if (dit) $(".ct-aide", elPate).textContent = perdue ? (ancienLib === M.options.calzone.libelle ? "Le calzone n’est" : `« ${ancienLib} » n’est`) + ` pas tarifé en ${f.libelle.replace(" cm", "")} sur cette carte.` : "";
      if (flou && !perdue) $(".ct-aide", elPate).textContent = flou.a_confirmer;
      $("[data-aide-taille]", vueEl).textContent = e.format === "40x60" ? "Une seule pièce, pour la table." : "";
      const poss = api.supplementsPossibles(id, e.format);
      e.sup = e.sup.filter((x) => poss.some((y) => y.ingredient === x));
      elSup.hidden = !poss.length;
      const cats = [];
      poss.forEach((x) => { if (!cats.some((c) => c[0] === x.categorie_imprimee)) cats.push([x.categorie_imprimee, x.prix]); });
      $("div", elSup).innerHTML = `<p class="ct-aide">Suppléments de la carte publiée, en ${esc(f.libelle)} : ${cats.map((c) => esc(c[0].toLowerCase()) + " + " + eur(c[1])).join(" · ")}. ${esc(M.options.supplements.note_classement)}</p>` +
        Object.keys(GROUPES).map((g) => {
          const xs = poss.filter((x) => x.groupe === g);
          return xs.length ? `<h3 class="ct-gr__t">${GROUPES[g]}</h3><div class="ct-pal">${xs.map((x) => `<button class="ct-ing" type="button" data-sup-id="${esc(x.ingredient)}" aria-pressed="${e.sup.includes(x.ingredient)}">+ ${esc(x.nom)} <b>${eur(x.prix)}</b></button>`).join("")}</div>` : "";
        }).join("");
      limiter();
    };
    const limiter = () => {
      const max = M.options.supplements.maximum_par_ligne;
      $$("[data-sup-id]", vueEl).forEach((b) => { const on = e.sup.includes(b.dataset.supId); b.setAttribute("aria-pressed", on); if (!on && e.sup.length >= max) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); });
      if (!speciale) return;
      $$("[data-ing]", vueEl).forEach((b) => { const on = e.ing.includes(b.dataset.ing); b.setAttribute("aria-pressed", on); if (!on && e.ing.length >= N) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); });
      $("[data-c4]", vueEl).innerHTML = Array.from({ length: N }, (_, i) => {
        const x = palette.find((y) => y.id === e.ing[i]);
        return x ? `<button type="button" data-retirer="${esc(x.id)}" aria-label="Retirer ${esc(x.nom)}">${decoupe(x.nom)}<span>${esc(x.nom)}</span><small aria-hidden="true">retirer</small></button>` : `<button type="button" data-vers-palette aria-label="Choisir un ingrédient (case ${i + 1} sur ${N})">à choisir</button>`;
      }).join("");
      $("[data-compteur]", vueEl).textContent = `${e.ing.length} sur ${N}`;
    };
    dependants(false);
    const manque = () => { const x = speciale ? $("[data-ing]:not([aria-pressed=true])", vueEl) : $('[name="choix"]', vueEl); if (x) { x.scrollIntoView({ block: "center" }); x.focus({ preventScroll: true }); } };
    barre = action($("[data-action]", vueEl), { sel, devis, raison, manque, qte: () => e.qte, cle: ancienne ? cle : null, de: q.get("de"), etat: () => e });
    vueEl.firstChild.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.name === "format") { e.format = t.value; dependants(true); }
      else if (t.name === "pate") { e.pate = t.value; dependants(false); const r2 = $(`[name="pate"][value="${e.pate}"]`, vueEl); if (r2) r2.focus({ preventScroll: true }); }
      else if (t.name === "choix") e.choix = t.type === "radio" ? t.value : $$('[name="choix"]:checked', vueEl).map((x) => x.value);
      barre.rafraichir();
    });
    vueEl.firstChild.addEventListener("input", (ev) => { if (ev.target.name === "note") e.note = ev.target.value; });
    vueEl.firstChild.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      const bascule = (liste, x) => { const i = liste.indexOf(x); if (i >= 0) liste.splice(i, 1); else liste.push(x); };
      if (b.hasAttribute("data-vers-palette")) return manque();
      if (b.getAttribute("aria-disabled") === "true" && (b.dataset.ing || b.dataset.supId)) {
        /* au-delà de la limite : rien ne change, mais on dit pourquoi */
        const dit = b.dataset.ing ? `${N} ingrédients choisis : retirez-en un pour changer.` : `${M.options.supplements.maximum_par_ligne} ingrédients en plus au maximum : retirez-en un pour changer.`;
        const c = b.dataset.ing ? $("[data-compteur]", vueEl) : $("[data-sup-dit]", vueEl);
        if (c) c.textContent = dit;
        return annonce(dit);
      }
      if (b.dataset.supId) bascule(e.sup, b.dataset.supId);
      else if (b.dataset.ing) bascule(e.ing, b.dataset.ing);
      else if (b.dataset.retirer) { bascule(e.ing, b.dataset.retirer); const p2 = $(`[data-ing="${CSS.escape(b.dataset.retirer)}"]`, vueEl); if (p2) p2.focus(); }
      else if (b.dataset.q) { e.qte = Math.max(1, Math.min(20, e.qte + +b.dataset.q)); sortie.textContent = e.qte; }
      else return;
      limiter(); barre.rafraichir();
    });
    if (auto) barre.reprise(prixAvant);
  }

  /* ---------------------------------------------------------------- pâtes fraîches composées */
  function pates(q) {
    const s = api.secteurAffiche(), P = M.pates, cle = q.get("ligne"), ancienne = cle && api.panier().lignes.find((l) => l.cle === cle);
    let e = { base: q.get("base") === "raviolis" ? "raviolis" : "pates", choix: "", sauce: "", fromages: [], gratine: false, note: "", qte: 1 };
    if (ancienne) e = Object.assign(e, ancienne.selection, { qte: ancienne.qte, fromages: (ancienne.selection.fromages || []).slice() });
    let auto = false, prixAvant = null;
    if (garde && garde.etat.type === "pates") { e = garde.etat; auto = garde.auto; prixAvant = garde.prix; }
    garde = null;
    e.type = "pates";
    const base = () => P.bases.find((b) => b.id === e.base);
    const sel = () => { const o = { type: "pates", base: e.base, choix: e.choix, sauce: e.sauce, fromages: e.fromages.slice() }; if (e.gratine) o.gratine = true; if (e.note && e.note.trim()) o.note = e.note.trim(); return o; };
    const raison = () => !e.choix ? `À choisir : la ${base().choix_libelle.toLowerCase()}` : !e.sauce ? "À choisir : la sauce" : !e.fromages.length ? "À choisir : le fromage" : "";
    const sc = P.sauces.filter((x) => x.disponible[s]), g = P.fromages.gratine.supplement[s];
    const opt = (type, nom, val, lib, plus, coche, extra) => `<label class="ct-opt"><input type="${type}" name="${nom}" value="${esc(val)}"${coche ? " checked" : ""}><span>${lib}${plus ? ` <small>+ ${eur(plus)}</small>` : ""}${extra || ""}</span></label>`;
    const formes = () => base().choix[s].map((c) => opt("radio", "choix", c.nom, esc(c.nom), c.supplement, e.choix === c.nom)).join("");
    vueEl.innerHTML = `<article class="ct-vuep">${tete("L’Atelier italien", P.titre, "Pâtes ou raviolis, une sauce, un fromage.", P.mention + " " + P.mention_sauces)}<div class="ct-corps"><form>` +
      `<fieldset class="ct-gr"><legend>1 · Pâtes ou raviolis ?</legend><div class="ct-opts">${P.bases.map((b) => opt("radio", "base", b.id, `${esc(b.nom)} <small>${eur(b.prix)}</small>`, 0, e.base === b.id)).join("")}</div></fieldset>` +
      `<fieldset class="ct-gr"><legend data-l2></legend><div class="ct-opts" data-formes></div></fieldset>` +
      `<fieldset class="ct-gr"><legend>3 · La sauce</legend><div class="ct-opts">${sc.map((x) => {
        const ps = (x.par_secteur && x.par_secteur[s]) || {}, det = ps.detail || x.detail;
        return opt("radio", "sauce", x.id, esc(x.nom) + (x.halal && x.halal[s] ? ` <b class="ct-m ct-m--e" role="img" aria-label="${T.etoile}">✱</b>` : "") + (x.piment ? ` <b class="ct-m ct-m--p" role="img" aria-label="${T.piment}">${PIMENT}</b>` : ""), x.supplement, e.sauce === x.id, det ? `<small style="flex-basis:100%">${esc(det)}</small>` : "");
      }).join("")}</div></fieldset>` +
      `<fieldset class="ct-gr"><legend>4 · Le fromage</legend><div class="ct-opts">${P.fromages.choix.map((f) => opt("checkbox", "fromage", f, esc(f), 0, e.fromages.includes(f))).join("")}${g != null ? opt("checkbox", "gratine", "1", esc(P.fromages.gratine.libelle), g, e.gratine) : ""}</div><p class="ct-aide" role="status" data-aide-f>1 fromage compris, le 2ᵉ + ${eur(P.fromages.deuxieme_supplement)}.</p></fieldset>` +
      `<label class="ct-champ"><span>Une précision ?</span><input type="text" name="note" maxlength="140" value="${esc(e.note || "")}" autocomplete="off"></label>` +
      `<div class="ct-qte"><span id="qte-t">Quantité</span><button type="button" data-q="-1" aria-label="Moins">−</button><output aria-labelledby="qte-t" aria-live="polite">${e.qte}</output><button type="button" data-q="1" aria-label="Plus">+</button></div><div data-action></div></form>` +
      `<p class="ct-mention" style="margin-top:24px">Carte de ${esc(secteurNom())}. ${esc(M.mention_prix)} ${T.rien}</p></div></article>`;
    titrer(P.titre, $("h2", vueEl));
    const dessinerFormes = () => { $("[data-l2]", vueEl).textContent = "2 · La " + base().choix_libelle.toLowerCase(); $("[data-formes]", vueEl).innerHTML = formes(); };
    dessinerFormes();
    const manque = () => { const x = $(!e.choix ? '[name="choix"]' : !e.sauce ? '[name="sauce"]' : '[name="fromage"]', vueEl); if (x) { x.scrollIntoView({ block: "center" }); x.focus({ preventScroll: true }); } };
    const barre = action($("[data-action]", vueEl), { sel, raison, manque, qte: () => e.qte, cle: ancienne ? cle : null, de: q.get("de"), etat: () => e, defaut: () => "dès " + eur(base().prix) });
    vueEl.firstChild.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.name === "base") { e.base = t.value; e.choix = ""; dessinerFormes(); }
      else if (t.name === "choix") e.choix = t.value;
      else if (t.name === "sauce") e.sauce = t.value;
      else if (t.name === "gratine") e.gratine = t.checked;
      else if (t.name === "fromage") {
        if (t.checked && e.fromages.length >= P.fromages.maximum) { t.checked = false; $("[data-aide-f]", vueEl).textContent = `${P.fromages.maximum} fromages au plus.`; }
        e.fromages = $$('[name="fromage"]:checked', vueEl).map((x) => x.value);
      }
      barre.rafraichir();
    });
    vueEl.firstChild.addEventListener("input", (ev) => { if (ev.target.name === "note") e.note = ev.target.value; });
    vueEl.firstChild.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-q]");
      if (b) { e.qte = Math.max(1, Math.min(20, e.qte + +b.dataset.q)); $("output", vueEl).textContent = e.qte; barre.rafraichir(); }
    });
    if (auto) barre.reprise(prixAvant);
  }

  /* ---------------------------------------------------------------- collection, numéro, ticket */
  function collection(id) {
    const c = M.editorial.collections.find((x) => x.id === id);
    if (!c) return message("Collection inconnue.", "Cette collection n’existe pas.");
    if (id === "composer") { remplacer("#/composer"); return dessiner(lire()); }
    const porte = M.editorial.portes.find((p) => p.id === c.porte);
    vueEl.innerHTML = `<article class="ct-teinte-s">${tete(porte.nom === c.nom ? "Collection" : porte.nom, c.nom, c.phrase, c.regle)}<div class="ct-corps"></div></article>`;
    const corps = $(".ct-corps", vueEl);
    if (c.bloc_pates) {
      const b = $("#carte-pates").cloneNode(true);
      b.removeAttribute("id"); b.hidden = false; b.classList.remove("is-filtree");
      $$("[id]", b).forEach((x) => x.removeAttribute("id"));
      $$("[hidden]", b).forEach((x) => { x.hidden = x.hasAttribute("data-note-pates"); });
      corps.appendChild(b);
    }
    let ul = null, catPrec = "";
    c.produits.filter((x) => api.disponible(x)).forEach((x) => {
      const p = api.produit(x), src = D.getElementById("p-" + x);
      if (!src) return;
      if (p.cat !== catPrec && c.produits.some((y) => api.produit(y).cat !== api.produit(c.produits[0]).cat)) {
        const k = cat(p.cat), sec = D.createElement("section");
        sec.className = "ct-cat";
        sec.innerHTML = `<header class="ct-cat__tete"><h3>${esc(k.nom)}</h3>${k.mention ? `<p>${esc(k.mention)}</p>` : ""}</header>`;
        corps.appendChild(sec); ul = null;
      }
      catPrec = p.cat;
      if (!ul) { ul = D.createElement("ul"); ul.className = "ct-liste"; (corps.lastElementChild && corps.lastElementChild.className === "ct-cat" ? corps.lastElementChild : corps).appendChild(ul); }
      const li = src.cloneNode(true);
      li.removeAttribute("id"); li.hidden = false;
      if (p.variation_de && api.produit(p.variation_de.produit)) {
        const sp = D.createElement("span");
        sp.className = "ct-l__var";
        sp.textContent = `la ${api.produit(p.variation_de.produit).nom} + ${p.variation_de.ajouts.join(", ")}`;
        $(".ct-l__c", li).after(sp);
      }
      ul.appendChild(li);
    });
    corps.insertAdjacentHTML("beforeend", `<p class="ct-pied-vue"><a class="ct-bouton" href="#/">Les envies</a><a class="ct-bouton" href="#/carte">Toute la carte</a></p><p class="ct-mention">Carte de ${esc(secteurNom())}. ${esc(M.mention_prix)}</p>`);
    poserPlus(corps);
    origine = { hash: "#/collection/" + id, titre: c.nom };
    titrer(c.nom, $("h2", vueEl));
  }

  function numero() {
    const nums = M.produits.filter((p) => p.cat === "pizzas" && api.disponible(p.id)).sort((a, b) => a.numero - b.numero);
    const min = nums[0].numero, max = nums[nums.length - 1].numero;
    vueEl.innerHTML = `<div class="ct-page ct-numero"><p class="ct-sur">Carte de ${esc(secteurNom())}</p><h2 tabindex="-1">Par numéro</h2>` +
      `<form><label class="ct-cherche"><span>Votre numéro, de ${min} à ${max}</span><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" id="numero-champ"></label></form>` +
      `<div class="ct-apercu" aria-live="polite"></div>` +
      `<nav class="ct-plan" aria-label="Les ${nums.length} numéros de la carte">${nums.map((p) => `<a href="#/p/${p.id}" aria-label="n° ${p.numero} ${esc(p.nom)}">${String(p.numero).padStart(2, "0")}<small>${esc(p.nom)}</small></a>`).join("")}<a class="ct-plan__tout" href="#/carte">Toute la carte</a></nav>` +
      `<p class="ct-mention" style="margin-top:16px">${esc(M.mention_prix)}</p></div>`;
    const champ = $("input", vueEl), ap = $(".ct-apercu", vueEl);
    let trouve = null;
    const voir = () => {
      const t = champ.value.replace(/\D/g, "");
      trouve = null;
      if (!t) { ap.innerHTML = "<p>Tapez un numéro, ou touchez une case du plan.</p>"; return; }
      const p = api.parNumero(+t);
      if (!p) { ap.innerHTML = `<p>La carte va de ${min} à ${max}.</p>`; return; }
      const v = api.vue(p.id), autres = M.produits.filter((x) => x.cat === "pizzas" && x.numero === p.numero && x.id !== p.id);
      trouve = p.id;
      ap.innerHTML = `<h3>n° ${v.numero} ${esc(v.nom)}</h3><p>${esc(v.composition || "")}</p>` +
        autres.map((x) => `<p>Sur une autre carte de la maison, le n° ${x.numero} est la ${esc(x.nom)}.</p>`).join("") +
        `<div class="ct-tailles">${v.formats.map((f) => `<a class="ct-taille" href="#/p/${p.id}?t=${encodeURIComponent(f.id)}"><span>${pictoFormat(f.id)}<span>${esc(f.libelle)}</span><b>${eur(f.prix)}</b></span></a>`).join("")}</div>`;
    };
    champ.addEventListener("input", voir);
    voir();
    $("form", vueEl).addEventListener("submit", (ev) => { ev.preventDefault(); if (trouve) aller("#/p/" + trouve); });
    origine = { hash: "#/numero", titre: "Par numéro" };
    titrer("Par numéro", null);
    try { champ.focus({ preventScroll: true }); } catch (e) {}
  }

  function ticket() {
    const p = api.panier(), s = M.secteurs.find((x) => x.id === api.secteurAffiche());
    let h = `<div class="ct-page ct-ticket"><p class="ct-sur">${p.secteur ? "Carte de " + esc(secteurNom()) : "Restaurant à choisir"}</p><h2 tabindex="-1">Mon ticket</h2>`;
    if (!p.lignes.length) h += `<p class="ct-message">Votre ticket est vide.</p><p class="ct-pied-vue"><a class="ct-bouton ct-bouton--plein" href="#/">Voir la carte</a></p>`;
    else {
      h += "<ul>" + p.lignes.map((l) => {
        const modif = l.type === "pates" ? "#/pates?ligne=" : l.type === "speciale" ? "#/composer?ligne=" : "#/p/" + l.id + "?ligne=";
        return `<li class="ct-tk">${l.numero != null ? `<span class="ct-no">${String(l.numero).padStart(2, "0")}</span>` : "<span></span>"}<div class="ct-tk__d"><b>${esc(l.numero != null ? l.nom.replace(/^n°\s*\d+\s*/, "") : l.nom)}</b><span>${esc([l.format_libelle].concat(l.details).filter(Boolean).join(" · "))}</span>${l.note ? `<span>« ${esc(l.note)} »</span>` : ""}</div><span class="ct-tk__total">${eur(l.total)}</span>` +
          `<div class="ct-tk__bas"><div class="ct-qte"><button type="button" data-cle="${esc(l.cle)}" data-q="${l.qte - 1}" aria-label="Moins : ${esc(l.nom)}">−</button><output aria-label="Quantité">${l.qte}</output><button type="button" data-cle="${esc(l.cle)}" data-q="${l.qte + 1}" aria-label="Plus : ${esc(l.nom)}"${l.qte >= 20 ? " disabled" : ""}>+</button></div><span><a class="ct-lien" href="${modif}${encodeURIComponent(l.cle)}">Modifier</a><button class="ct-lien" type="button" data-cle="${esc(l.cle)}" data-q="0">Retirer<span class="sr"> ${esc(l.nom)}</span></button></span></div></li>`;
      }).join("") + `</ul><p class="ct-tk-total"><span>Sous-total</span>${eur(p.sous_total)}</p><p class="ct-mention">${esc(M.mention_prix)} Frais de livraison éventuels à confirmer avec le restaurant.</p>` +
        `<p class="ct-tk-actes"><a class="btn btn--accent" href="commander.html">Finaliser ma commande</a>${p.secteur ? `<a class="ct-bouton ct-bouton--appel" href="tel:${esc(s.tel_lien)}">Appeler le restaurant<span class="ct-nb">${esc(s.telephone)}</span></a>` : ""}<a class="ct-bouton" href="${esc(origine.hash === "#/ticket" ? "#/" : origine.hash)}">Ajouter d’autres plats</a></p>`;
    }
    h += `<p class="ct-mention" style="margin-top:18px">${T.rien}</p></div>`;
    vueEl.innerHTML = h;
  }

  function dessiner(r) {
    const sp = M.speciale.produit;
    if (r.nom === "p" && r.id === sp) { remplacer("#/composer" + (r.q.get("ligne") ? "?ligne=" + encodeURIComponent(r.q.get("ligne")) : "")); r = lire(); }
    if (r.nom === "n") {
      const p = api.parNumero(+r.id);
      if (!p) return message("Par numéro", "Aucun n° " + esc(r.id) + " sur la carte de " + esc(secteurNom()) + ".", '<a class="ct-bouton ct-bouton--plein" href="#/numero">Par numéro</a>');
      remplacer("#/p/" + p.id); r = lire();
      if (p.id === sp) return dessiner(r);
    }
    if (r.nom === "p") fiche(r.id, r.q);
    else if (r.nom === "composer") fiche(sp, r.q);
    else if (r.nom === "pates") pates(r.q);
    else if (r.nom === "collection") collection(r.id);
    else if (r.nom === "numero") numero();
    else if (r.nom === "ticket") { ticket(); titrer("Mon ticket", $("h2", vueEl)); }
    else message("Page introuvable", "Cette adresse ne mène à aucune vue de la carte.", '<a class="ct-bouton ct-bouton--plein" href="#/">Les envies</a>');
  }

  /* ---------------------------------------------------------------- barre fixe, événements */
  function compter(p) {
    const nb = $("[data-nb]"), a = nb.closest("a");
    nb.textContent = p.nombre;
    nb.classList.toggle("is-plein", p.nombre > 0);
    a.setAttribute("aria-label", "Mon ticket, " + pluriel(p.nombre, "article"));
  }
  function brancher() {
    D.addEventListener("click", (e) => {
      const t = e.target;
      const a = t.closest("a[data-route]"), plus = t.closest(".ct-plus"), tout = t.closest("[data-tout]"), appel = t.closest('.ct-barre [data-b="appel"]'), tk = t.closest(".ct-ticket [data-cle]");
      if (a) { e.preventDefault(); aller(a.dataset.route); }
      else if (plus) ajoutDirect(plus);
      else if (tout) { outils.q = ""; outils.f = []; outils.tri = "numero"; lireOutils(new URLSearchParams()); appliquer(true); $("#carte-q").focus(); }
      else if (appel && !api.secteur()) {
        e.preventDefault();
        ditEl.textContent = "Pour quel restaurant ?";
        window.scrollTo(0, 0);
        $(".ct-radio:checked").focus();
      } else if (tk) { api.quantite(tk.dataset.cle, +tk.dataset.q); }
      else if (t.closest(".ct-secteur__changer")) {
        const ouvert = choixEl.classList.toggle("is-ouvert");
        t.closest("button").setAttribute("aria-expanded", ouvert);
        $$(".ct-radio").forEach((r) => { r.tabIndex = ouvert ? 0 : -1; });
        if (ouvert) $(".ct-radio:checked").focus();
      } else if (t.closest("[data-oui]")) api.definirSecteur(t.closest("[data-oui]").dataset.oui);
      else if (t.closest("[data-non]")) majSecteur();
    });
    $$(".ct-radio").forEach((r) => r.addEventListener("click", () => choisirSecteur(r.value)));
    const form = $("#carte-outils");
    form.addEventListener("submit", (e) => e.preventDefault());
    form.addEventListener("input", (e) => {
      if (e.target.name === "q") outils.q = e.target.value;
      else if (e.target.name === "f") outils.f = $$('[name="f"]:checked', form).map((c) => c.value);
      else if (e.target.name === "tri") outils.tri = e.target.value;
      appliquer(true);
    });
    D.addEventListener("ocadre:panier", (e) => {
      compter(e.detail.panier);
      if (H.getAttribute("data-vue") === "vue" && lire().nom === "ticket") {
        /* le rendu recrée les boutons : le focus revient sur le même bouton de la même ligne, sinon sur la ligne voisine, sinon sur le titre */
        const act = D.activeElement && D.activeElement.closest ? D.activeElement.closest(".ct-ticket [data-cle]") : null;
        const rang = act ? $$(".ct-tk", vueEl).indexOf(act.closest(".ct-tk")) : -1, sorte = act ? (act.dataset.q === "0" ? "x" : $$("button", act.parentNode).indexOf(act)) : null, cleAct = act && act.dataset.cle;
        ticket();
        if (act) {
          const lis = $$(".ct-tk", vueEl), li = lis.find((x) => $(`[data-cle="${CSS.escape(cleAct)}"]`, x)) || lis[Math.min(rang, lis.length - 1)];
          const but = li ? (sorte === "x" ? $('[data-q="0"]', li) : $$(".ct-qte button", li)[sorte] || $('[data-q="0"]', li)) : $("h2", vueEl);
          if (but) { try { (but.disabled ? $('[data-q="0"]', li) : but).focus({ preventScroll: true }); } catch (e2) {} }
        }
        if (e.detail.cause === "retrait" || e.detail.cause === "quantite") annonce("Ticket mis à jour : " + pluriel(e.detail.panier.nombre, "article") + ".");
      }
    });
    D.addEventListener("ocadre:secteur", () => {
      /* changer de carte depuis le bandeau ne défait pas la fiche en cours : taille, pâte, ingrédients sont gardés */
      if (!garde && etatVue && H.getAttribute("data-vue") === "vue" && $(".ct-action", vueEl)) garde = { etat: etatVue(), auto: false, prix: null };
      majSecteur(); indexer(); poserPlus($("#main")); ordre = "";
      pos[cour] = window.scrollY;
      router(true, true);
    });
    D.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !(choixEl.classList.contains("is-ouvert") || !confEl.hidden) || !api.secteur()) return;
      majSecteur();
      $(".ct-secteur__changer").focus();
    });
    window.addEventListener("hashchange", naviguer);
  }

  /* première vue : tout de suite, sans attendre le moteur (les sections statiques suffisent) */
  router(false, true);
  C.pret.then((a) => {
    api = a; M = a.menu();
    memoBandes(); majSecteur(); indexer(); poserPlus($("#main")); compter(api.panier()); brancher();
    cour = ++compteur;
    history.replaceState({ ct: cour }, "");
    router(false, true);
    H.classList.add("ct-pret");
  }).catch((e) => { statique(); if (window.console) console.warn("La carte reste statique :", e && e.message); });
})();
