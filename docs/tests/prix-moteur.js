/* O’Cadre v7 : contrôle unitaire des prix du moteur (assets/js/order.js) contre le relevé des dépliants
   (docs/donnees/catalogue.json, ou le fichier donné en 2e argument).
   Chaque produit, chaque secteur, chaque format ; chaque option de pâte ; chaque supplément par taille ;
   la n° 29 ; toutes les compositions de pâtes fraîches. Comparaison en centimes entiers.
   Usage : serveur local lancé depuis la racine du site, puis
     node docs/tests/prix-moteur.js [http://127.0.0.1:8931] [chemin/catalogue.json] */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8931';
const CAT = JSON.parse(fs.readFileSync(process.argv[3] || path.join(__dirname, '../donnees/catalogue.json'), 'utf8'));

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('page : ' + e.message));
  await p.goto(BASE + '/commander.html', { waitUntil: 'networkidle' });
  const r = await p.evaluate(async (C) => {
    const A = await window.OCadre.commande.pret;
    const S = ['forbach', 'merlebach', 'saint-avold'], ko = [], n = { base: 0, indisponibles: 0, calzone: 0, epaisse: 0, double: 0, supplements: 0, speciale: 0, pates: 0, refus: 0 };
    const c = x => Math.round(x * 100);
    const P = (o, f) => (o == null ? undefined : (f in o ? o[f] : ('unique' in o ? o.unique : undefined)));
    const dev = (sel, s) => A.prix(sel, s);
    const codes = d => d.erreurs.map(e => e.code).join(',');
    const attendu = (quoi, d, cents) => { if (!d.ok || c(d.unitaire) !== cents) ko.push(quoi + ' : attendu ' + cents / 100 + ', moteur ' + (d.ok ? d.unitaire : codes(d))); };
    const refuse = (quoi, d, code) => { n.refus++; if (d.ok || codes(d).indexOf(code) < 0) ko.push(quoi + ' : refus ' + code + ' attendu, moteur ' + (d.ok ? d.unitaire : codes(d))); };
    for (const cp of C.produits) for (const s of S) {
      const px = cp.prix_par_secteur[s], id = cp.id;
      if (!px) { n.indisponibles++; refuse(id + ' ' + s, dev({ type: 'produit', id, format: '29' }, s), 'indisponible_secteur'); if (A.disponible(id, s)) ko.push(id + ' ' + s + ' : dit disponible'); continue; }
      const v = A.vue(id, s), fs = A.formats(id, s).map(f => f.id);
      if (JSON.stringify(fs) !== JSON.stringify(Object.keys(px))) ko.push(id + ' ' + s + ' : formats ' + fs + ' / ' + Object.keys(px));
      const spe = cp.au_choix === true;
      const sel = (f, plus) => Object.assign(spe ? { type: 'speciale', id, format: f, ingredients: A.ingredientsSpeciale(s).slice(0, 4).map(i => i.id) } : { type: 'produit', id, format: f }, v.choix && v.choix.type === 'un' ? { choix: v.choix.valeurs[0] } : {}, plus || {});
      const pizza = cp.categorie === 'pizza', flamm = cp.categorie === 'flamm';
      const impose = ((cp.par_secteur[s] || {}).format_impose || cp.format_impose || []).length > 0;
      for (const f of Object.keys(px)) {
        const q = id + ' ' + s + ' ' + f, base = c(px[f]);
        n.base++; attendu(q, dev(sel(f), s), base);
        if (spe) { n.speciale++; attendu(q + ' autres ingrédients', dev(Object.assign(sel(f), { ingredients: A.ingredientsSpeciale(s).slice(-4).map(i => i.id) }), s), base); }
        if (!pizza && !flamm) { refuse(q + ' calzone', dev(sel(f, { pate: 'calzone' }), s), 'pate_invalide'); continue; }
        /* calzone : éligibilité du produit dans le secteur + prix imprimé pour la taille */
        const RC = C.regles.calzone[s], sc = P(RC.supplement, f), elig = cp.calzone && cp.calzone[s] === true;
        n.calzone++;
        if (elig && sc != null && !impose) attendu(q + ' calzone', dev(sel(f, { pate: 'calzone' }), s), base + c(sc));
        else refuse(q + ' calzone', dev(sel(f, { pate: 'calzone' }), s), 'pate_invalide');
        /* pâte épaisse : même ligne imprimée que le calzone à Betting et Saint-Avold, non imprimée à Forbach ; pizzas seulement */
        const ep = /ÉPAISSE/.test(RC.libelle_supplement || '') ? P(RC.supplement, f) : undefined;
        n.epaisse++;
        if (pizza && !impose && ep != null) attendu(q + ' épaisse', dev(sel(f, { pate: 'epaisse' }), s), base + c(ep));
        else refuse(q + ' épaisse', dev(sel(f, { pate: 'epaisse' }), s), 'pate_invalide');
        /* double pâte fromage : pizzas sans pâte imposée */
        const dp = P(C.regles.double_pate_fromage[s].prix, f);
        n.double++;
        if (pizza && !impose && dp != null) attendu(q + ' double', dev(sel(f, { pate: 'double' }), s), base + c(dp));
        else refuse(q + ' double', dev(sel(f, { pate: 'double' }), s), 'pate_invalide');
        /* suppléments : chaque ingrédient proposé porte le prix imprimé de sa catégorie pour la taille */
        const cats = C.regles.supplements_ingredients[s], poss = A.supplementsPossibles(id, f, s);
        if (!poss.length) ko.push(q + ' : aucun supplément proposé');
        const vues = {};
        for (const o of poss) {
          const cc = cats.filter(x => x.libelle_imprime === o.categorie_imprimee)[0];
          if (!cc || c(cc.prix[f]) !== c(o.prix)) { ko.push(q + ' supplément ' + o.ingredient + ' : ' + o.prix + ' / ' + (cc && cc.prix[f])); continue; }
          if (vues[o.categorie]) continue; /* un devis par catégorie et par taille suffit, le prix de chacun est contrôlé ci-dessus */
          vues[o.categorie] = 1; n.supplements++;
          attendu(q + ' + ' + o.ingredient, dev(sel(f, { supplements: [{ ingredient: o.ingredient }] }), s), base + c(o.prix));
          attendu(q + ' + 4 x ' + o.ingredient, dev(sel(f, { supplements: [1, 2, 3, 4].map(() => ({ ingredient: o.ingredient })) }), s), base + 4 * c(o.prix));
          refuse(q + ' + 5 x ' + o.ingredient, dev(sel(f, { supplements: [1, 2, 3, 4, 5].map(() => ({ ingredient: o.ingredient })) }), s), 'supplements_trop');
        }
      }
    }
    /* pâtes fraîches : toutes les compositions */
    const PF = C.pates_fraiches, FR = PF.fromages;
    for (const s of S) {
      const VP = A.pates(s), grat = ((FR.par_secteur || {})[s] || {}).choix_supplementaires;
      const g = grat && grat[0] ? grat[0].supplement : null;
      for (const ba of PF.bases) {
        const choix = ba.id === 'pates' ? (((ba.par_secteur || {})[s] || {}).formes || ba.formes).map(x => ({ nom: x, supplement: 0 })) : ba.farces;
        const mine = VP.bases.filter(x => x.id === ba.id)[0].choix.map(x => x.nom);
        if (JSON.stringify(mine) !== JSON.stringify(choix.map(x => x.nom))) ko.push('pâtes ' + s + ' ' + ba.id + ' : choix ' + mine);
        for (const ch of choix) for (const sa of PF.sauces) {
          const fro = FR.choix.map(x => x.nom), combos = fro.map(x => [x]).concat([[fro[0], fro[1]], [fro[0], fro[2]], [fro[1], fro[2]]]);
          for (const cb of combos) for (const gr of [false, true]) {
            const sel = { type: 'pates', base: ba.id, choix: ch.nom, sauce: sa.id, fromages: cb, gratine: gr }, q = 'pâtes ' + s + ' ' + ba.id + ' ' + ch.nom + ' ' + sa.id + ' ' + cb.join('+') + (gr ? ' gratiné' : '');
            const d = dev(sel, s);
            n.pates++;
            if (sa.disponible[s] !== true) refuse(q, d, 'sauce_indisponible');
            else if (gr && g == null) refuse(q, d, 'gratine_indisponible');
            else attendu(q, d, c(ba.prix) + c(ch.supplement) + c(sa.supplement) + (cb.length > FR.inclus ? c(FR.deuxieme_fromage_supplement) : 0) + (gr ? c(g) : 0));
          }
        }
      }
    }
    return { ko, n, produits: C.produits.length };
  }, CAT);
  await b.close();
  console.log('produits du catalogue :', r.produits);
  console.log('contrôles :', JSON.stringify(r.n));
  r.ko.concat(errs).slice(0, 60).forEach(x => console.log('ÉCART', x));
  console.log(r.ko.length + errs.length ? (r.ko.length + errs.length) + ' écart(s)' : 'aucun écart');
  process.exit(r.ko.length + errs.length ? 1 : 0);
})();
