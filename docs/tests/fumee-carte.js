/* Test de fumée de la carte (carte.html), SPEC § 20. Playwright, Chromium, vrai assets/js/order.js.
   Lancer :  python3 -m http.server 8931 --bind 127.0.0.1   (depuis la racine du site)
             node docs/tests/fumee-carte.js [http://127.0.0.1:8931]
   Les prix attendus sont lus dans assets/data/menu.json, jamais écrits ici.
   « Tap » = un clic compté par la fonction tap() ; la saisie au clavier et le défilement ne sont pas des taps. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const BASE = (process.argv[2] || "http://127.0.0.1:8931").replace(/\/$/, "");
const M = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "assets", "data", "menu.json"), "utf8"));
const SECTEURS = M.secteurs.map((s) => s.id);
const P = Object.fromEntries(M.produits.map((p) => [p.id, p]));
const eur = (n) => n.toFixed(2).replace(".", ",") + " €";
const net = (t) => String(t || "").replace(/[  \s]+/g, " ").trim();
const INTERDITS = ["best-seller", "meilleure vente", "le plus commandé", "préféré", "incontournable", "coup de cœur", "populaire", "deux-saveurs", "Carré⁴", "Carré du Mois", "formule", "indicatif"];

let ok = 0;
const echecs = [], mesures = [];
const verifier = (cond, quoi) => { if (cond) ok++; else { echecs.push(quoi); console.log("  ÉCHEC  " + quoi); } };

async function contexte(b, o) {
  o = o || {};
  const w = o.w || 390, h = o.h || 844;
  const ctx = await b.newContext(Object.assign({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900, locale: "fr-FR" }, o.ctx || {}));
  await ctx.addInitScript((s) => {
    try {
      localStorage.setItem("ocadre-cookies-ok", "1");
      if (s && !sessionStorage.getItem("fumee")) { localStorage.setItem("ocadre-commande-v7", JSON.stringify({ v: 7, secteur: s, mode: "livraison", lignes: [] })); sessionStorage.setItem("fumee", "1"); }
    } catch (e) {}
  }, o.secteur === undefined ? "forbach" : o.secteur);
  const p = await ctx.newPage();
  p.erreurs = []; p.dehors = [];
  p.on("pageerror", (e) => p.erreurs.push("pageerror " + e.message));
  p.on("console", (m) => { if (m.type() === "error") p.erreurs.push("console " + m.text()); });
  p.on("request", (r) => { const u = r.url(); if (!u.startsWith(BASE) && !/fonts\.(googleapis|gstatic)\.com/.test(u) && !u.startsWith("data:")) p.dehors.push(u); });
  p.taps = 0;
  p.tap = async (sel) => { const l = typeof sel === "string" ? p.locator(sel).locator("visible=true").first() : sel; await l.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await l.click(); p.taps++; await p.waitForTimeout(90); /* le changement de vue suit hashchange, asynchrone */ /* défilement instantané : le site défile en douceur, ce qui trompe le test de cible */ };
  p.ouvrir = async (hash) => {
    await p.goto(BASE + "/carte.html" + (hash || ""));
    if (o.js !== false) await p.waitForFunction(() => document.documentElement.classList.contains("ct-pret"));
    p.taps = 0;
  };
  p.nombre = () => p.evaluate(() => window.OCadre.commande.panier().nombre);
  return p;
}
/* le prix est-il écrit dans un élément visible, à au plus un écran de défilement ? */
const prixVisible = (p, sel, prix) => p.evaluate(({ sel, prix }) => {
  const net = (t) => t.replace(/[  \s]+/g, " ");
  return Array.from(document.querySelectorAll(sel)).some((el) => el.offsetParent !== null && net(el.innerText).includes(prix) && el.getBoundingClientRect().top < 2 * innerHeight);
}, { sel, prix });
const ligne = (id) => `.ct-l[data-id="${id}"] a.ct-l__a`;
const AJOUTER = ".ct-action [data-ajouter]";

async function personas(b, s) {
  const prix = (id, f) => eur(P[id].prix[s][f]);
  const note = (nom, tp, tt, maxP, maxT) => {
    mesures.push(`${s.padEnd(11)} ${nom.padEnd(34)} prix ${tp} (max ${maxP}) · ticket ${tt} (max ${maxT})`);
    verifier(tp <= maxP && tt <= maxT, `${s} ${nom} : ${tp}/${tt} taps, plafond ${maxP}/${maxT}`);
  };
  const p = await contexte(b, { secteur: s });
  let tp, n0;

  /* 1 le pressé : n° 2 en 29 cm */
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-barre [data-b="carte"]');
  verifier(await prixVisible(p, '.ct-l[data-id="pizza-02-reine"]', prix("pizza-02-reine", "29")), `${s} pressé : prix de la n° 2 visible`); tp = p.taps;
  await p.tap(ligne("pizza-02-reine")); await p.tap(AJOUTER);
  verifier(await p.nombre() === n0 + 1, `${s} pressé : ligne au ticket`);
  note("1 pressé (n° 2, 29 cm)", tp, p.taps, 1, 3);

  /* 2 le nouveau : n° 30 par Découvrir */
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-case[data-envie="decouvrir"]');
  verifier(await prixVisible(p, '.ct-l[data-id="pizza-30-o-cadre"]', prix("pizza-30-o-cadre", "29")), `${s} nouveau : prix de la n° 30 visible`); tp = p.taps;
  await p.tap(ligne("pizza-30-o-cadre")); await p.tap(AJOUTER);
  verifier(await p.nombre() === n0 + 1, `${s} nouveau : ligne au ticket`);
  note("2 nouveau (n° 30)", tp, p.taps, 1, 3);

  /* 3 le groupe : n° 17 en 40x60 par Généreux */
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-case[data-envie="genereux"]');
  verifier(await prixVisible(p, '.ct-l[data-id="pizza-17-dynamite"]', prix("pizza-17-dynamite", "40x60")), `${s} groupe : prix 40x60 de la n° 17 visible`); tp = p.taps;
  await p.tap(ligne("pizza-17-dynamite")); await p.tap('.ct-taille:has(input[value="40x60"])'); await p.tap(AJOUTER);
  let l = await p.evaluate(() => window.OCadre.commande.panier().lignes.slice(-1)[0]);
  verifier(await p.nombre() === n0 + 1 && l.format === "40x60" && Math.abs(l.unitaire - P["pizza-17-dynamite"].prix[s]["40x60"]) < 0.001, `${s} groupe : n° 17 en 40x60 au ticket, au prix de menu.json`);
  note("3 groupe (n° 17, 40x60)", tp, p.taps, 1, 4);

  /* 4 sans viande ni poisson : n° 9, par le raccourci de l'entrée, puis par Toute la carte + filtre */
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-rac[href*="f=svp"]');
  verifier(await prixVisible(p, '#carte .ct-l[data-id="pizza-09-vegetarienne"]', prix("pizza-09-vegetarienne", "29")), `${s} svp raccourci : prix de la n° 9 visible`); tp = p.taps;
  const visibles = await p.evaluate(() => Array.from(document.querySelectorAll("#carte .ct-liste > .ct-l[data-id]")).filter((x) => x.offsetParent).map((x) => x.dataset.id));
  verifier(visibles.length > 0 && visibles.every((id) => P[id].sans_viande_ni_poisson), `${s} filtre svp : seulement des produits marqués (${visibles.length})`);
  await p.tap('#carte ' + ligne("pizza-09-vegetarienne")); await p.tap(AJOUTER);
  verifier(await p.nombre() === n0 + 1, `${s} svp raccourci : ligne au ticket`);
  note("4a sans viande ni poisson, raccourci", tp, p.taps, 1, 3);
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-barre [data-b="carte"]'); await p.tap('.ct-coche:has(input[value="svp"])');
  verifier(await prixVisible(p, '#carte .ct-l[data-id="pizza-09-vegetarienne"]', prix("pizza-09-vegetarienne", "29")), `${s} svp filtre : prix de la n° 9 visible`); tp = p.taps;
  verifier(/f=svp/.test(await p.evaluate(() => location.hash)), `${s} svp filtre : écrit dans le hachage`);
  await p.tap('#carte ' + ligne("pizza-09-vegetarienne")); await p.tap(AJOUTER);
  verifier(await p.nombre() === n0 + 1, `${s} svp filtre : ligne au ticket`);
  note("4b sans viande ni poisson, filtre", tp, p.taps, 2, 4);

  /* 5 le budget : n° 1, premier niveau de prix, en tête de Toute la carte ; tri par prix disponible */
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-barre [data-b="carte"]');
  verifier(await prixVisible(p, '.ct-l[data-id="pizza-01-napolitaine"]', prix("pizza-01-napolitaine", "29")), `${s} budget : prix de la n° 1 visible`); tp = p.taps;
  const mini = Math.min(...M.produits.filter((x) => x.cat === "pizzas" && x.prix[s]).map((x) => Math.min(...Object.values(x.prix[s]))));
  verifier(P["pizza-01-napolitaine"].prix[s]["29"] === mini, `${s} budget : la n° 1 est au premier niveau de prix`);
  await p.tap(ligne("pizza-01-napolitaine")); await p.tap(AJOUTER);
  verifier(await p.nombre() === n0 + 1, `${s} budget : ligne au ticket`);
  note("5 budget (n° 1)", tp, p.taps, 1, 3);
  await p.ouvrir("#/carte?tri=prix");
  const ordrePrix = await p.evaluate(() => Array.from(document.querySelectorAll("#carte-pizzas .ct-l[data-id]")).filter((x) => x.offsetParent).map((x) => x.dataset.id));
  const mins = ordrePrix.map((id) => Math.min(...Object.values(P[id].prix[s])));
  verifier(mins.every((v, i) => !i || mins[i - 1] <= v) && ordrePrix.length === M.produits.filter((x) => x.cat === "pizzas" && x.prix[s]).length, `${s} tri par prix : pizzas en ordre croissant, toutes présentes`);

  /* 6 l'habitué : la 17 en 40 cm, par le numéro */
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-barre [data-b="numero"]');
  await p.keyboard.type("17");
  verifier(await prixVisible(p, ".ct-apercu", prix("pizza-17-dynamite", "40")), `${s} habitué : aperçu du n° 17 avec le prix du 40 cm`); tp = p.taps;
  await p.tap('.ct-apercu a.ct-taille[href*="t=40"]:not([href*="40x60"])'); await p.tap(AJOUTER);
  l = await p.evaluate(() => window.OCadre.commande.panier().lignes.slice(-1)[0]);
  verifier(await p.nombre() === n0 + 1 && l.format === "40" && l.id === "pizza-17-dynamite", `${s} habitué : n° 17 en 40 cm au ticket`);
  note("6 habitué (17 en 40 cm) + saisie", tp, p.taps, 1, 3);
  const apercu = async (t) => { await p.ouvrir("#/numero"); await p.fill("#numero-champ", t); return net(await p.locator(".ct-apercu").innerText()); };
  const n27 = M.produits.find((x) => x.numero === 27 && x.cat === "pizzas" && x.prix[s]);
  verifier((await apercu("27")).includes("n° 27 " + n27.nom), `${s} numéro 27 : ${n27.nom}`);
  const a35 = await apercu("35");
  verifier(a35.includes(prix("pizza-35-kansas", "29")) && await p.locator(".ct-apercu .ct-taille").count() === 1, `${s} numéro 35 : une seule taille`);
  verifier(/La carte va de 1 à 35/.test(await apercu("36")), `${s} numéro 36 : message`);
  verifier(/La carte va de 1 à 35/.test(await apercu("0")), `${s} numéro 0 : message`);

  /* compositeur de la n° 29 : 6 taps, prix visible dès le premier */
  await p.ouvrir(); n0 = await p.nombre();
  await p.tap('.ct-case[data-envie="composer"]');
  verifier(await prixVisible(p, ".ct-action, .ct-tailles", prix("pizza-29-speciale", "29")), `${s} composer : prix de la n° 29 visible au 1er tap`);
  verifier(await p.locator(AJOUTER).getAttribute("aria-disabled") === "true", `${s} composer : ajout inactif tant qu'il manque des ingrédients`);
  const ings = await p.evaluate(() => Array.from(document.querySelectorAll("[data-ing]")).map((x) => x.dataset.ing));
  for (const i of ings.slice(0, 4)) await p.tap(`[data-ing="${i}"]`);
  verifier(await p.locator('[data-ing][aria-disabled="true"]').count() === ings.length - 4, `${s} composer : à quatre, les autres puces sont inactives`);
  await p.tap(AJOUTER);
  l = await p.evaluate(() => window.OCadre.commande.panier().lignes.slice(-1)[0]);
  verifier(await p.nombre() === n0 + 1 && l.type === "speciale" && l.selection.ingredients.length === 4 && Math.abs(l.unitaire - P["pizza-29-speciale"].prix[s]["29"]) < 0.001, `${s} composer : n° 29 au ticket, prix inchangé par les ingrédients`);
  mesures.push(`${s.padEnd(11)} ${"composer la n° 29".padEnd(34)} ticket ${p.taps} (max 6)`);
  verifier(p.taps <= 6, `${s} composer : ${p.taps} taps, plafond 6`);

  /* pâtes : Toute la carte → Composer mes pâtes → 4 choix → Ajouter ; total = prix() */
  await p.ouvrir("#/carte"); n0 = await p.nombre();
  await p.tap('#carte-pates a[href="#/pates"]');
  const base = M.pates.bases[0], forme = base.choix[s][1].nom, sauce = M.pates.sauces.find((x) => x.disponible[s] && x.supplement > 0), from = M.pates.fromages.choix;
  await p.tap(`.ct-opt:has(input[name="choix"][value="${forme}"])`);
  await p.tap(`.ct-opt:has(input[name="sauce"][value="${sauce.id}"])`);
  await p.tap(`.ct-opt:has(input[name="fromage"][value="${from[0]}"])`);
  await p.tap(`.ct-opt:has(input[name="fromage"][value="${from[1]}"])`);
  const sel = { type: "pates", base: base.id, choix: forme, sauce: sauce.id, fromages: [from[0], from[1]] };
  const devis = await p.evaluate((x) => window.OCadre.commande.prix(x), sel);
  verifier(devis.ok && net(await p.locator(".ct-action__total b").innerText()) === eur(devis.unitaire), `${s} pâtes : total affiché = prix() (${devis.ok ? eur(devis.unitaire) : "devis refusé"})`);
  await p.tap(AJOUTER);
  verifier(await p.nombre() === n0 + 1, `${s} pâtes : ligne au ticket (${p.taps} taps depuis Toute la carte)`);

  /* ticket : les lignes ajoutées, sous-total de l'API, lien vers commander.html, rien d'envoyé */
  await p.ouvrir("#/ticket");
  const panier = await p.evaluate(() => window.OCadre.commande.panier());
  verifier(await p.locator(".ct-tk").count() === panier.lignes.length && net(await p.locator(".ct-tk-total").innerText()).includes(eur(panier.sous_total)), `${s} ticket : ${panier.lignes.length} lignes et sous-total de l'API`);
  verifier(await p.locator('.ct-tk-actes a[href="commander.html"]').count() === 1, `${s} ticket : lien vers commander.html`);
  const tel = M.secteurs.find((x) => x.id === s).tel_lien;
  verifier(await p.locator(`.ct-barre [data-b="appel"]`).locator("visible=true").getAttribute("href") === "tel:" + tel, `${s} barre : Appeler compose le numéro du secteur`);
  verifier(p.erreurs.length === 0, `${s} personas : aucune erreur console (${p.erreurs.join(" | ")})`);
  verifier(p.dehors.length === 0, `${s} personas : aucune requête hors du site (${p.dehors.join(" | ")})`);
  await p.context().close();
}

/* vérité : chaque produit disponible a sa ligne et ses prix de menu.json ; rien d'indisponible ; marques justes */
async function verite(b, s) {
  const p = await contexte(b, { secteur: s });
  await p.ouvrir("#/carte");
  const lignes = await p.evaluate(() => Array.from(document.querySelectorAll("#carte .ct-liste > .ct-l[data-id]")).filter((x) => x.offsetParent).map((x) => ({
    id: x.dataset.id, texte: x.innerText, etoile: !!Array.from(x.querySelectorAll(".ct-m--e")).find((m) => m.offsetParent), piment: !!Array.from(x.querySelectorAll(".ct-m--p")).find((m) => m.offsetParent),
    svp: !!Array.from(x.querySelectorAll(".ct-l__svp")).find((m) => m.offsetParent)
  })));
  const attendus = M.produits.filter((x) => x.prix[s] && !(M.categories.find((c) => c.id === x.cat) || {}).compose);
  const vus = new Set(lignes.map((x) => x.id));
  verifier(attendus.every((x) => vus.has(x.id)), `${s} vérité : chaque produit disponible a sa ligne (manquent : ${attendus.filter((x) => !vus.has(x.id)).map((x) => x.id).join(", ") || "aucun"})`);
  verifier(lignes.every((x) => P[x.id] && P[x.id].prix[s]), `${s} vérité : aucun produit indisponible affiché`);
  let prixFaux = [], marquesFausses = [], nPrix = 0;
  lignes.forEach((x) => {
    const pr = P[x.id], t = net(x.texte);
    if (!pr || !pr.prix[s]) return;
    Object.values(pr.prix[s]).forEach((v) => { nPrix++; if (!t.includes(eur(v))) prixFaux.push(x.id + " " + eur(v)); });
    const dits = (t.match(/\d+,\d\d €/g) || []), vrais = Object.values(pr.prix[s]).map(eur);
    dits.forEach((d) => { if (!vrais.includes(d)) prixFaux.push(x.id + " affiche " + d); });
    if (x.etoile !== !!(pr.halal && pr.halal[s])) marquesFausses.push(x.id + " étoile");
    if (x.piment !== !!(pr.piment && pr.piment[s])) marquesFausses.push(x.id + " piment");
    if (x.svp !== !!pr.sans_viande_ni_poisson) marquesFausses.push(x.id + " svp");
  });
  verifier(prixFaux.length === 0, `${s} vérité : ${nPrix} prix affichés = menu.json (${prixFaux.slice(0, 5).join(" ; ")})`);
  verifier(marquesFausses.length === 0, `${s} vérité : étoile, piment, sans viande ni poisson conformes (${marquesFausses.slice(0, 6).join(" ; ")})`);
  const oc = lignes.find((x) => /salade-o-?cadre/.test(x.id));
  verifier(oc && !oc.etoile, `${s} vérité : la salade O’Cadre n'a pas d'étoile`);
  /* sauces des pâtes du secteur */
  const sauces = await p.evaluate(() => Array.from(document.querySelectorAll("#carte-pates [data-sauce]")).filter((x) => x.offsetParent).map((x) => ({ id: x.dataset.sauce, t: x.innerText })));
  const sAtt = M.pates.sauces.filter((x) => x.disponible[s]);
  verifier(sauces.length === sAtt.length && sAtt.every((x) => { const v = sauces.find((y) => y.id === x.id); return v && (!x.supplement || net(v.t).includes(eur(x.supplement))); }), `${s} vérité : ${sAtt.length} sauces et leurs suppléments`);
  /* toutes les vues statiques : mots interdits, concepts */
  const html = await p.evaluate(() => document.documentElement.outerHTML.toLowerCase());
  const trouves = INTERDITS.filter((mot) => html.includes(mot.toLowerCase()));
  verifier(trouves.length === 0, `${s} vérité : aucun mot interdit ni concept dans la page (${trouves.join(", ")})`);
  /* cases du plateau : nombre de recettes et « dès » calculés pour le secteur */
  for (const it of M.editorial.intentions) {
    const ids = (it.produits || []).map((x) => x.id || x).filter((id) => P[id] && P[id].prix[s]);
    if (!ids.length) continue;
    const pied = net(await p.evaluate((id) => { const el = document.querySelector(`.ct-case[data-envie="${id}"] .ct-case__pied`); if (!el) return ""; const vis = Array.from(el.querySelectorAll("[data-s]")).find((x) => getComputedStyle(x).display !== "none"); return (vis || el).textContent; }, it.id));
    const min = eur(Math.min(...ids.map((id) => Math.min(...Object.values(P[id].prix[s])))));
    if (it.id !== "composer") verifier(pied.includes(min), `${s} plateau « ${it.titre || it.id} » : dès ${min} (écrit : ${pied})`);
  }
  await p.context().close();
}

/* largeurs : pas de débordement, cibles ≥ 44 px, un seul h1 */
async function largeurs(b) {
  const vues = ["#/", "#/envie/genereux", "#/envie/releve", "#/collection/classiques", "#/collection/atelier", "#/carte", "#/carte?f=epice", "#/p/pizza-17-dynamite", "#/p/pizza-35-kansas", "#/p/salade-oceane", "#/composer", "#/pates", "#/numero", "#/ticket"];
  for (const w of [320, 360, 390, 768, 1024, 1440, 1920]) {
    for (const s of SECTEURS) {
      const p = await contexte(b, { secteur: s, w, h: w < 900 ? 844 : 900 });
      await p.ouvrir();
      await p.evaluate(() => { const a = window.OCadre.commande; a.ajouter({ type: "produit", id: "pizza-17-dynamite", format: "40", pate: "calzone", supplements: [{ ingredient: "champignons" }] }, 2); });
      const pb = [];
      for (const v of vues) {
        await p.evaluate((h) => { location.hash = h; }, v);
        await p.waitForTimeout(60);
        if (v === "#/numero") await p.keyboard.type("17");
        const r = await p.evaluate(() => {
          const d = document.documentElement, petits = [];
          document.querySelectorAll("main a, main button, main input, main label.ct-coche, main label.ct-opt, main label.ct-taille, main summary, .ct-barre a, .ct-secteur label, .ct-secteur button").forEach((el) => {
            if (el.offsetParent === null && getComputedStyle(el).position !== "fixed") return;
            if (el.matches("input") && el.type !== "text" && el.type !== "search") return;
            if (el.closest("p, li") && el.closest("p, li") !== el && getComputedStyle(el).display === "inline") return; /* lien dans une phrase */
            const b = el.getBoundingClientRect();
            if (b.width === 0 || b.height === 0) return;
            if (b.width < 43.5 || b.height < 43.5) petits.push((el.className || el.tagName) + " " + Math.round(b.width) + "×" + Math.round(b.height) + " « " + el.textContent.trim().slice(0, 24) + " »");
          });
          return { deborde: d.scrollWidth > d.clientWidth ? d.scrollWidth + ">" + d.clientWidth : "", petits: petits.slice(0, 4), h1: document.querySelectorAll("h1").length };
        });
        if (r.deborde) pb.push(v + " déborde " + r.deborde);
        if (r.petits.length) pb.push(v + " cibles < 44 : " + r.petits.join(" ; "));
        if (r.h1 !== 1) pb.push(v + " h1 × " + r.h1);
      }
      verifier(pb.length === 0 && p.erreurs.length === 0, `${w} px ${s} : ni débordement, ni cible < 44 px, un h1, console propre (${pb.concat(p.erreurs).slice(0, 4).join(" | ")})`);
      await p.context().close();
    }
  }
}

async function divers(b) {
  /* première visite : l'ajout pose la question du restaurant, puis ajoute */
  let p = await contexte(b, { secteur: null });
  await p.ouvrir();
  verifier(await p.evaluate(() => window.OCadre.commande.secteur()) === null && /Votre restaurant/.test(await p.locator("#secteur-dit").textContent()), "première visite : aucun secteur, la question est posée dans le bandeau");
  await p.tap('.ct-barre [data-b="carte"]'); await p.tap(ligne("pizza-02-reine")); await p.tap(AJOUTER);
  verifier(/Pour quel restaurant/.test(await p.locator(".ct-action__msg").innerText()) && await p.nombre() === 0, "première visite : « Pour quel restaurant ? » avant l'ajout");
  await p.tap('.ct-action [data-sec="merlebach"]');
  await p.waitForFunction(() => window.OCadre.commande.panier().nombre === 1);
  const pa = await p.evaluate(() => window.OCadre.commande.panier());
  verifier(pa.secteur === "merlebach" && pa.lignes[0].id === "pizza-02-reine" && p.taps === 4, `première visite : ajout rejoué après le choix (${p.taps} taps = 3 + 1)`);
  /* changement de secteur : n° 27 absent du nouveau secteur */
  await p.ouvrir("#/p/pizza-27-sucuk");
  await p.evaluate(() => window.OCadre.commande.vider());
  await p.tap(".ct-secteur__changer"); await p.tap('label[for="sec-forbach"]');
  await p.waitForFunction(() => window.OCadre.commande.secteur() === "forbach");
  verifier(/n’est pas sur la carte de Forbach/.test(await p.locator("#vue").innerText()) && /Carbo/.test(await p.locator("#vue").innerText()), "n° 27 Sucuk à Forbach : la vue dit pourquoi et propose la Carbo");
  verifier(p.erreurs.length === 0, "première visite : console propre (" + p.erreurs.join(" | ") + ")");
  await p.context().close();

  /* arrivées directes depuis l'accueil, sans secteur choisi */
  p = await contexte(b, { secteur: null });
  for (const h of ["#/envie/classique", "#/envie/decouvrir", "#/envie/genereux", "#/envie/releve", "#/composer", "#/carte", "#carte", "#envie-genereux", "#p-pizza-17-dynamite"]) {
    await p.ouvrir(h);
    const vis = await p.evaluate(() => { const h2 = Array.from(document.querySelectorAll("main h2")).find((x) => x.offsetParent); return h2 ? h2.textContent : ""; });
    verifier(!!vis && await p.evaluate(() => location.hash.startsWith("#/")), `arrivée directe ${h} : une vue (« ${vis} »)`);
  }
  verifier(p.erreurs.length === 0, "arrivées directes : console propre");
  await p.context().close();

  /* recherche : sans accent ni casse, numéro exact en tête, aucun résultat, moins de 50 ms */
  p = await contexte(b, {});
  await p.ouvrir("#/carte");
  const chercher = async (t) => { await p.fill("#carte-q", t); return p.evaluate(() => Array.from(document.querySelectorAll("#carte .ct-liste > .ct-l[data-id]")).filter((x) => x.offsetParent).map((x) => x.dataset.id)); };
  let r = await chercher("CHEVRE");
  const att = M.produits.filter((x) => x.prix.forbach && /ch[eè]vre/i.test((x.nom || "") + " " + (x.composition || ""))).map((x) => x.id);
  verifier(att.every((id) => r.includes(id)) && r.length >= att.length, `recherche « CHEVRE » : ${r.length} plats, dont les ${att.length} attendus`);
  r = await chercher("17");
  verifier(r[0] === "pizza-17-dynamite", "recherche « 17 » : la n° 17 en tête");
  r = await chercher("zzzz");
  verifier(r.length === 0 && /Aucun plat ne correspond/.test(await p.locator("#carte-vide").innerText()), "recherche sans résultat : message et bouton");
  await p.tap("#carte-vide [data-tout]");
  r = await chercher("");
  verifier(r.length === M.produits.filter((x) => x.prix.forbach).length, "recherche effacée : toutes les lignes reviennent (" + r.length + ")");
  const ms = await p.evaluate(() => { const i = document.querySelector("#carte-q"); const t = performance.now(); for (const q of ["j", "ja", "jam", "jamb", ""]) { i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); } return (performance.now() - t) / 5; });
  verifier(ms < 50, `recherche : ${ms.toFixed(1)} ms par frappe`);
  /* épicé sans pizza à Betting */
  await p.context().close();
  p = await contexte(b, { secteur: "merlebach" });
  await p.ouvrir("#/carte?f=epice");
  verifier(/Arrabbiata/.test(await p.locator("#carte").innerText()), "Betting, filtre Épicé : la sauce Arrabbiata ressort");
  await p.context().close();

  /* clavier seul : entrée → Généreux → fiche → taille → Ajouter → ticket */
  p = await contexte(b, { w: 1440, h: 900 });
  await p.ouvrir();
  const focusSur = async (sel) => { for (let i = 0; i < 120; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((s) => !!document.activeElement && document.activeElement.matches(s), sel)) return true; } return false; };
  const anneau = () => p.evaluate(() => { const c = getComputedStyle(document.activeElement); const l = document.activeElement.matches("input[type=radio]") ? getComputedStyle(document.activeElement.nextElementSibling) : c; return l.outlineStyle !== "none" && parseFloat(l.outlineWidth) > 0 || l.boxShadow !== "none"; });
  let fx = await focusSur('.ct-case[data-envie="genereux"]'); fx = fx && await anneau(); await p.keyboard.press("Enter");
  fx = fx && await focusSur('#envie-genereux .ct-l[data-id="pizza-17-dynamite"] a'); fx = fx && await anneau(); await p.keyboard.press("Enter");
  await p.waitForSelector(".ct-fiche");
  fx = fx && await focusSur('input[name="format"]'); fx = fx && await anneau(); await p.keyboard.press("ArrowRight");
  fx = fx && await focusSur(AJOUTER); fx = fx && await anneau(); await p.keyboard.press("Enter");
  /* après l'ajout, la barre devient la confirmation et le focus est posé sur « Voir le ticket » */
  fx = fx && await p.evaluate(() => document.activeElement.matches('.ct-action__fait a[href="#/ticket"]')); fx = fx && await anneau(); await p.keyboard.press("Enter");
  await p.waitForSelector(".ct-ticket");
  const lk = await p.evaluate(() => window.OCadre.commande.panier().lignes[0]);
  verifier(fx && lk && lk.id === "pizza-17-dynamite" && lk.format === "40", "clavier seul : entrée → Généreux → fiche → 40 cm → Ajouter → ticket, focus visible");
  await p.context().close();

  /* CLS au chargement, 390 et 1440 ; LCP texte ; images du premier écran téléphone */
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    for (const hash of ["", "#/carte", "#/p/pizza-17-dynamite"]) {
      p = await contexte(b, { w, h });
      await p.addInitScript(() => { window.__cls = 0; window.__lcp = ""; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true }); new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__lcp = e.element ? e.element.tagName : e.url; })).observe({ type: "largest-contentful-paint", buffered: true }); });
      await p.ouvrir(hash);
      await p.waitForTimeout(900);
      const m = await p.evaluate(() => ({ cls: window.__cls, lcp: window.__lcp, imgs: Array.from(document.images).filter((i) => i.offsetParent && i.getBoundingClientRect().top < innerHeight && !i.closest(".capsule")).length }));
      verifier(m.cls < 0.05, `CLS ${w} px ${hash || "#/"} : ${m.cls.toFixed(4)}`);
      if (!hash && w === 390) verifier(m.lcp !== "IMG", `LCP ${w} px : ${m.lcp} (du texte)`);
      if (!hash && w !== 390) mesures.push(`LCP ${w} px, entrée : ${m.lcp}` + (m.lcp === "IMG" ? " (le carré filaire de décor, écart connu à la cible « LCP = texte » du § 17)" : ""));
      if (!hash && w === 390) verifier(m.imgs === 0, `premier écran téléphone : ${m.imgs} image hors logo`);
      await p.context().close();
    }
  }

  /* mouvement réduit : aucune animation en cours après une action, rien de caché */
  p = await contexte(b, { ctx: { reducedMotion: "reduce" } });
  await p.ouvrir();
  await p.tap('.ct-case[data-envie="genereux"]');
  let anim = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  await p.tap(ligne("pizza-17-dynamite"));
  anim += await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  const caches = await p.evaluate(() => Array.from(document.querySelectorAll("main *:not(input)")).filter((el) => el.offsetParent && parseFloat(getComputedStyle(el).opacity) < 0.99).length);
  verifier(anim === 0 && caches === 0, `mouvement réduit : ${anim} animation en cours, ${caches} élément translucide`);
  await p.context().close();

  /* moteur en échec : la carte statique reste entière */
  p = await contexte(b, {});
  await p.route("**/assets/data/menu.json", (r) => r.abort());
  await p.goto(BASE + "/carte.html");
  await p.waitForFunction(() => document.documentElement.classList.contains("ct-statique"), null, { timeout: 8000 }).catch(() => {});
  const st = await p.evaluate(() => ({ stat: document.documentElement.classList.contains("ct-statique"), n: Array.from(document.querySelectorAll("#carte-pizzas .ct-l[data-id]")).filter((x) => x.offsetParent).length }));
  verifier(st.stat && st.n === 35, `menu.json injoignable : carte statique entière (${st.n} pizzas visibles)`);
  await p.context().close();
}

/* sans JavaScript : les 35 numéros et leurs prix, les radios changent de carte, aucun bouton mort */
async function sansJS(b) {
  const p = await contexte(b, { js: false, ctx: { javaScriptEnabled: false } });
  await p.ouvrir();
  for (const s of SECTEURS) {
    await p.locator(`label[for="sec-${s}"]`).first().click();
    const etat = await p.locator("#carte-pizzas .ct-liste > .ct-l[data-id]").evaluateAll((els) => els.filter((x) => x.offsetParent).map((x) => ({ id: x.dataset.id, t: x.innerText })));
    const att = M.produits.filter((x) => x.cat === "pizzas" && x.prix[s]);
    const faux = att.filter((x) => { const l = etat.find((y) => y.id === x.id); return !l || !Object.values(x.prix[s]).every((v) => net(l.t).includes(eur(v))); });
    verifier(etat.length === 35 && faux.length === 0, `sans JS, ${s} : 35 numéros et leurs prix (${faux.map((x) => x.id).join(", ")})`);
    const l3 = etat.find((y) => y.id === "pizza-03-sicilienne");
    verifier(l3 && net(l3.t).includes(eur(P["pizza-03-sicilienne"].prix[s]["40x60"])), `sans JS, ${s} : n° 3 en 40x60 à ${eur(P["pizza-03-sicilienne"].prix[s]["40x60"])}`);
    const tout = await p.locator("#carte .ct-liste > .ct-l[data-id]").evaluateAll((els) => els.filter((x) => x.offsetParent).length);
    verifier(tout === M.produits.filter((x) => x.prix[s] && !(M.categories.find((c) => c.id === x.cat) || {}).compose).length, `sans JS, ${s} : toutes les lignes de la carte (${tout})`);
  }
  const morts = await p.evaluate(() => Array.from(document.querySelectorAll("main button, main input:not(.ct-radio), main form, .ct-barre .js-seul, main a[href^='#/']")).filter((x) => x.offsetParent !== null || (getComputedStyle(x).position === "fixed" && getComputedStyle(x).display !== "none")).map((x) => x.className || x.tagName));
  verifier(morts.length === 0, `sans JS : aucun bouton, champ ni route morte visible (${morts.slice(0, 5).join(", ")})`);
  const ancres = await p.evaluate(() => Array.from(document.querySelectorAll("main a[href^='#']")).filter((a) => a.offsetParent && !document.getElementById(a.getAttribute("href").slice(1))).map((a) => a.getAttribute("href")));
  verifier(ancres.length === 0, `sans JS : chaque ancre visible a sa cible (${ancres.slice(0, 5).join(", ")})`);
  verifier(await p.locator("h1").count() === 1 && await p.evaluate(() => document.documentElement.lang) === "fr", "sans JS : un h1, lang=fr");
  verifier(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), "sans JS : pas de débordement à 390 px");
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  const seul = process.argv[3];
  for (const s of SECTEURS) { if (!seul || seul === "personas") await personas(b, s); if (!seul || seul === "verite") await verite(b, s); }
  if (!seul || seul === "divers") await divers(b);
  if (!seul || seul === "sansjs") await sansJS(b);
  if (!seul || seul === "largeurs") await largeurs(b);
  await b.close();
  console.log("\nTaps mesurés (390 × 844) :\n" + mesures.join("\n"));
  console.log(`\n${ok} contrôles réussis, ${echecs.length} échec(s).`);
  echecs.forEach((x) => console.log(" - " + x));
  process.exit(echecs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
