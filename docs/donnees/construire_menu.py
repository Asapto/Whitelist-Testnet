#!/usr/bin/env python3
"""Construit assets/data/menu.json (schéma 7) à partir du catalogue vérifié.

Usage (depuis la racine du site) :
    python3 docs/donnees/construire_menu.py
    python3 docs/donnees/valider_menu.py

Sources :
  - docs/donnees/catalogue.json : relevé des trois dépliants (seule source des faits produits) ;
  - le menu.json du commit « base » : uniquement pour les clés d'exploitation (secteurs, commande, drapeaux).
Aucun prix, aucune composition, aucune marque n'est saisi ici à la main : tout vient du catalogue.
La couche éditoriale (collections, intentions, raisons) est écrite ici ; chaque raison est contrôlée
par une assertion sur les compositions imprimées.
"""
import json, sys, pathlib, collections

ICI = pathlib.Path(__file__).resolve().parent
SITE = ICI.parent.parent
CAT = json.loads((ICI / "catalogue.json").read_text(encoding="utf-8"))
BASE = json.loads((ICI / "reference-inchangee.json").read_text(encoding="utf-8"))
SECTEURS = ["forbach", "merlebach", "saint-avold"]
FAM = CAT["normalisation"]["familles"]
R = CAT["regles"]
P = {p["id"]: p for p in CAT["produits"]}

CAT_ID = {"pizza": "pizzas", "flamm": "flamms", "viande": "viandes", "specialite": "specialites",
          "salade": "salades", "dessert": "desserts", "boisson": "boissons"}


def resolu(p, s, champ):
    """Valeur d'un champ pour un secteur : la surcharge du secteur, sinon la référence."""
    return p["par_secteur"].get(s, {}).get(champ, p.get(champ))


# ---------------------------------------------------------------- produits
def produit(p):
    dispo = [s for s in SECTEURS if p["disponible"].get(s)]
    ref = p["reference_secteur"]
    o = {
        "id": p["id"],
        "cat": CAT_ID[p["categorie"]],
        "nom": p["nom"],
    }
    if p.get("numero") is not None:
        o["numero"] = p["numero"]
    o["composition"] = p["composition_imprimee"]  # texte imprimé (dépliant de référence), peut être null
    o["reference"] = ref
    o["prix"] = {s: p["prix_par_secteur"][s] for s in SECTEURS}  # null = absent du dépliant du secteur
    if p["categorie"] in ("pizza", "flamm"):
        o["base"] = p["base"]
        o["garnitures"] = p["garnitures"]
        o["format_impose"] = p["format_impose"]
        o["calzone"] = {s: bool(p["calzone"].get(s)) for s in dispo}
    elif p.get("garnitures"):
        o["garnitures"] = p["garnitures"]
    if p.get("au_choix"):
        o["au_choix"] = True
    # marques imprimées, secteur par secteur
    hal = {s: bool(p["marques"]["halal_etoile_verte"].get(s)) for s in dispo}
    if p.get("halal_incoherent_avec_composition"):
        o["halal_imprime_non_affiche"] = [s for s in dispo if hal[s]]
        hal = {s: False for s in dispo}
    if any(hal.values()):
        o["halal"] = hal
    pim = {s: bool(p["marques"]["piment"].get(s)) for s in dispo}
    if any(pim.values()):
        o["piment"] = pim
    if p["sans_viande_ni_poisson"] is True:
        o["sans_viande_ni_poisson"] = True
    # surcharges de secteur (hors prix)
    ps = {}
    for s in dispo:
        sur = p["par_secteur"].get(s, {})
        d = {}
        if "composition_imprimee" in sur:
            d["composition"] = sur["composition_imprimee"]
        for k in ("garnitures", "base", "format_impose"):
            if k in sur and sur[k] != p.get(k):
                d[k] = sur[k]
        if "nom_imprime" in sur:
            d["nom_imprime"] = sur["nom_imprime"]
            # le nom affiché dans ce secteur : celui du dépliant, en casse de phrase
            d["nom"] = sur["nom_imprime"][0] + sur["nom_imprime"][1:].lower()
        if "mention_imprimee" in sur:
            d["mention"] = sur["mention_imprimee"]
        if "choix_imprimes" in sur:
            d["choix"] = sur["choix_imprimes"]
        if d:
            ps[s] = d
    if ps:
        o["par_secteur"] = ps
    for k_src, k_dst in (("contenance", "contenance"), ("degre_alcool", "degre_alcool"), ("unite_imprimee", "unite")):
        if p.get(k_src):
            o[k_dst] = p[k_src]
    return o


produits = [produit(p) for p in CAT["produits"]]
PM = {p["id"]: p for p in produits}

# mentions imprimées utiles à la fiche
for p in produits:
    if p["cat"] == "viandes":
        p["mention"] = R["viandes"]
for n in (34, 35):
    pid = [p["id"] for p in produits if p.get("numero") == n][0]
    PM[pid]["mention"] = "Uniquement en 29 cm."

# choix imprimés (ligne de commande) : uniquement ce que le dépliant du secteur imprime
PM["dessert-pizza-nutella"]["choix"] = {
    "forbach": {"libelle": "Fruits", "type": "plusieurs", "valeurs": ["banane", "poire", "ananas"]},
    "merlebach": {"libelle": "Fruits (selon saison)", "type": "plusieurs", "valeurs": ["poire", "banane", "ananas", "pomme", "fraise"]},
    "saint-avold": {"libelle": "Fruits (selon saison)", "type": "plusieurs", "valeurs": ["poire", "banane", "ananas", "pomme", "fraise"]},
}
assert "banane et/ou poire et/ou ananas" in P["dessert-pizza-nutella"]["composition_imprimee"]
assert "poire, banane, ananas, pomme ou fraise" in P["dessert-pizza-nutella"]["par_secteur"]["merlebach"]["composition_imprimee"]
assert P["dessert-tiramisu"]["par_secteur"]["merlebach"]["mention_imprimee"] == "Au choix : nature / nutella / speculos"
PM["dessert-tiramisu"]["choix"] = {"merlebach": {"libelle": "Au choix", "type": "un", "valeurs": ["nature", "nutella", "speculos"]}}
for pid in ("boisson-sodas-33-cl", "boisson-maxi-sodas-1-25-l"):
    ch = {}
    for s in ("merlebach", "saint-avold"):
        ch[s] = {"libelle": "Boisson", "type": "un", "valeurs": P[pid]["par_secteur"][s]["choix_imprimes"]}
        PM[pid]["par_secteur"][s].pop("choix", None)
        if not PM[pid]["par_secteur"][s]:
            del PM[pid]["par_secteur"][s]
    if not PM[pid].get("par_secteur"):
        PM[pid].pop("par_secteur", None)
    PM[pid]["choix"] = ch
    PM[pid]["choix_note"] = {"forbach": "Aucune liste imprimée à Forbach : la boisson se précise au téléphone."}

# ---------------------------------------------------------------- collections (STRATEGIES.md, ch. 7)
def num(n, s="forbach"):
    c = [p for p in CAT["produits"] if p["categorie"] == "pizza" and p["numero"] == n and p["disponible"][s]]
    assert len(c) == 1, (n, s)
    return c[0]["id"]


CHARC = {"salami", "chorizo", "jambon de Parme"}
VIANDES = {"viande hachée", "poulet", "viande de kebab", "merguez", "sucuk (saucisse turque)"}
SIGN = {"pizza-27-carbo", "pizza-30-o-cadre", "pizza-33-poivre", "pizza-34-bacon", "pizza-35-kansas"}


def collection_pizza(p):
    g = set(p["garnitures"])
    if p["id"] in SIGN:
        return "signatures"
    if p.get("au_choix"):
        return "composer"
    if g & CHARC:
        return "gourmandes"
    if g & VIANDES:
        return "intenses"
    if "jambon" in g:
        return "classiques"
    return "mer-jardin"


# règle des Signatures, contrôlée : base ou pâte imprimée différente, ou nom de la maison
for pid in SIGN:
    p = P[pid]
    assert p["base"] != ["sauce tomate", "fromage (base)"] or p["nom"] == "O’Cadre", pid
for p in CAT["produits"]:
    if p["categorie"] == "pizza" and p["id"] not in SIGN:
        assert p["base"] == ["sauce tomate", "fromage (base)"] and p["nom"] != "O’Cadre", p["id"]

COLL_AUTRES = {"flamms": "flamms", "viandes": "atelier", "specialites": "atelier", "salades": "salades",
               "desserts": "desserts", "boissons": "boissons"}
for p in produits:
    p["collection"] = collection_pizza(P[p["id"]]) if p["cat"] == "pizzas" else COLL_AUTRES[p["cat"]]

ORDRE = {
    "signatures": [30, 33, 27, 34, 35],
    "classiques": [2, 1, 6, 8, 12, 20, 19, 15, 13, 11],
    "gourmandes": [7, 10, 18, 23, 17, 24],
    "intenses": [14, 21, 27, 25, 26, 31, 32],
    "mer-jardin": [4, 9, 3, 22, 5, 16, 28],
    "composer": [29],
}


def ids_collection(cid):
    ids = [p["id"] for p in produits if p["collection"] == cid]
    if cid in ORDRE:
        rang = {n: i for i, n in enumerate(ORDRE[cid])}
        assert sorted(PM[i]["numero"] for i in ids) == sorted(ORDRE[cid]), cid
        ids.sort(key=lambda i: rang[PM[i]["numero"]])
    return ids


COLLECTIONS = [
    ("signatures", "carres", "Les Signatures", "Une base ou une pâte à part, et le carré qui porte notre nom.",
     "Base ou pâte imprimée différente de « sauce tomate et fromage », ou nom de la maison."),
    ("classiques", "carres", "Les Classiques", "Autour du jambon : la Reine et ses variantes.",
     "Du jambon dans la composition imprimée ; ni salami, ni chorizo, ni jambon de Parme, ni bœuf haché, poulet, kebab ou merguez."),
    ("gourmandes", "carres", "Les Gourmandes", "Salami, chorizo, jambon de Parme.",
     "Salami, chorizo ou jambon de Parme dans la composition imprimée."),
    ("intenses", "carres", "Les Intenses", "Bœuf haché, poulet, kebab, merguez.",
     "Bœuf haché, poulet, kebab, merguez ou saucisse turque, sans charcuterie."),
    ("mer-jardin", "carres", "Mer & Jardin", "Anchois, thon, saumon, fruits de mer, légumes, fromages.",
     "Ni viande ni charcuterie dans la composition imprimée."),
    ("composer", "carres", "Composer mon carré", "N° 29 : vos 4 ingrédients.", "Recette choisie par le client (n° 29)."),
    ("flamms", "flamms", "Les Flamms", "Base crème fraîche.", "Catégorie imprimée."),
    ("atelier", "atelier", "L’Atelier italien", "Pâtes fabriquées sur place, sauces faites maison.",
     "Pâtes fraîches composées, escalopes, arancina, lasagnes."),
    ("salades", "salades", "Les Salades", "", "Catégorie imprimée."),
    ("desserts", "desserts", "Les Desserts", "Fabriqués sur place.", "Catégorie imprimée."),
    ("boissons", "boissons", "Les Boissons", "", "Catégorie imprimée."),
]
collections_json = []
vus = []
for cid, porte, nom, phrase, regle in COLLECTIONS:
    ids = ids_collection(cid)
    vus += ids
    c = {"id": cid, "porte": porte, "nom": nom, "phrase": phrase, "regle": regle, "produits": ids}
    if cid == "atelier":
        c["bloc_pates"] = True
    collections_json.append(c)
assert sorted(vus) == sorted(PM), "chaque produit a une collection et une seule"
assert len(vus) == 79

# ---------------------------------------------------------------- variations et voisines (calculées)
REINE = set(P["pizza-02-reine"]["garnitures"])
for p in CAT["produits"]:
    if p["categorie"] != "pizza" or p["id"] == "pizza-02-reine":
        continue
    g = p["garnitures"]
    if REINE < set(g) and PM[p["id"]]["collection"] == "classiques":   # écart affiché dans Les Classiques seulement
        PM[p["id"]]["variation_de"] = {"produit": "pizza-02-reine", "ajouts": [x for x in g if x not in REINE]}


def jaccard(a, b):
    a, b = set(a), set(b)
    return len(a & b) / len(a | b) if a | b else 0


pizzas_cat = [p for p in CAT["produits"] if p["categorie"] == "pizza" and not p.get("au_choix")]
for p in pizzas_cat:
    v = sorted(((jaccard(p["garnitures"], q["garnitures"]), -q["numero"], q["id"]) for q in pizzas_cat if q["id"] != p["id"]),
               reverse=True)
    PM[p["id"]]["voisines"] = [i for s, _, i in v[:4] if s >= 0.4]

# une recette « sans viande ni poisson » propose d'abord les autres recettes marquées de même
SVP = [p["id"] for p in produits if p.get("sans_viande_ni_poisson")]
for pid in SVP:
    if PM[pid]["cat"] == "pizzas":
        autres = [x for x in SVP if x != pid]
        PM[pid]["voisines"] = autres + [x for x in PM[pid].get("voisines", []) if x not in autres]

# ---------------------------------------------------------------- registres (tags), d'après les mots imprimés
MER = {"anchois", "thon", "saumon", "fruits de mer", "noix de Saint-Jacques", "moules", "crevettes"}
FROMAGES_NOMMES = {"chèvre", "raclette", "mimolette", "gorgonzola", "mozzarella fraîche"}
for p in produits:
    src = P[p["id"]]
    g = set(src.get("garnitures") or [])
    comp = (src.get("composition_imprimee") or "").lower()
    tags = []
    if g & MER:
        tags.append("mer")
    if g & FROMAGES_NOMMES or "quatre fromages" in src["nom"].lower():
        tags.append("fromages")
    if "crème" in comp and "crème balsamique" not in comp and "crème dessert" not in comp or (p["cat"] == "flamms" and src["base"] == ["crème fraîche"]):
        tags.append("creme")
    if p["cat"] == "pizzas" and g & {"miel", "ananas"}:
        tags.append("sucre-sale")
    if src.get("format_impose"):
        tags.append("double-pate")
    if p["cat"] in ("pizzas", "flamms") and set(p["prix"][src["reference_secteur"]]) == {"29"}:
        tags.append("29-seulement")
    if p["cat"] in ("pizzas", "flamms") and len(src["garnitures"]) >= 6:
        tags.append("six-garnitures")
    if tags:
        p["tags"] = tags

# ---------------------------------------------------------------- ingrédients (n° 29 et suppléments)
# Liste : garnitures imprimées sur les pizzas des trois dépliants. Aucune liste d'ingrédients admis
# n'est imprimée pour la n° 29 : c'est une lecture, à confirmer (question « speciale » du catalogue).
compte = collections.Counter()
for p in CAT["produits"]:
    if p["categorie"] != "pizza":
        continue
    gs = set(p["garnitures"])
    for s in p["par_secteur"].values():
        gs |= set(s.get("garnitures", []))
    for g in gs:
        compte[g] += 1
GROUPE = {"légume": "legumes", "herbe": "legumes", "fruit": "legumes", "fromage": "fromages",
          "charcuterie": "viandes", "viande": "viandes", "poisson": "mer", "œuf": "autres"}
NOM_AFFICHE = {"sucuk (saucisse turque)": "saucisse turque (sucuk)"}
ingredients = []
for g in sorted(compte, key=lambda x: (-compte[x], x)):
    f = FAM[g]
    if f == "sauce/condiment":
        continue  # crème, miel, moutarde, sauces, épices : pas proposés comme l'un des 4 ingrédients
    ing = {"id": g, "nom": NOM_AFFICHE.get(g, g), "famille": f, "groupe": GROUPE[f], "nb_pizzas": compte[g]}
    # catégorie de supplément imprimée, secteur par secteur (lecture de la famille ; null = prix non imprimé)
    sup = {}
    for s in SECTEURS:
        if g == "saumon":
            sup[s] = "saumon"
        elif f in ("légume", "herbe", "fruit"):
            sup[s] = "legumes"
        elif f in ("charcuterie", "viande", "poisson"):
            sup[s] = "viande-poisson"
        elif f == "fromage":
            sup[s] = None if s == "forbach" else "legumes"   # « LÉGUMES / FROMAGE / SAUCE » à Betting et Saint-Avold
        else:
            sup[s] = None
    ing["supplement"] = sup
    ing["speciale"] = g != "saumon"   # tranche à 3 € : exclue tant que le propriétaire n'a pas répondu
    if g == "sucuk (saucisse turque)":
        ing["secteurs"] = ["merlebach", "saint-avold"]
    ingredients.append(ing)

SUP_ID = {"VIANDE/POISSON": "viande-poisson", "VIANDE / POISSON": "viande-poisson", "SAUMON": "saumon",
          "SAUMON / SAINT-JACQUES / ESCARGOTS": "saumon", "LÉGUMES": "legumes", "LÉGUMES / FROMAGE / SAUCE": "legumes"}
supplements = {s: [{"id": SUP_ID[x["libelle_imprime"]], "libelle_imprime": x["libelle_imprime"], "prix": x["prix"]}
                   for x in R["supplements_ingredients"][s]] for s in SECTEURS}

# ---------------------------------------------------------------- options de pâte
cz = R["calzone"]
dp = R["double_pate_fromage"]
options = {
    "_note": "Un prix « unique » vaut pour toute taille (montant imprimé une seule fois). Une taille absente = prix non imprimé : l’option n’est pas proposée dans cette taille.",
    "calzone": {
        "libelle": "En calzone",
        "s_applique_a": ["pizzas", "flamms"],
        "eligibilite": "champ « calzone » de chaque produit, secteur par secteur",
        "prix": {"forbach": cz["forbach"]["supplement"], "merlebach": cz["merlebach"]["supplement"], "saint-avold": cz["saint-avold"]["supplement"]},
        "regle_imprimee": {s: cz[s]["regle_imprimee"] for s in SECTEURS},
    },
    "pate_epaisse": {
        "libelle": "Pâte épaisse",
        "s_applique_a": ["pizzas"],
        "eligibilite": "HYPOTHÈSE : toute pizza sans pâte imposée ; le dépliant imprime le supplément, pas la liste. Non imprimé à Forbach.",
        "prix": {"forbach": None, "merlebach": cz["merlebach"]["supplement"], "saint-avold": cz["saint-avold"]["supplement"]},
        "libelle_imprime": cz["merlebach"]["libelle_supplement"],
    },
    "double_pate": {
        "libelle": "Double pâte fromage",
        "s_applique_a": ["pizzas"],
        "eligibilite": "HYPOTHÈSE : toute pizza sans pâte imposée (les n° 34 et 35 l’ont déjà).",
        "prix": {s: dp[s]["prix"] for s in SECTEURS},
        "libelle_imprime": {s: dp[s]["libelle_imprime"] for s in SECTEURS},
    },
    "note_taille": "Montant imprimé une seule fois, sans précision de taille : à confirmer en 40 cm et en 40x60 cm.",
    "pate_exclusive": True,
    "_note_pate": "HYPOTHÈSE d’interface : une seule option de pâte par pizza (classique, calzone, pâte épaisse ou double pâte fromage). Aucune combinaison n’est tarifée sur les dépliants.",
    "supplements": {
        "titre_imprime": R["supplements_ingredients"]["titre_imprime"],
        "s_applique_a": ["pizzas", "flamms"],
        "maximum_par_ligne": 4,
        "note_classement": "Classement des ingrédients par catégorie proposé par le site ; le restaurant confirme le supplément.",
        "categories": supplements,
    },
}

# ---------------------------------------------------------------- pâtes fraîches
pf = CAT["pates_fraiches"]
pates = {
    "titre": pf["titre_imprime"],
    "mention": pf["mention_imprimee"],
    "structure_imprimee": pf["structure_imprimee"],
    "mention_sauces": pf["mention_sauces"],
    "bases": [],
    "sauces": [],
    "fromages": {
        "inclus": pf["fromages"]["inclus"],
        "minimum": 1, "maximum": 2,
        "choix": [f["nom"] for f in pf["fromages"]["choix"]],
        "deuxieme_supplement": pf["fromages"]["deuxieme_fromage_supplement"],
        "gratine": {"libelle": "Gratiné (au four)", "supplement": {"forbach": None, "merlebach": 1, "saint-avold": 1}},
    },
}
for s in ("merlebach", "saint-avold"):
    assert pf["fromages"]["par_secteur"][s]["choix_supplementaires"] == [{"nom": "Gratiné (au four)", "supplement": 1}]
for b in pf["bases"]:
    o = {"id": b["id"], "nom": b["nom"], "prix": b["prix"]}
    if "formes" in b:
        o["choix_libelle"] = "Forme"
        o["choix"] = {s: [{"nom": f, "supplement": 0} for f in b.get("par_secteur", {}).get(s, {}).get("formes", b["formes"])] for s in SECTEURS}
    else:
        o["choix_libelle"] = "Farce"
        o["choix"] = {s: [{"nom": f["nom"], "supplement": f["supplement"]} for f in b["farces"]] for s in SECTEURS}
    pates["bases"].append(o)
for sa in pf["sauces"]:
    o = {"id": sa["id"], "nom": sa["nom"], "supplement": sa["supplement"],
         "disponible": {s: bool(sa["disponible"].get(s)) for s in SECTEURS}}
    if sa["detail_imprime"]:
        o["detail"] = sa["detail_imprime"]
    hal = {s: bool(sa["halal_etoile_verte"].get(s)) for s in SECTEURS if sa["disponible"].get(s)}
    if any(hal.values()):
        o["halal"] = hal
    if sa["piment"]:
        o["piment"] = True
    ps = {}
    for s, d in sa["par_secteur"].items():
        e = {}
        if "nom_imprime" in d: e["nom_imprime"] = d["nom_imprime"]
        if "detail_imprime" in d: e["detail"] = d["detail_imprime"]
        if "badge_imprime" in d: e["badge_imprime"] = d["badge_imprime"]
        if e: ps[s] = e
    if ps:
        o["par_secteur"] = ps
    pates["sauces"].append(o)

# ---------------------------------------------------------------- couche éditoriale
def I(pid, raison, secteurs=None):
    assert pid in PM, pid
    d = {"produit": pid, "raison": raison}
    if secteurs:
        d["secteurs"] = secteurs
    return d


def unique_pizza(ing):
    """L'ingrédient n'apparaît que sur une pizza (tous dépliants confondus)."""
    return compte[ing] == 1


def unique_cat(ing, cat):
    n = 0
    for p in CAT["produits"]:
        if p["categorie"] == cat:
            gs = set(p["garnitures"])
            for s in p["par_secteur"].values():
                gs |= set(s.get("garnitures", []))
            n += ing in gs
    return n == 1


# raisons de singularité : chacune est contrôlée sur les compositions imprimées
assert P["pizza-30-o-cadre"]["nom"] == "O’Cadre"
assert P["pizza-33-poivre"]["base"] == ["base poivrée"] and P["pizza-27-carbo"]["base"] == ["carbonara"]
assert unique_pizza("miel") and unique_pizza("saumon") and unique_pizza("viande de kebab") and unique_pizza("bacon")
assert unique_cat("noix de Saint-Jacques", "flamm")
assert [p["numero"] for p in CAT["produits"] if p["categorie"] == "pizza" and p["format_impose"]] == [34, 35]
assert max(len(p["garnitures"]) for p in pizzas_cat if not p["format_impose"]) == 6
six = sorted(p["numero"] for p in pizzas_cat if len(p["garnitures"]) == 6 and not p["format_impose"])
assert six == [9, 11, 17, 22, 25, 31], six
assert P["pizza-03-sicilienne"]["marques"]["piment"] == {"forbach": True, "merlebach": False, "saint-avold": False}
assert "épices" in P["pizza-35-kansas"]["garnitures"] and "épices" not in P["pizza-35-kansas"]["par_secteur"]["merlebach"]["garnitures"]
for pid, mot in (("pizza-32-dijonnaise", "moutarde"), ("pizza-31-texane", "sauce barbecue"), ("pizza-26-poulet", "sauce andalouse"),
                 ("pizza-10-chorizo", "chorizo"), ("pizza-21-orientale", "merguez"), ("pizza-17-dynamite", "merguez")):
    assert mot in P[pid]["garnitures"], pid
prix29 = sorted({p["prix_par_secteur"][s]["29"] for p in CAT["produits"] if p["categorie"] == "pizza" for s in SECTEURS if p["prix_par_secteur"][s]})
assert prix29[0] == 8 and [p["numero"] for p in CAT["produits"] if p["categorie"] == "pizza" and p["prix"]["29"] == 8] == [1, 2]

intentions = [
    {"id": "classique", "rang": "I", "titre": "Un classique", "phrase": "La Reine, la flamm, les lasagnes.",
     "regle": "Les deux pizzas du premier niveau de prix, la flamm de base, les lasagnes ; puis Les Classiques.",
     "produits": [I("pizza-02-reine", "Premier niveau de prix de la carte."),
                  I("pizza-01-napolitaine", "Premier niveau de prix de la carte."),
                  I("flamm-flamm", "La flamm de base : lardons, oignons."),
                  I("specialite-lasagnes-bolognaise", "La part, avec salade fraîcheur.")],
     "suite": {"collection": "classiques", "libelle": "Voir les 10 Classiques"}},
    {"id": "decouvrir", "rang": "II", "titre": "Découvrir", "phrase": "Le carré qui porte notre nom.",
     "regle": "Les Signatures, puis des recettes dont un ingrédient ne sert à aucune autre recette de leur catégorie.",
     "produits": [I("pizza-30-o-cadre", "Elle porte le nom de la maison."),
                  I("pizza-33-poivre", "Base poivrée, beurre persillé."),
                  I("pizza-27-carbo", "Base carbonara, à la place de la sauce tomate."),
                  I("flamm-carbo", "Base sauce carbonara."),
                  I("pizza-15-chevre-miel", "Le seul miel de la carte des pizzas."),
                  I("pizza-28-saumon", "Le seul saumon de la carte des pizzas."),
                  I("pizza-25-kebab", "La seule viande de kebab de la carte des pizzas."),
                  I("flamm-saint-jacques", "Les seules noix de Saint-Jacques de la carte."),
                  I("specialite-arancina-a-la-viande", "Boules de riz, petits pois, sauce tomate, mozzarella, viande hachée.")],
     "suite": {"collection": "signatures", "libelle": "Voir Les Signatures"}},
    {"id": "genereux", "rang": "III", "titre": "Généreux", "phrase": "Six garnitures, ou la pâte en double.",
     "regle": "Six garnitures imprimées (le maximum de la carte), ou double pâte imprimée ; la flamm aux pommes de terre et à la raclette ; une escalope, servie avec pâtes fraîches et salade.",
     "note": "« Généreux » décrit la composition imprimée, pas un poids : aucun grammage n’est publié.",
     "produits": [I("pizza-17-dynamite", "Six garnitures imprimées."),
                  I("pizza-31-texane", "Six garnitures imprimées."),
                  I("pizza-25-kebab", "Six garnitures imprimées."),
                  I("pizza-11-quatre-saisons", "Six garnitures imprimées."),
                  I("pizza-22-saint-tropez", "Six garnitures imprimées."),
                  I("pizza-09-vegetarienne", "Six garnitures imprimées."),
                  I("pizza-35-kansas", "Double pâte. Uniquement en 29 cm."),
                  I("pizza-34-bacon", "Double pâte. Uniquement en 29 cm."),
                  I("flamm-raclette", "Jambon fumé, pommes de terre, raclette."),
                  I("viande-escalope-panee", "Accompagnée de pâtes fraîches et de salade.")],
     "visibles": 4, "formats": True},
    {"id": "releve", "rang": "IV", "titre": "Relevé", "phrase": "Poivre, moutarde, épices.",
     "regle": "Un assaisonnement nommé dans la composition imprimée, puis chorizo, merguez, saucisse turque.",
     "note": "Le mot « piquant » n’est employé que là où la carte imprime le pictogramme piment.",
     "produits": [I("pizza-03-sicilienne", "Huile piquante, pictogramme piment de la carte.", ["forbach"]),
                  I("pizza-33-poivre", "Base poivrée."),
                  I("pizza-32-dijonnaise", "Moutarde."),
                  I("pizza-35-kansas", "Épices.", ["forbach"]),
                  I("pizza-31-texane", "Sauce barbecue."),
                  I("pizza-26-poulet", "Sauce andalouse."),
                  I("pizza-10-chorizo", "Chorizo."),
                  I("pizza-17-dynamite", "Chorizo et merguez."),
                  I("pizza-21-orientale", "Merguez."),
                  I("pizza-27-sucuk", "Saucisse turque.")],
     "visibles": 4,
     "pates": {"sauce": "sauce-arrabbiata", "raison": "Pictogramme piment de la carte."}},
    {"id": "composer", "rang": "V", "titre": "Composer", "phrase": "Quatre ingrédients. Les vôtres.",
     "regle": "Les produits que le client compose réellement : la n° 29, les options de pâte et les suppléments imprimés, les pâtes fraîches.",
     "produits": [I("pizza-29-speciale", "La carte imprime : « 4 ingrédients au choix ».")],
     "actions": ["speciale", "pates"]},
]

recommandations = {
    "_note": "Mises en avant éditoriales, choisies pour une singularité lisible sur la carte imprimée. Aucune ne parle de ventes ni de préférence des clients.",
    "liste": [I("pizza-30-o-cadre", "Elle porte le nom de la maison."),
              I("pizza-35-kansas", "Double pâte, moitié crème, moitié sauce tomate. Uniquement en 29 cm."),
              I("pizza-34-bacon", "Double pâte, le seul bacon de la carte. Uniquement en 29 cm."),
              I("pizza-33-poivre", "Base poivrée et beurre persillé, à la place de la sauce tomate."),
              I("pizza-27-carbo", "Base carbonara, parmesan, œuf."),
              I("pizza-15-chevre-miel", "Le seul miel de la carte des pizzas."),
              I("pizza-28-saumon", "Le seul saumon de la carte des pizzas."),
              I("flamm-saint-jacques", "Les seules noix de Saint-Jacques de la carte.")],
}
# « Avec ça » : produits réels, au prix imprimé, une suggestion à la fois, jamais d'alcool
suggestions = [
    {"apres": {"cat": ["pizzas", "flamms"], "format": ["29"]}, "proposer": ["boisson-sodas-33-cl", "dessert-tiramisu"]},
    {"apres": {"cat": ["pizzas", "flamms"], "format": ["40", "40x60"]}, "proposer": ["boisson-maxi-sodas-1-25-l", "dessert-pizza-nutella"]},
    {"apres": {"type": "pates"}, "proposer": ["salade-fraicheur"]},
]
for s in suggestions:
    for pid in s["proposer"]:
        assert pid in PM and not PM[pid].get("degre_alcool")

filtres = [
    {"id": "svp", "libelle": "Sans viande ni poisson", "precision": "d’après la composition imprimée",
     "note": "Ne dit rien des allergènes ni de la préparation. Pour une allergie, demandez au restaurant."},
    {"id": "halal", "libelle": "Étoile verte", "precision": "viande halal, selon la carte du restaurant",
     "note": "Marque reprise du dépliant du secteur choisi. Aucun organisme de certification n’y est imprimé."},
    {"id": "epice", "libelle": "Épicé", "precision": "pictogramme piment de la carte",
     "note": "Seuls les produits que la carte marque d’un piment."},
]
tris = [{"id": "numero", "libelle": "Ordre de la carte"}, {"id": "prix", "libelle": "Prix croissant"}]

editorial = {
    "portes": [
        {"id": "carres", "nom": "Les Carrés", "cats": ["pizzas"]},
        {"id": "flamms", "nom": "Les Flamms", "cats": ["flamms"]},
        {"id": "atelier", "nom": "L’Atelier italien", "cats": ["pates", "viandes", "specialites"]},
        {"id": "salades", "nom": "Les Salades", "cats": ["salades"]},
        {"id": "desserts", "nom": "Les Desserts", "cats": ["desserts"]},
        {"id": "boissons", "nom": "Les Boissons", "cats": ["boissons"]},
    ],
    "collections": collections_json,
    "intentions": intentions,
    "recommandations": recommandations,
    "suggestions": suggestions,
    "filtres": filtres,
    "tris": tris,
    "registres": {"mer": "Côté mer", "fromages": "Fromages", "creme": "Base crème", "sucre-sale": "Sucré-salé",
                  "double-pate": "Double pâte", "29-seulement": "29 cm seulement", "six-garnitures": "Six garnitures"},
    "a_l_affiche": {"actif": False, "produit": None,
                    "_note": "Emplacement éteint : seul le propriétaire choisit une recette « à l’affiche »."},
}

# ---------------------------------------------------------------- photos réelles (recadrages du dépliant Forbach)
photos = {
    "_note": "Recadrages des photos imprimées sur le dépliant Forbach, sous leur légende, à taille native. Le dépliant crédite « Arobase Design, O’Cadre, 123RF » sans dire quelle photo vient d’où : question ouverte au propriétaire. Passer « depliants_actives » à false retire ces photos du site.",
    "depliants_actives": True,
    "legende": "Photo de la carte du restaurant. Non contractuelle.",
    "liste": [
        {"produit": "pizza-11-quatre-saisons", "src": "assets/img/carte/pizza-11.jpg", "largeur": 249, "hauteur": 249},
        {"produit": "pizza-17-dynamite", "src": "assets/img/carte/pizza-17.jpg", "largeur": 249, "hauteur": 249},
        {"produit": "pizza-22-saint-tropez", "src": "assets/img/carte/pizza-22.jpg", "largeur": 231, "hauteur": 231},
        {"produit": "pizza-24-mexicaine", "src": "assets/img/carte/pizza-24.jpg", "largeur": 231, "hauteur": 231},
    ],
}
leg = {z["produit"] for z in CAT["photos_depliants"]["forbach"]["carte_forbach_2.jpg"]}
for ph in photos["liste"]:
    assert ph["produit"] in leg

# ---------------------------------------------------------------- concepts (jamais affichés)
concepts = {
    "actif": False,
    "_note": CAT["concepts"]["note"],
    "appuis_reels_imprimes": CAT["concepts"]["appuis_reels_imprimes"],
    "liste": [
        {"id": "deux-saveurs", "nom": "Pizza deux saveurs", "actif": False, "verdict": "À piloter dans un seul restaurant, après réponse du propriétaire."},
        {"id": "carre-4", "nom": "Carré⁴, quatre quarts", "actif": False, "verdict": "Concept."},
        {"id": "carre-du-mois", "nom": "Carré du Mois", "actif": False, "verdict": "Concept ; l’emplacement « à l’affiche » reste éteint."},
        {"id": "formats-partage", "nom": "Formats à partager (au-delà du 40x60 imprimé)", "actif": False, "verdict": "Concept ; le 40x60 imprimé est présenté comme tel."},
        {"id": "formules", "nom": "Formules à prix remisé", "actif": False, "verdict": "Concept : aucune formule n’est imprimée."},
        {"id": "configurateur-libre", "nom": "Configurateur libre (base, quantités, plus de 4 ingrédients)", "actif": False, "verdict": "Concept."},
    ],
}

# ---------------------------------------------------------------- secteurs (clés d'exploitation inchangées)
DEPLIANT = {"forbach": "Forbach", "merlebach": "Betting", "saint-avold": "Saint-Avold"}
secteurs = []
for s in BASE["secteurs"]:
    s = dict(s)
    s["depliant"] = DEPLIANT[s["id"]]
    s["_commentaire_livraison"] = "Valeurs de travail du site, NON imprimées et NON appliquées (livraison_validee = false). Le barème imprimé est dans « livraison_imprimee »."
    secteurs.append(s)

liv = R["livraison"]
livraison_imprimee = {
    "mention": "Selon la carte publiée, à confirmer avec le restaurant.",
    "_note": "Barèmes tels qu’imprimés. Jamais appliqués au total tant que livraison_validee est false.",
    "forbach": {"modele": liv["forbach"]["modele"], "texte_imprime": liv["forbach"]["texte_imprime"], "paliers": liv["forbach"]["paliers"]},
    "merlebach": {"modele": liv["merlebach"]["modele"], "paliers": liv["merlebach"]["paliers"]},
    "saint-avold": {"modele": liv["saint-avold"]["modele"], "texte_imprime": liv["saint-avold"]["texte_imprime"], "paliers": liv["saint-avold"]["paliers"]},
}

MENU = {
    "_lisez_moi": [
        "Carte O’Cadre, schéma 7. Fichier GÉNÉRÉ par docs/donnees/construire_menu.py à partir de docs/donnees/catalogue.json (relevé des trois dépliants). Ne pas le modifier à la main : corriger le catalogue ou le script, régénérer, puis lancer docs/donnees/valider_menu.py.",
        "Les dépliants ne sont pas datés. Tant que tarifs_valides est false, le site écrit : « Prix de la carte publiée par le restaurant, confirmés à la commande. »",
        "prix[secteur] : null = produit absent du dépliant de ce secteur. Clés de format : « 29 », « 40 », « 40x60 » (cm), « unique », ou un libellé imprimé (pizza dessert).",
        "halal / piment : marques imprimées, secteur par secteur. Absent = aucune marque. sans_viande_ni_poisson : seulement quand la composition imprimée le rend certain. Aucune information allergène.",
        "editorial : classement et mots de la maison (collections, intentions, raisons). Aucune donnée de vente ni de popularité.",
        "concepts.actif = false : rien de ce bloc n’est affiché ni commandable.",
        "secteurs, commande : clés d’exploitation reprises telles quelles de la version précédente du site (coordonnées non modifiées).",
    ],
    "schema": 7,
    "marque": "O’Cadre",
    "devise": "€",
    "tarifs_valides": False,
    "livraison_validee": False,
    "mention_prix": "Prix de la carte publiée par le restaurant, confirmés à la commande.",
    "commande": BASE["commande"],
    "secteurs": secteurs,
    "tailles": [{"id": "29", "nom": "29 cm"}, {"id": "40", "nom": "40 cm"}, {"id": "40x60", "nom": "40x60 cm"}],
    "categories": [
        {"id": "pizzas", "nom": "Pizzas", "base_imprimee": R["bases_imprimees"]["pizzas"], "a_tailles": True},
        {"id": "flamms", "nom": "Flamms", "base_imprimee": R["bases_imprimees"]["flamms"], "a_tailles": True},
        {"id": "pates", "nom": "Pâtes fraîches", "mention": pf["mention_imprimee"], "compose": True},
        {"id": "viandes", "nom": "Viandes", "mention": R["viandes"]},
        {"id": "specialites", "nom": "Spécialités"},
        {"id": "salades", "nom": "Salades"},
        {"id": "desserts", "nom": "Desserts", "mention": R["mentions_imprimees"]["desserts"]},
        {"id": "boissons", "nom": "Boissons", "mention": R["mentions_imprimees"]["alcool"]},
    ],
    "produits": produits,
    "pates": pates,
    "options": options,
    "ingredients": ingredients,
    "speciale": {
        "produit": "pizza-29-speciale", "nombre": 4, "imprime": R["pizza_speciale_29"]["imprime"],
        "mention": "Liste tirée des garnitures imprimées sur les pizzas de la carte. Le restaurant confirme vos quatre ingrédients au téléphone.",
        "_note": "Aucune liste d’ingrédients admis n’est imprimée (question ouverte). Sont proposés les ingrédients dont « speciale » est true, disponibles dans le secteur.",
    },
    "livraison_imprimee": livraison_imprimee,
    "paiement_imprime": {"moyens": R["paiement"]["moyens_imprimes"], "carte_en_livraison": R["paiement"]["mention_carte_en_livraison"],
                         "mention": "Selon la carte publiée, à confirmer avec le restaurant."},
    "mentions_imprimees": R["mentions_imprimees"],
    "hypotheses": {
        "forme": R["tailles"]["hypothese_note"],
        "format_familial_imprime": R["tailles"]["format_familial_imprime"],
    },
    "photos": photos,
    "editorial": editorial,
    "concepts": concepts,
}

out = SITE / "assets" / "data" / "menu.json"
out.write_text(json.dumps(MENU, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("écrit", out, out.stat().st_size, "octets ;", len(produits), "produits ;", len(ingredients), "ingrédients")
print("variations de la Reine :", {PM[i]["numero"]: PM[i]["variation_de"]["ajouts"] for i in PM if "variation_de" in PM[i]})
print("ingrédients n° 29 :", [i["nom"] for i in ingredients if i["speciale"]])
print("tags :", {p["id"]: p["tags"] for p in produits if p.get("tags") and p["cat"] in ("pizzas",)})
