#!/usr/bin/env python3
"""Valide assets/data/menu.json (schéma 7) contre docs/donnees/catalogue.json.

Contrôle : chaque produit du catalogue est présent, chaque prix est identique secteur par secteur,
compositions, marques, éligibilité calzone, pâtes fraîches, options, suppléments, barèmes de livraison,
drapeaux, coordonnées inchangées, cohérence de la couche éditoriale.
Sort avec le code 1 à la première série d'écarts. Usage : python3 docs/donnees/valider_menu.py
"""
import json, sys, pathlib

ICI = pathlib.Path(__file__).resolve().parent
SITE = ICI.parent.parent
C = json.loads((ICI / "catalogue.json").read_text(encoding="utf-8"))
M = json.loads((SITE / "assets/data/menu.json").read_text(encoding="utf-8"))
BASE = json.loads((ICI / "reference-inchangee.json").read_text(encoding="utf-8"))
S = ["forbach", "merlebach", "saint-avold"]
err, n = [], {"prix": 0, "produits": 0, "compositions": 0, "marques": 0, "calzone": 0}


def ko(msg):
    err.append(msg)


def eq(a, b, quoi):
    if a != b:
        ko(f"{quoi} : menu={a!r} catalogue={b!r}")


PM = {p["id"]: p for p in M["produits"]}
eq(len(M["produits"]), len(C["produits"]), "nombre de produits")
eq(len(PM), len(M["produits"]), "identifiants uniques")
CATS = {"pizza": "pizzas", "flamm": "flamms", "viande": "viandes", "specialite": "specialites", "salade": "salades",
        "dessert": "desserts", "boisson": "boissons"}
for cp in C["produits"]:
    i = cp["id"]
    mp = PM.get(i)
    if not mp:
        ko(f"produit absent : {i}")
        continue
    n["produits"] += 1
    eq(mp["nom"], cp["nom"], f"{i} nom")
    eq(mp.get("numero"), cp.get("numero"), f"{i} numéro")
    eq(mp["cat"], CATS[cp["categorie"]], f"{i} catégorie")
    for s in S:
        prix_c = cp["prix_par_secteur"][s]
        eq(mp["prix"][s], prix_c, f"{i} prix {s}")
        eq(prix_c is not None, bool(cp["disponible"].get(s)), f"{i} disponibilité {s} (catalogue)")
        if prix_c is None:
            continue
        n["prix"] += len(prix_c)
        # composition résolue
        comp_c = cp["par_secteur"].get(s, {}).get("composition_imprimee", cp["composition_imprimee"])
        comp_m = mp.get("par_secteur", {}).get(s, {}).get("composition", mp["composition"])
        eq(comp_m, comp_c, f"{i} composition {s}")
        n["compositions"] += 1
        g_c = cp["par_secteur"].get(s, {}).get("garnitures", cp.get("garnitures"))
        g_m = mp.get("par_secteur", {}).get(s, {}).get("garnitures", mp.get("garnitures"))
        if g_c:
            eq(g_m, g_c, f"{i} garnitures {s}")
        # marques
        hal_c = bool(cp["marques"]["halal_etoile_verte"].get(s))
        hal_m = bool(mp.get("halal", {}).get(s))
        if cp.get("halal_incoherent_avec_composition"):
            eq(hal_m, False, f"{i} halal non affiché {s}")
            eq(s in mp.get("halal_imprime_non_affiche", []), hal_c, f"{i} halal imprimé non affiché {s}")
        else:
            eq(hal_m, hal_c, f"{i} halal {s}")
        eq(bool(mp.get("piment", {}).get(s)), bool(cp["marques"]["piment"].get(s)), f"{i} piment {s}")
        n["marques"] += 2
        if cp["categorie"] in ("pizza", "flamm"):
            eq(mp["calzone"].get(s), bool(cp["calzone"].get(s)), f"{i} calzone {s}")
            n["calzone"] += 1
    eq(bool(mp.get("sans_viande_ni_poisson")), cp["sans_viande_ni_poisson"] is True, f"{i} sans viande ni poisson")
    for s in S:
        m_c = cp["par_secteur"].get(s, {}).get("mention_imprimee")
        if m_c:
            eq(mp["par_secteur"][s].get("mention"), m_c, f"{i} mention {s}")
for i in PM:
    if i not in {p["id"] for p in C["produits"]}:
        ko(f"produit hors catalogue : {i}")

# éligibilité calzone recoupée avec les règles imprimées
for s in S:
    r = C["regles"]["calzone"][s]
    excl = set(r.get("pizzas_exclues") or r.get("pizzas_sans_triangle"))
    for p in M["produits"]:
        if p["cat"] == "pizzas" and p["prix"][s]:
            eq(p["calzone"][s], p["numero"] not in excl, f"{p['id']} calzone vs règle {s}")

# pâtes fraîches
pf = C["pates_fraiches"]
for b in pf["bases"]:
    mb = [x for x in M["pates"]["bases"] if x["id"] == b["id"]][0]
    eq(mb["prix"], b["prix"], f"pâtes base {b['id']} prix"); n["prix"] += 1
    for s in S:
        if "formes" in b:
            eq([c["nom"] for c in mb["choix"][s]], b.get("par_secteur", {}).get(s, {}).get("formes", b["formes"]), f"formes {s}")
        else:
            eq([(c["nom"], c["supplement"]) for c in mb["choix"][s]], [(f["nom"], f["supplement"]) for f in b["farces"]], f"farces {s}")
            n["prix"] += len(b["farces"])
eq(len(M["pates"]["sauces"]), len(pf["sauces"]), "nombre de sauces")
for sa in pf["sauces"]:
    ms = [x for x in M["pates"]["sauces"] if x["id"] == sa["id"]][0]
    eq(ms["nom"], sa["nom"], f"{sa['id']} nom")
    eq(ms["supplement"], sa["supplement"], f"{sa['id']} supplément"); n["prix"] += 1
    for s in S:
        eq(ms["disponible"][s], bool(sa["disponible"].get(s)), f"{sa['id']} disponible {s}")
        eq(bool(ms.get("halal", {}).get(s)), bool(sa["halal_etoile_verte"].get(s)), f"{sa['id']} halal {s}")
    eq(bool(ms.get("piment")), bool(sa["piment"]), f"{sa['id']} piment")
    eq(ms.get("detail"), sa["detail_imprime"], f"{sa['id']} détail")
fr = M["pates"]["fromages"]
eq(fr["choix"], [f["nom"] for f in pf["fromages"]["choix"]], "fromages")
eq(fr["deuxieme_supplement"], pf["fromages"]["deuxieme_fromage_supplement"], "2e fromage"); n["prix"] += 1
for s in S:
    sup = pf["fromages"]["par_secteur"].get(s, {}).get("choix_supplementaires")
    eq(fr["gratine"]["supplement"][s], sup[0]["supplement"] if sup else None, f"gratiné {s}")

# options et suppléments
R = C["regles"]
for s in S:
    eq(M["options"]["calzone"]["prix"][s], R["calzone"][s]["supplement"], f"calzone prix {s}")
    eq(M["options"]["double_pate"]["prix"][s], R["double_pate_fromage"][s]["prix"], f"double pâte prix {s}")
    eq(M["options"]["pate_epaisse"]["prix"][s], None if s == "forbach" else R["calzone"][s]["supplement"], f"pâte épaisse prix {s}")
    eq([(x["libelle_imprime"], x["prix"]) for x in M["options"]["supplements"]["categories"][s]],
       [(x["libelle_imprime"], x["prix"]) for x in R["supplements_ingredients"][s]], f"suppléments {s}")
    n["prix"] += sum(len(x["prix"]) for x in R["supplements_ingredients"][s]) + len(R["calzone"][s]["supplement"]) + len(R["double_pate_fromage"][s]["prix"])
    ids = {x["id"] for x in M["options"]["supplements"]["categories"][s]}
    for ing in M["ingredients"]:
        if ing["supplement"][s] is not None and ing["supplement"][s] not in ids:
            ko(f"ingrédient {ing['id']} : catégorie de supplément inconnue à {s}")
# livraison imprimée
for s in S:
    eq(M["livraison_imprimee"][s]["paliers"], R["livraison"][s]["paliers"], f"livraison {s}")
eq(M["paiement_imprime"]["moyens"], R["paiement"]["moyens_imprimes"], "paiement")

# drapeaux et exploitation
eq(M["tarifs_valides"], False, "tarifs_valides"); eq(M["livraison_validee"], False, "livraison_validee")
eq(M["commande"], BASE["commande"], "commande (inchangé)"); eq(M["commande"]["sms_commande"], False, "sms_commande")
eq(M["commande"]["endpoint"], "", "endpoint vide")
for sb in BASE["secteurs"]:
    sm = [x for x in M["secteurs"] if x["id"] == sb["id"]][0]
    for k, v in sb.items():
        eq(sm.get(k), v, f"secteur {sb['id']} {k} (inchangé)")
eq(M["concepts"]["actif"], False, "concepts.actif")
for c in M["concepts"]["liste"]:
    eq(c["actif"], False, f"concept {c['id']}")
eq(M["editorial"]["a_l_affiche"]["actif"], False, "à l'affiche éteint")

# couche éditoriale : références et unicité
vus = [i for c in M["editorial"]["collections"] for i in c["produits"]]
eq(sorted(vus), sorted(PM), "collections : chaque produit une fois")
for c in M["editorial"]["collections"]:
    for i in c["produits"]:
        eq(PM.get(i, {}).get("collection"), c["id"], f"{i} collection")
refs = [(f"intention {it['id']}", x["produit"]) for it in M["editorial"]["intentions"] for x in it["produits"]]
refs += [("recommandation", x["produit"]) for x in M["editorial"]["recommandations"]["liste"]]
refs += [("suggestion", i) for sg in M["editorial"]["suggestions"] for i in sg["proposer"]]
refs += [("photo", x["produit"]) for x in M["photos"]["liste"]]
refs += [("voisine", v) for p in M["produits"] for v in p.get("voisines", [])]
refs += [("variation", p["variation_de"]["produit"]) for p in M["produits"] if "variation_de" in p]
for quoi, i in refs:
    if i not in PM:
        ko(f"{quoi} : produit inconnu {i}")
for it in M["editorial"]["intentions"]:
    for s in S:
        dispo = [x for x in it["produits"] if PM.get(x["produit"], {"prix": {s: None}})["prix"][s] and s in x.get("secteurs", S)]
        if not dispo:
            ko(f"intention {it['id']} vide à {s}")
INTERDITS = ["best-seller", "best seller", "meilleure vente", "plus vendu", "plus commandé", "préféré", "incontournable", "coup de cœur", "populaire"]
txt = json.dumps(M["editorial"], ensure_ascii=False).lower()
for mot in INTERDITS:
    if mot in txt:
        ko(f"mot interdit dans la couche éditoriale : {mot}")
eq(bool(PM.get(M["speciale"]["produit"], {}).get("au_choix")), True, "n° 29")

if err:
    print(f"ÉCHEC : {len(err)} écart(s)")
    for e in err[:80]:
        print(" -", e)
    sys.exit(1)
print(f"OK : {n['produits']} produits sur {len(C['produits'])}, {n['prix']} prix identiques, {n['compositions']} compositions, "
      f"{n['marques']} marques, {n['calzone']} éligibilités calzone ; pâtes, options, suppléments, livraison, drapeaux et couche éditoriale conformes.")
