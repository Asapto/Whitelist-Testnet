#!/usr/bin/env python3
"""Écrit le HTML statique de carte.html à partir de assets/data/menu.json.

    python3 docs/donnees/generer_carte.py            (depuis la racine du site)
    python3 docs/donnees/generer_carte.py --verifier  (n'écrit rien ; code 1 si carte.html n'est pas à jour)

Tout ce qui se trouve entre <!-- gen:carte:debut --> et <!-- gen:carte:fin --> est remplacé. Aucun prix, nom,
ingrédient ou marque n'est écrit ici : tout vient de menu.json. Le script refuse d'écrire si tarifs_valides ou
concepts.actif est vrai (les textes de la page supposent le contraire), et n'écrit jamais un produit dans le bloc
d'un secteur où son prix est null.

Ce qui dépend du secteur est écrit une fois par valeur différente, marqué data-s="forbach merlebach …" ;
la feuille ocadre.css (section 15) n'en montre qu'un, selon le bouton radio coché (#sec-…), sans JavaScript.
"""
import html
import json
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
MENU = RACINE / "assets" / "data" / "menu.json"
PAGE = RACINE / "carte.html"
DEBUT, FIN = "<!-- gen:carte:debut -->", "<!-- gen:carte:fin -->"

m = json.loads(MENU.read_text(encoding="utf-8"))
if m.get("tarifs_valides") or m.get("concepts", {}).get("actif"):
    sys.exit("Refus : tarifs_valides ou concepts.actif est vrai ; les textes de la carte sont à revoir d'abord.")

S = [s["id"] for s in m["secteurs"]]
SNOM = {s["id"]: s["nom"] for s in m["secteurs"]}
P = {p["id"]: p for p in m["produits"]}
CAT = {c["id"]: c for c in m["categories"]}
ED = m["editorial"]
SING = {"pizzas": "Pizza", "flamms": "Flamm", "viandes": "Viande", "specialites": "Spécialité",
        "salades": "Salade", "desserts": "Dessert", "boissons": "Boisson"}
T_ETOILE = "Étoile verte de la carte : viande halal"
T_PIMENT = "Piment de la carte"
T_SVP = "Sans viande ni poisson (d’après la composition)"
T_CALZONE = "Calzone possible"
PIMENT = '<svg viewBox="0 0 16 16" aria-hidden="true"><use href="#i-piment"/></svg>'
FLECHE = '<svg class="ct-fl" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-fl"/></svg>'


def e(t):
    return html.escape(str(t), quote=True)


def eur(n):
    return f"{n:.2f}".replace(".", ",") + " €"


def lib_format(k):
    if k == "unique":
        return ""
    return k + " cm" if re.fullmatch(r"\d+(x\d+)?", k) else k


def var(fn, tag="span", cls=""):
    """Rend fn(secteur) une seule fois si les trois secteurs disent pareil, sinon un élément par valeur."""
    vals = [fn(s) for s in S]
    if vals[0] == vals[1] == vals[2]:
        return vals[0]
    groupes = []
    for s, v in zip(S, vals):
        for g in groupes:
            if g[0] == v:
                g[1].append(s)
                break
        else:
            groupes.append([v, [s]])
    c = f' class="{cls}"' if cls else ""
    return "".join(f'<{tag}{c} data-s="{" ".join(ss)}">{v}</{tag}>' for v, ss in groupes if v)


def dispo(p, s):
    return p["prix"].get(s) is not None


def res(p, s, cle, defaut=None):
    ps = (p.get("par_secteur") or {}).get(s) or {}
    return ps[cle] if cle in ps else p.get(cle, defaut)


def secteurs_de(p, limite=None):
    return [s for s in S if dispo(p, s) and (not limite or s in limite)]


def prix_min(ids, s):
    v = [x for i in ids if dispo(P[i], s) for x in P[i]["prix"][s].values()]
    return min(v) if v else None


def prix_html(p, ss):
    """Bloc de prix d'un produit pour les secteurs ss. Mêmes formats partout : seul le montant varie."""
    def un(s, montant=None):
        px = p["prix"][s]
        cles = list(px)
        mt = montant or (lambda k: eur(px[k]))
        if cles == ["unique"]:
            return f'<span class="ct-px ct-px--u"><b>{mt("unique")}</b></span>'
        if len(cles) == 1:
            return f'<span class="ct-px"><span><i>{e(lib_format(cles[0]))} seulement</i> <b>{mt(cles[0])}</b></span></span>'
        col = "" if all(re.fullmatch(r"\d+(x\d+)?", k) for k in cles) else " ct-px--col"
        return f'<span class="ct-px{col}">' + "".join(f'<span><i>{e(lib_format(k))}</i> <b>{mt(k)}</b></span>' for k in cles) + "</span>"
    if len({tuple(p["prix"][s]) for s in ss}) == 1:
        def montant(k):
            r = var(lambda s: eur(p["prix"][s][k]) if s in ss else "", tag="b")
            return r if r.startswith("<b") else None, r
        # montant identique : <b>9,80 €</b> ; sinon un <b data-s> par valeur, sans <b> englobant
        def bloc(k):
            brut, r = montant(k)
            return r
        px = p["prix"][ss[0]]
        cles = list(px)
        sortie = un(ss[0], montant=lambda k: "\0" + k + "\0")
        for k in cles:
            brut, r = montant(k)
            sortie = sortie.replace("<b>\0" + k + "\0</b>", r if brut else f"<b>{r}</b>")
        return sortie
    return var(lambda s: un(s) if s in ss else "")


def marque(genre, p, s):
    if genre == "e" and (p.get("halal") or {}).get(s):
        return f'<b class="ct-m ct-m--e" role="img" aria-label="{T_ETOILE}">✱</b>'
    if genre == "p" and (p.get("piment") or {}).get(s):
        return f'<b class="ct-m ct-m--p" role="img" aria-label="{T_PIMENT}">{PIMENT}</b>'
    if genre == "c" and (p.get("calzone") or {}).get(s):
        return f'<b class="ct-m ct-m--c" role="img" aria-label="{T_CALZONE}">△</b>'
    return ""


def compo(p, s):
    c = res(p, s, "composition")
    if c:
        return e(c)
    ch = (p.get("choix") or {}).get(s)
    if ch:
        return e(ch["libelle"]) + " : " + e(", ".join(ch["valeurs"]))
    return e((p.get("choix_note") or {}).get(s, ""))


def precisions(p, s):
    """Mentions imprimées propres au produit (pas celle de la catégorie, écrite en tête de catégorie)."""
    r = []
    men = res(p, s, "mention")
    ch = (p.get("choix") or {}).get(s)
    if men and ch and not res(p, s, "composition") and men.startswith(ch["libelle"]):
        men = None  # déjà écrit par compo() : le choix imprimé ne se répète pas
    if men and men != CAT[p["cat"]].get("mention") and not (len(p["prix"][s]) == 1 and "unique" not in p["prix"][s]):
        r.append(e(men))
    if p.get("unite"):
        r.append(e(p["unite"].strip("()")))
    return " · ".join(r)


def meme_numero(p):
    return [q for q in m["produits"] if q["cat"] == p["cat"] and q.get("numero") == p.get("numero") and q["id"] != p["id"]] \
        if p.get("numero") is not None else []


def de_la_carte(ss):
    noms = [SNOM[s] for s in ss]
    if len(noms) == 1:
        return "Sur la carte de " + noms[0]
    return "Sur les cartes de " + ", de ".join(noms[:-1]) + " et de " + noms[-1]


def nom_long(p):
    """Nom d'un produit hors de sa catégorie (suggestions, intentions) : jamais ambigu."""
    n = p["nom"]
    if p["cat"] == "flamms" and n != "Flamm":
        n = "Flamm " + n
    if p["cat"] == "salades":
        n = "Salade " + n
    return n


def ligne(p, contexte="carte", raison=None, limite=None):
    ss = secteurs_de(p, limite)
    if not ss:
        return ""
    attr = f' data-s="{" ".join(ss)}"' if len(ss) < len(S) else ""
    ident = f' id="p-{p["id"]}"' if contexte == "carte" else ""
    seul = " data-u" if all(list(p["prix"][s]) == ["unique"] for s in ss) else ""
    v = lambda fn, **k: var(lambda s: fn(p, s) if s in ss else "", **k)  # noqa: E731
    no = f'<span class="ct-no">{p["numero"]:02d}</span>' if p.get("numero") is not None else ""
    sur = f'<span class="ct-l__sur">{SING[p["cat"]]}</span>' if contexte == "envie" and p.get("numero") is None else ""
    detail = " ".join(x for x in (p.get("contenance"), p.get("degre_alcool")) if x)
    detail = f' <span class="ct-l__det">{e(detail)}</span>' if detail else ""
    mq = "".join(var(lambda s, g=g: marque(g, p, s) if s in ss else "") for g in "epc")
    mq = f' <span class="ct-l__m">{mq}</span>' if mq else ""
    nom = var(lambda s: e(res(p, s, "nom")) if s in ss else "")
    corps = f'{sur}<span class="ct-l__nom"><b>{nom}</b>{detail}{mq}</span>'
    c = v(compo, cls="ct-l__c")
    if c:
        corps += c if c.startswith("<span class=\"ct-l__c\"") else f'<span class="ct-l__c">{c}</span>'
    if p.get("sans_viande_ni_poisson"):
        corps += f'<span class="ct-l__svp">{T_SVP}</span>'
    pr = v(precisions, cls="ct-l__p")
    if pr:
        corps += pr if pr.startswith("<span class=\"ct-l__p\"") else f'<span class="ct-l__p">{pr}</span>'
    if raison:
        corps += f'<span class="ct-l__r">{e(raison)}</span>'
    corps += prix_html(p, ss)
    if contexte == "carte":
        for q in meme_numero(p):
            autres = [s for s in S if dispo(q, s) and s not in ss]
            if autres:
                corps += f'<span class="ct-l__p">{de_la_carte(autres)}, le n° {q["numero"]} est la {e(q["nom"])}.</span>'
    photo = ""
    if contexte == "envie" and m["photos"]["depliants_actives"]:
        for ph in m["photos"]["liste"]:
            if ph["produit"] == p["id"]:
                photo = f'<img class="ct-l__ph" src="{e(ph["src"])}" alt="" width="72" height="72" loading="lazy" decoding="async">'
    return (f'<li class="ct-l"{ident} data-id="{p["id"]}"{attr}{seul}><a class="ct-l__a" href="#p-{p["id"]}">'
            f'{no}<span class="ct-l__t">{corps}</span>{photo}</a></li>\n')


# ---------------------------------------------------------------- 2. Entrée
def entree():
    def pied(i):
        ids = [x["produit"] for x in i["produits"]]

        def f(s):
            ok = [x["produit"] for x in i["produits"] if dispo(P[x["produit"]], s) and s in x.get("secteurs", S)]
            if i["id"] == "composer":
                return f'N° {P[ids[0]]["numero"]} · dès {eur(prix_min(ids, s))}'
            return f'{len(ok)} recettes · dès {eur(prix_min(ok, s))}'
        return var(f)

    cases = ""
    for i in ED["intentions"]:
        comp = i["id"] == "composer"
        href = f'#p-{i["produits"][0]["produit"]}' if comp else f'#envie-{i["id"]}'
        picto = '<span class="ct-picto ct-picto--4" aria-hidden="true"></span>' if comp else ""
        cases += (f'<li><a class="ct-case" href="{href}" data-envie="{i["id"]}"><span class="ct-case__rang">{e(i["rang"])}</span>'
                  f'<span class="ct-case__titre">{e(i["titre"])}</span><span class="ct-case__phrase">{e(i["phrase"])}</span>'
                  f'{picto}<span class="ct-case__pied">{pied(i)}</span></a></li>\n')
    nums = sorted({p["numero"] for p in m["produits"] if p["cat"] == "pizzas"})
    cases += (f'<li><a class="ct-case ct-case--tout" href="#carte"><span class="ct-case__rang">{nums[0]:02d}–{nums[-1]}</span>'
              '<span class="ct-case__titre">Toute la carte</span><span class="ct-case__phrase">Tous les numéros, tous les prix.</span>'
              f'<span class="ct-picto ct-picto--36" aria-hidden="true"></span><span class="ct-case__pied">{e(" · ".join(x["nom"] for x in m["tailles"]))}</span></a></li>\n')
    raccourcis = "".join(f'<a class="ct-rac" href="#/carte?f={f["id"]}">{e(f["libelle"])}</a>' for f in ED["filtres"])
    raccourcis += '<a class="ct-rac" href="#/carte?tri=prix">Prix croissant</a>'
    return f'''<section class="ct-entree" id="entree" aria-labelledby="entree-t">
<div class="ct-entree__boite">
<header class="ct-entree__tete">
<p class="ct-sur">La carte · pizzas carrées depuis 2008</p>
<h2 id="entree-t" tabindex="-1">De quoi avez-vous envie&#8239;?</h2>
</header>
<div class="ct-plateau-zone">
<ul class="ct-plateau" aria-label="Six entrées dans la carte">
{cases}</ul>
<figure class="ct-entree__fil" aria-hidden="true"><img src="assets/img/carte/fil-720.webp" alt="" width="720" height="720" loading="lazy" decoding="async"><figcaption>Image de synthèse</figcaption></figure>
</div>
<div class="ct-entree__bas">
<p class="ct-racs js-seul"><span class="ct-racs__t">Dans toute la carte</span>{raccourcis}</p>
<p class="ct-mention">{e(m["mention_prix"])}</p>
</div>
</div>
</section>
'''


# ---------------------------------------------------------------- 3. Intentions
def options_table():
    o = m["options"]

    def f(s):
        r = ""
        for cle, pos in (("calzone", "sur les pizzas et flamms marquées △"), ("pate_epaisse", ""), ("double_pate", "")):
            px = o[cle]["prix"][s]
            if not px:
                continue
            if "unique" in px:
                d = "+ " + eur(px["unique"]) + f' <small>{e(o["note_taille"])}</small>'
            else:
                d = " · ".join(f'{lib_format(k)} + {eur(x)}' for k, x in px.items())
            r += f'<tr><th scope="row">{e(o[cle]["libelle"])}{(" <small>" + pos + "</small>") if pos else ""}</th><td>{d}</td></tr>'
        for c in o["supplements"]["categories"][s]:
            lib = c["libelle_imprime"].capitalize()
            r += (f'<tr><th scope="row">Supplément {e(lib.lower())}</th><td>'
                  + " · ".join(f'{lib_format(k)} + {eur(x)}' for k, x in c["prix"].items()) + "</td></tr>")
        return (f'<table class="ct-table"><caption>Pâte et suppléments, sur la carte de {e(SNOM[s])}</caption><tbody>{r}</tbody></table>'
                f'<p class="ct-cat__p">{e(o["supplements"]["note_classement"])}</p>')
    return var(f, tag="div")


def formats_phrase():
    """Fait imprimé : les trois tailles des pizzas, et les numéros qui n'existent qu'en une taille."""
    grand = m["tailles"][-1]

    def f(s):
        pz = sorted((p for p in m["produits"] if p["cat"] == "pizzas" and dispo(p, s)), key=lambda p: p["numero"])
        sans = [str(p["numero"]) for p in pz if grand["id"] not in p["prix"][s]]
        sauf = f' (sauf n° {" et ".join(sans)})' if sans else ""
        return f'Chaque pizza existe aussi en {e(grand["nom"])}{sauf}.'
    return var(f)


def envies():
    r = '<div id="envies">\n'
    for n, i in enumerate(ED["intentions"]):
        comp = i["id"] == "composer"
        r += (f'<section class="ct-vue ct-envie ct-teinte-{n % 4 in (0, 3) and "s" or "c"}" id="envie-{i["id"]}" aria-labelledby="envie-{i["id"]}-t">\n'
              f'<header class="ct-tete"><div class="ct-tete__boite"><p class="ct-tete__rang" aria-hidden="true">{e(i["rang"])}</p>'
              f'<p class="ct-sur">Envie {e(i["rang"])} sur {len(ED["intentions"])}</p>'
              f'<h2 id="envie-{i["id"]}-t" tabindex="-1">{e(i["titre"])}</h2><p class="ct-tete__phrase">{e(i["phrase"])}</p>'
              f'<p class="ct-tete__regle">{e(i["regle"])}{(" " + e(i["note"])) if i.get("note") else ""}</p></div></header>\n'
              '<div class="ct-corps">\n')
        if i.get("formats"):
            r += f'<p class="ct-formats">{formats_phrase()} <a class="ct-lien" href="#carte">Toute la carte</a></p>\n'
        lignes = [(x, ligne(P[x["produit"]], "envie", x.get("raison"), x.get("secteurs"))) for x in i["produits"]]
        lignes = [(x, l) for x, l in lignes if l]
        vis = i.get("visibles", len(lignes))
        # les « visibles » se comptent par secteur : une ligne absente d'un secteur ne doit pas en faire perdre une
        tete, suite = [], []
        compte = {s: 0 for s in S}
        for x, l in lignes:
            ss = [s for s in S if dispo(P[x["produit"]], s) and s in x.get("secteurs", S)]
            if any(compte[s] < vis for s in ss):
                tete.append(l)
            else:
                suite.append((ss, l))
            for s in ss:
                compte[s] += 1
        r += '<ul class="ct-liste">\n' + "".join(tete) + "</ul>\n"
        if suite:
            nb = var(lambda s: f'La suite : {sum(1 for ss, _ in suite if s in ss)} recettes')
            r += f'<details class="ct-suite"><summary>{nb}</summary>\n<ul class="ct-liste">\n' + "".join(l for _, l in suite) + "</ul>\n</details>\n"
        if i.get("pates"):
            sa = next(x for x in m["pates"]["sauces"] if x["id"] == i["pates"]["sauce"])
            r += (f'<p class="ct-renvoi"><a href="#carte-pates" data-route="#/pates">Côté pâtes : sauce {e(sa["nom"])} (+ {eur(sa["supplement"])}), '
                  f'piment de la carte.{FLECHE}</a></p>\n')
        if comp:
            r += (f'<p class="ct-renvoi"><a href="#carte-options">Pâte et suppléments de la carte{FLECHE}</a></p>\n'
                  f'<p class="ct-renvoi"><a href="#carte-pates" data-route="#/pates">Composer mes pâtes fraîches{FLECHE}</a></p>\n')
        pied = ""
        if i.get("suite"):
            pied += f'<a class="ct-bouton" href="#carte-pizzas" data-route="#/collection/{i["suite"]["collection"]}">{e(i["suite"]["libelle"])}</a>'
        pied += '<a class="ct-bouton" href="#carte">Toute la carte</a>'
        r += f'<p class="ct-pied-vue">{pied}</p>\n<p class="ct-mention">{e(m["mention_prix"])}</p>\n</div>\n</section>\n'
    return r + "</div>\n"


# ---------------------------------------------------------------- 4. Collections
def collections():
    def case(c, k):
        ids = c["produits"]
        cat0 = P[ids[0]]["cat"]
        if c.get("bloc_pates"):
            pied = var(lambda s: f'dès {eur(min(b["prix"] for b in m["pates"]["bases"]))}')
            cat0 = "pates"
        elif c["id"] == "composer":
            pied = var(lambda s: f'N° {P[ids[0]]["numero"]} · dès {eur(prix_min(ids, s))}')
        else:
            pied = var(lambda s: f'{sum(1 for i in ids if dispo(P[i], s))} recettes · dès {eur(prix_min(ids, s))}')
        phrase = f'<span class="ct-porte__phrase">{e(c["phrase"])}</span>' if c["phrase"] else ""
        return (f'<li><a class="ct-porte" href="#carte-{cat0}" data-route="#/collection/{c["id"]}"><span class="ct-porte__nom">{e(c["nom"])}</span>'
                f'{phrase}<span class="ct-porte__pied">{pied}</span></a></li>\n')
    r = ('<section class="ct-collections" id="collections" aria-labelledby="collections-t">\n<div class="ct-boite">\n'
         '<p class="ct-sur">Les collections</p>\n<h2 id="collections-t">Ou par famille.</h2>\n')
    for porte in ED["portes"]:
        cs = [c for c in ED["collections"] if c["porte"] == porte["id"]]
        if len(cs) > 1:
            r += f'<h3 class="ct-portes__t">{e(porte["nom"])}</h3>\n<ul class="ct-portes ct-portes--carres">\n' + "".join(case(c, k) for k, c in enumerate(cs)) + "</ul>\n"
    r += '<h3 class="ct-portes__t">Et aussi</h3>\n<ul class="ct-portes">\n'
    for porte in ED["portes"]:
        cs = [c for c in ED["collections"] if c["porte"] == porte["id"]]
        if len(cs) == 1:
            r += case(cs[0], 0)
    return r + "</ul>\n</div>\n</section>\n"


# ---------------------------------------------------------------- 5. Toute la carte
def bandes_et_lignes(prods):
    """Pizzas en ordre de la carte, avec une bande par niveau de prix (numéros consécutifs de même prix), par secteur."""
    bandes = {}  # index de ligne -> {secteur: texte}
    for s in S:
        prec = None
        for k, p in enumerate(prods):
            if not dispo(p, s):
                continue
            if p["prix"][s] != prec:
                prec = p["prix"][s]
                if len(prec) == 1:
                    t = f'{lib_format(list(prec)[0])} seulement {eur(list(prec.values())[0])}'
                else:
                    t = " · ".join(f'{lib_format(a)} {eur(b)}' for a, b in prec.items())
                bandes.setdefault(k, {})[s] = t
    r = ""
    for k, p in enumerate(prods):
        if k in bandes:
            b = var(lambda s: bandes[k].get(s, ""), tag="li", cls="ct-bande")
            r += (b if b.startswith("<li") else f'<li class="ct-bande">{b}</li>') + "\n"
        r += ligne(p)
    return r


def bloc_pates():
    pa = m["pates"]

    def liste(fn, cls):
        # une <ul> par carte quand les secteurs diffèrent (jamais de <div> dans une liste)
        return var(lambda s: "\x00" + fn(s), tag="ul", cls=cls).replace("\x00", "") if len({fn(s) for s in S}) > 1 else f'<ul class="{cls}">{fn(S[0])}</ul>'

    def bases(s):
        r = ""
        for b in pa["bases"]:
            ch = ", ".join(e(c["nom"]) + (f' (+ {eur(c["supplement"])})' if c["supplement"] else "") for c in b["choix"][s])
            r += (f'<li class="ct-l ct-l--fixe"><span class="ct-l__t"><span class="ct-l__nom"><b>{e(b["nom"])}</b></span>'
                  f'<span class="ct-l__c">{e(b["choix_libelle"])} : {ch}</span>'
                  f'<span class="ct-px ct-px--u"><b>{eur(b["prix"])}</b></span></span></li>')
        return r

    def sauces(s):
        r = ""
        for x in pa["sauces"]:
            if not x["disponible"][s]:
                continue
            ps = (x.get("par_secteur") or {}).get(s) or {}
            det = ps.get("detail", x.get("detail"))
            mq = ""
            if (x.get("halal") or {}).get(s):
                mq += f'<b class="ct-m ct-m--e" role="img" aria-label="{T_ETOILE}">✱</b>'
            if x.get("piment"):
                mq += f'<b class="ct-m ct-m--p" role="img" aria-label="{T_PIMENT}">{PIMENT}</b>'
            r += (f'<li data-sauce="{x["id"]}"><span><b>{e(x["nom"])}</b>{(" " + mq) if mq else ""}'
                  f'{("<small>" + e(det) + "</small>") if det else ""}</span><span class="ct-plus-px">+ {eur(x["supplement"])}</span></li>')
        return r

    def fromages(s):
        f = pa["fromages"]
        t = f'1 fromage compris : {e(", ".join(f["choix"]))}. Le 2ᵉ + {eur(f["deuxieme_supplement"])}.'
        g = f["gratine"]["supplement"][s]
        if g is not None:
            t += f' {e(f["gratine"]["libelle"])} + {eur(g)}.'
        return t
    return (f'<section class="ct-cat" id="carte-pates" data-cat="pates" aria-labelledby="carte-pates-t">\n'
            f'<header class="ct-cat__tete"><h3 id="carte-pates-t">{e(pa["titre"])}</h3>'
            f'<p>Pâtes ou raviolis + 1 sauce + 1 fromage. {e(pa["mention"])} {e(pa["mention_sauces"])}</p></header>\n'
            f'{liste(bases, "ct-liste")}\n'
            f'<h4 class="ct-cat__st">La sauce</h4>\n{liste(sauces, "ct-sauces")}\n'
            f'<h4 class="ct-cat__st">Le fromage</h4>\n<p class="ct-cat__p">{var(fromages)}</p>\n'
            '<p class="ct-filtre-note" data-note-pates hidden>Pâtes : composition des sauces non imprimée, demandez au restaurant.</p>\n'
            f'<p class="js-seul"><a class="ct-bouton ct-bouton--plein" href="#/pates">Composer mes pâtes{FLECHE}</a></p>\n'
            '</section>\n')


def toute_la_carte():
    r = ('<section class="ct-vue ct-carte" id="carte" aria-labelledby="carte-t">\n<div class="ct-boite">\n<div class="ct-carte__cote">\n'
         '<header class="ct-carte__tete"><p class="ct-sur">' + var(lambda s: f'Carte de {e(SNOM[s])}') + '</p>'
         '<h2 id="carte-t" tabindex="-1">Toute la carte</h2></header>\n')
    filtres = "".join(
        f'<label class="ct-coche"><input type="checkbox" name="f" value="{f["id"]}"><span>{e(f["libelle"])}<span class="sr"> ({e(f["precision"])})</span></span></label>'
        for f in ED["filtres"])
    notes = "".join(f'<p class="ct-filtre-note" data-note="{f["id"]}" hidden>{e(f["libelle"])} : {e(f["precision"])}. {e(f["note"])}</p>' for f in ED["filtres"])
    tris = "".join(
        f'<label class="ct-coche ct-coche--r"><input type="radio" name="tri" value="{t["id"]}"{" checked" if k == 0 else ""}><span>{e(t["libelle"])}</span></label>'
        for k, t in enumerate(ED["tris"]))
    puces = "".join(f'<a class="ct-puce" href="#carte-{c["id"]}">{e(c["nom"].replace(" fraîches", ""))}</a>' for c in m["categories"])
    r += ('<form class="ct-outils js-seul" id="carte-outils" role="search" aria-label="Chercher et filtrer dans la carte">\n'
          '<label class="ct-cherche"><span>Chercher un plat, un ingrédient ou un numéro</span>'
          '<input type="search" id="carte-q" name="q" autocomplete="off" enterkeyhint="search" spellcheck="false"></label>\n'
          f'<fieldset class="ct-filtres"><legend class="sr">Filtres</legend>{filtres}</fieldset>\n'
          f'<fieldset class="ct-filtres ct-filtres--tri"><legend class="sr">Tri</legend>{tris}</fieldset>\n'
          f'{notes}<p class="ct-etat" id="carte-etat" aria-live="polite"></p>\n</form>\n'
          f'<nav class="ct-puces" aria-label="Catégories de la carte">{puces}</nav>\n'
          f'<p class="ct-mention">{e(m["mention_prix"])}</p>\n'
          f'<p class="ct-legende"><span><b class="ct-m ct-m--e" aria-hidden="true">✱</b> {T_ETOILE}</span>'
          f'<span><b class="ct-m ct-m--p" aria-hidden="true">{PIMENT}</b> {T_PIMENT}</span>'
          f'<span><b class="ct-m ct-m--c" aria-hidden="true">△</b> {T_CALZONE}</span></p>\n</div>\n'
          '<div class="ct-carte__liste">\n<div class="ct-vide" id="carte-vide" hidden></div>\n')
    for c in m["categories"]:
        if c.get("compose"):
            r += bloc_pates()
            continue
        prods = [p for p in m["produits"] if p["cat"] == c["id"]]
        if c["id"] == "pizzas":
            prods.sort(key=lambda p: (p["numero"], [dispo(p, s) for s in S].index(True)))
            nums = [p["numero"] for p in prods]
            sous = f'N° {min(nums)} à {max(nums)} · {e(c["base_imprimee"])}'
            corps = bandes_et_lignes(prods)
        else:
            sous = e(c.get("base_imprimee") or c.get("mention") or "")
            corps = "".join(ligne(p) for p in prods)
        r += (f'<section class="ct-cat" id="carte-{c["id"]}" data-cat="{c["id"]}" aria-labelledby="carte-{c["id"]}-t">\n'
              f'<header class="ct-cat__tete"><h3 id="carte-{c["id"]}-t">{e(c["nom"])}</h3>{("<p>" + sous + "</p>") if sous else ""}</header>\n'
              f'<ul class="ct-liste">\n{corps}</ul>\n</section>\n')
        if c["id"] == "flamms":
            r += ('<section class="ct-cat ct-cat--options" id="carte-options" aria-labelledby="carte-options-t">\n'
                  '<header class="ct-cat__tete"><h3 id="carte-options-t">Pâte et suppléments</h3>'
                  '<p>Pizzas et flamms. Suppléments de la carte publiée.</p></header>\n' + options_table() + "\n</section>\n")
    return r + "</div>\n</div>\n</section>\n"


# ---------------------------------------------------------------- 6. Informations
def infos():
    li = m["livraison_imprimee"]

    def livraison(s):
        d = li[s]
        if d.get("texte_imprime"):
            return "<ul>" + "".join(f"<li>{e(t)}</li>" for t in d["texte_imprime"]) + "</ul>"
        return "<ul>" + "".join(
            f'<li><b>{e(p["titre_imprime"].capitalize())}</b> {e(p["condition_imprimee"].lower())}<br>{e(", ".join(c for c in p["communes_imprimees"]))}</li>'
            for p in d["paliers"]) + "</ul>"
    pa = m["paiement_imprime"]
    cb = var(lambda s: e((pa["carte_en_livraison"][s] or "").capitalize() + ("." if pa["carte_en_livraison"][s] else "")))
    tels = "".join(
        f'<li><a class="ct-tel" href="tel:{e(s["tel_lien"])}"><span>{e(s["nom"])}</span><b>{e(s["telephone"])}</b></a></li>' for s in m["secteurs"])
    mi = m["mentions_imprimees"]
    return f'''<section class="ct-infos" id="infos" aria-labelledby="infos-t">
<div class="ct-boite">
<h2 id="infos-t" class="ct-sur">À savoir</h2>
<div class="ct-infos__grille">
<div class="ct-info ct-info--appel"><h3>Pour commander, appelez votre restaurant&nbsp;:</h3><ul class="ct-tels">{tels}</ul>
<p>Rien n’est envoyé par le site&nbsp;: vous appelez le restaurant, ticket sous les yeux.</p></div>
<div class="ct-info"><h3>Livraison</h3><p class="ct-info__m">{e(li["mention"])}</p>{var(livraison, tag="div")}</div>
<div class="ct-info"><h3>Paiement</h3><p class="ct-info__m">Moyens imprimés sur la carte, à confirmer.</p><p>{e(", ".join(pa["moyens"]))}. {cb}</p></div>
<div class="ct-info"><h3>Mentions de la carte</h3><p>{e(mi["photos"])}</p><p>{e(mi["alcool"])}</p><p>D’après la composition imprimée. Pour une allergie, demandez au restaurant.</p></div>
</div>
</div>
</section>
'''


def tout():
    return "\n" + entree() + envies() + collections() + toute_la_carte() + infos()


def main():
    page = PAGE.read_text(encoding="utf-8")
    if DEBUT not in page or FIN not in page:
        sys.exit("Marqueurs gen:carte absents de carte.html.")
    a, reste = page.split(DEBUT, 1)
    _, b = reste.split(FIN, 1)
    neuf = a + DEBUT + tout() + FIN + b
    if "--verifier" in sys.argv:
        if neuf != page:
            sys.exit("carte.html n'est pas à jour : relancer docs/donnees/generer_carte.py")
        print("carte.html est à jour.")
        return
    PAGE.write_text(neuf, encoding="utf-8")
    n = neuf.count('class="ct-l"')
    print(f"carte.html : {len(neuf.encode()) / 1024:.1f} Ko, {n} lignes de produit écrites.")


if __name__ == "__main__":
    main()
