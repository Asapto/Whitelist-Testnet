#!/usr/bin/env python3
"""Génère les tableaux d'affectation et les CSV de menu engineering à partir du catalogue vérifié,
puis les insère entre les marqueurs <!-- gen:nom --> ... <!-- /gen:nom --> des documents.
Lancer depuis n'importe où :  python3 docs/carte/construire_strategie.py
Le catalogue lu est docs/donnees/catalogue.json ; rien d'autre n'est lu."""
import json, csv, re, os, sys
ROOT = os.path.dirname(os.path.abspath(__file__))  # docs/carte
CAT = os.path.join(os.path.dirname(ROOT), 'donnees', 'catalogue.json')
d = json.load(open(CAT, encoding='utf-8'))
P = {p['id']: p for p in d['produits']}
SECT = ['forbach', 'merlebach', 'saint-avold']
SN = {'forbach': 'F', 'merlebach': 'B', 'saint-avold': 'SA'}

# ---- maisons (une seule par produit) -------------------------------------------------
HOMES = [
 ('signatures', 'Les Signatures', 'pizza', 'Base ou pâte imprimée différente de « sauce tomate et fromage », ou nom de la maison'),
 ('classiques', 'Les Classiques', 'pizza', 'Jambon pour seule charcuterie (la Reine et ses variations) ; la n° 1 y est rangée avec la Reine'),
 ('gourmandes', 'Les Gourmandes', 'pizza', 'Salami, chorizo ou jambon de Parme dans la composition'),
 ('intenses', 'Les Intenses', 'pizza', 'Bœuf haché, poulet, kebab, merguez ou saucisse turque, sans charcuterie'),
 ('mer-jardin', 'Mer & Jardin', 'pizza', 'Ni viande ni charcuterie dans la composition : poisson, fruits de mer, légumes ou fromages'),
 ('composer', 'Composer mon carré', 'pizza', 'Recette choisie par le client (n° 29) ; porte aussi les options réelles'),
 ('flamms', 'Les Flamms', 'flamm', 'Catégorie imprimée « Flamms », base crème fraîche'),
 ('atelier', 'L’Atelier italien', 'cuisine', 'Pâtes fraîches composées, escalopes (servies avec pâtes fraîches et salade), spécialités'),
 ('salades', 'Les Salades', 'salade', 'Catégorie imprimée « Salades »'),
 ('desserts', 'Les Desserts', 'dessert', 'Catégorie imprimée « Desserts »'),
 ('boissons', 'Les Boissons', 'boisson', 'Catégorie imprimée « Boissons »'),
]
PIZZA_HOME = {
 'signatures': [27.1, 30, 33, 34, 35],
 'classiques': [2, 1, 6, 8, 12, 20, 19, 15, 13, 11],
 'gourmandes': [7, 10, 18, 23, 17, 24],
 'intenses': [14, 21, 27.2, 25, 26, 31, 32],
 'mer-jardin': [4, 9, 3, 22, 5, 16, 28],
 'composer': [29],
}
def pid(n):
    if n == 27.1: return 'pizza-27-carbo'
    if n == 27.2: return 'pizza-27-sucuk'
    return [i for i, p in P.items() if p['categorie'] == 'pizza' and p['numero'] == n][0]
ASSIGN = {}
for h, nums in PIZZA_HOME.items():
    for n in nums:
        i = pid(n); assert i not in ASSIGN, i; ASSIGN[i] = h
for i, p in P.items():
    c = p['categorie']
    if c == 'pizza': continue
    h = {'flamm': 'flamms', 'viande': 'atelier', 'specialite': 'atelier', 'salade': 'salades', 'dessert': 'desserts', 'boisson': 'boissons'}[c]
    assert i not in ASSIGN; ASSIGN[i] = h
assert set(ASSIGN) == set(P), set(P) - set(ASSIGN)
assert len(ASSIGN) == 79

def eur(v):
    if v is None: return ''
    s = ('%.2f' % v).replace('.', ',')
    return s
def prix_txt(p, s):
    pr = (p.get('prix_par_secteur') or {}).get(s)
    if not pr: return 'absent'
    if set(pr) <= {'29', '40', '40x60'}:
        return ' / '.join(eur(pr[k]) for k in ('29', '40', '40x60') if k in pr) + ' €'
    if list(pr) == ['unique']: return eur(pr['unique']) + ' €'
    return ' ; '.join('%s : %s €' % (k, eur(v)) for k, v in pr.items())
def prix_cell(p):
    t = [prix_txt(p, s) for s in SECT]
    if t[0] == t[1] == t[2]: return t[0] + ' (trois dépliants)'
    return ' · '.join('%s %s' % (SN[s], x) for s, x in zip(SECT, t))
def dispo(p):
    ok = [SN[s] for s in SECT if p['disponible'].get(s)]
    return 'F, B, SA' if len(ok) == 3 else ', '.join(ok) + ' seulement'
def marks(p):
    out = []
    h = [SN[s] for s in SECT if p['marques']['halal_etoile_verte'].get(s)]
    if h:
        pres = [SN[s] for s in SECT if p['disponible'].get(s)]
        out.append('étoile halal ✱ ' + ('(partout où il figure)' if h == pres else '(%s seulement)' % ', '.join(h)))
    if p.get('sans_viande_ni_poisson') is True: out.append('sans viande ni poisson (d’après la composition)')
    pi = [SN[s] for s in SECT if p['marques']['piment'].get(s)]
    if pi: out.append('pictogramme piment (%s)' % ', '.join(pi))
    return ' ; '.join(out) or '-'
def name(p):
    n = p['nom']
    return ('n° %d %s' % (p['numero'], n)) if p.get('numero') else n

# ---- tableau d'affectation ------------------------------------------------------------
L = []
order = {h[0]: k for k, h in enumerate(HOMES)}
for hid, hname, _, rule in HOMES:
    ids = [i for i in P if ASSIGN[i] == hid]
    if hid in PIZZA_HOME: ids = [pid(n) for n in PIZZA_HOME[hid]]
    nb = {s: sum(1 for i in ids if P[i]['disponible'].get(s)) for s in SECT}
    L.append('#### %s : %d produits (F %d · B %d · SA %d)\n' % (hname, len(ids), nb['forbach'], nb['merlebach'], nb['saint-avold']))
    L.append('Règle d’affectation : %s.\n' % rule)
    L.append('| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |')
    L.append('|---|---|---|---|')
    for i in ids:
        p = P[i]
        L.append('| %s | %s | %s | %s |' % (name(p), p.get('composition_imprimee') or '(aucune composition imprimée)', dispo(p), marks(p)))
    if hid == 'atelier':
        pf = d['pates_fraiches']
        L.append('| Pâtes fraîches composées | %s. Formes : %s. Raviolis : %s. Sauces : %s | F, B, SA (Scampi : F, B seulement) | étoile halal ✱ sur les sauces Bolognaise et Crème champignons - poulet mariné ; pictogramme piment sur Arrabbiata |' % (
            pf['structure_imprimee'], ', '.join(pf['bases'][0]['formes']), ', '.join(f['nom'] for f in pf['bases'][1]['farces']), ', '.join(s['nom'] for s in pf['sauces'])))
    L.append('')
counts = {h[0]: sum(1 for i in ASSIGN.values() if i == h[0]) for h in HOMES}
L.append('Contrôle (script `construire_strategie.py`) : %d produits du catalogue, %d affectés, chacun une seule fois (%s), plus le bloc composé des pâtes fraîches rangé dans L’Atelier italien.' % (
    len(P), len(ASSIGN), ' ; '.join('%s %d' % (h[1], counts[h[0]]) for h in HOMES)))
FRAG = {'affectation': '\n'.join(L)}

# ---- listes de produits pour les intentions (vérifie les identifiants) ------------------
INTENT = {
 'classique': ['pizza-02-reine', 'pizza-01-napolitaine', 'flamm-flamm', 'specialite-lasagnes-bolognaise'],
 'decouvrir': ['pizza-30-o-cadre', 'pizza-33-poivre', 'pizza-27-carbo', 'flamm-carbo', 'pizza-15-chevre-miel', 'pizza-28-saumon', 'pizza-25-kebab', 'flamm-saint-jacques', 'specialite-arancina-a-la-viande'],
 'genereux': ['pizza-35-kansas', 'pizza-34-bacon', 'pizza-17-dynamite', 'pizza-31-texane', 'pizza-25-kebab', 'pizza-11-quatre-saisons', 'pizza-22-saint-tropez', 'pizza-09-vegetarienne', 'flamm-raclette', 'viande-escalope-panee'],
 'relever': ['pizza-03-sicilienne', 'pizza-33-poivre', 'pizza-32-dijonnaise', 'pizza-35-kansas', 'pizza-31-texane', 'pizza-26-poulet', 'pizza-10-chorizo', 'pizza-17-dynamite', 'pizza-21-orientale', 'pizza-27-sucuk'],
 'composer': ['pizza-29-speciale'],
}
for k, ids in INTENT.items():
    rows = ['| Produit | Maison | Composition imprimée | Prix | Dépliants |', '|---|---|---|---|---|']
    for i in ids:
        p = P[i]
        hn = [h[1] for h in HOMES if h[0] == ASSIGN[i]][0]
        rows.append('| %s | %s | %s | %s | %s |' % (name(p), hn, p.get('composition_imprimee') or '(aucune composition imprimée)', prix_cell(p), dispo(p)))
    FRAG['intent-' + k] = '\n'.join(rows)

# ---- CSV ---------------------------------------------------------------------------------
EMPTY = ['periode_du', 'periode_au', 'secteur_analyse', 'taille_analysee', 'quantite_vendue', 'prix_vente_ttc', 'taux_tva_pct',
         'prix_vente_ht', 'cout_matiere_ht', 'marge_unitaire_ht', 'cout_matiere_pct', 'marge_totale_ht', 'part_mix_pct',
         'seuil_popularite_pct', 'marge_moyenne_ponderee_ht', 'popularite_H_B', 'rentabilite_H_B', 'classe',
         'temps_preparation_s', 'part_commandes_personnalisees_pct', 'decision']
PC = ['prix_%s_%s' % (s, t) for s in SECT for t in ('29', '40', '40x60', 'unique')]
head = ['type_ligne', 'id', 'numero', 'nom', 'categorie', 'collection', 'composition_imprimee', 'depliants', 'halal_etoile_verte', 'sans_viande_ni_poisson'] + PC + ['autres_formats_imprimes', 'source_prix'] + EMPTY
rows = []; long = []
LH = ['secteur', 'type_ligne', 'id', 'numero', 'nom', 'categorie', 'collection', 'taille_ou_format', 'prix_ttc_imprime'] + EMPTY[4:]
def add(type_, id_, num, nom, cat, coll, comp, prix_par_secteur, halal='', svp='', dep=None):
    r = {k: '' for k in head}
    r.update(type_ligne=type_, id=id_, numero=num or '', nom=nom, categorie=cat, collection=coll, composition_imprimee=comp or '',
             halal_etoile_verte=halal, sans_viande_ni_poisson=svp, source_prix='dépliant non daté ; à confirmer (tarifs_valides = false)')
    autres = []
    pres = []
    for s in SECT:
        pr = prix_par_secteur.get(s)
        if not pr: continue
        pres.append(SN[s])
        for t, v in pr.items():
            if t in ('29', '40', '40x60', 'unique'):
                r['prix_%s_%s' % (s, t)] = '%.2f' % v
            else:
                autres.append('%s %s : %.2f' % (SN[s], t, v))
            lr = {k: '' for k in LH}
            lr.update(secteur=s, type_ligne=type_, id=id_, numero=num or '', nom=nom, categorie=cat, collection=coll,
                      taille_ou_format=(t + (' cm' if t in ('29', '40', '40x60') else '')), prix_ttc_imprime='%.2f' % v)
            long.append(lr)
    r['autres_formats_imprimes'] = ' | '.join(autres)
    r['depliants'] = dep or ' '.join(pres)
    rows.append(r)
HN = {h[0]: h[1] for h in HOMES}
for hid, *_ in HOMES:
    ids = [pid(n) for n in PIZZA_HOME[hid]] if hid in PIZZA_HOME else [i for i in P if ASSIGN[i] == hid]
    for i in ids:
        p = P[i]
        h = ' '.join(SN[s] for s in SECT if p['marques']['halal_etoile_verte'].get(s))
        svp = {True: 'oui (d’après la composition)', False: 'non', None: ''}[p.get('sans_viande_ni_poisson')]
        add('produit', i, p.get('numero'), p['nom'], p['categorie'], HN[hid], p.get('composition_imprimee'),
            {s: v for s, v in (p.get('prix_par_secteur') or {}).items() if v}, h, svp)
pf = d['pates_fraiches']
for b in pf['bases']:
    add('produit composé (base)', 'pates-base-' + b['id'], '', b['nom'] + ' (base, + 1 sauce + 1 fromage)', 'pates', HN['atelier'],
        ', '.join(b.get('formes') or [f['nom'] for f in b['farces']]), {s: {'unique': b['prix']} for s in SECT})
for s_ in pf['sauces']:
    add('composant (supplément de sauce)', s_['id'], '', 'Sauce ' + s_['nom'], 'pates', HN['atelier'], s_.get('detail_imprime'),
        {s: {'unique': s_['supplement']} for s in SECT if s_['disponible'].get(s)},
        ' '.join(SN[s] for s in SECT if s_['halal_etoile_verte'].get(s)))
add('option', 'raviolis-farce-saumon', '', 'Raviolis : farce saumon (supplément)', 'pates', HN['atelier'], '', {s: {'unique': 1.7} for s in SECT})
add('option', 'pates-2e-fromage', '', 'Pâtes : 2e fromage (supplément)', 'pates', HN['atelier'], '', {s: {'unique': 0.5} for s in SECT})
add('option', 'pates-gratine-au-four', '', 'Pâtes : gratiné au four (supplément)', 'pates', HN['atelier'], '', {s: {'unique': 1.0} for s in ('merlebach', 'saint-avold')})
R = d['regles']
add('option', 'calzone', '', 'Format calzone (Forbach) / pâte épaisse ou calzone (Betting, Saint-Avold)', 'option pizza-flamm', HN['composer'], '',
    {'forbach': {'unique': 1.5}, 'merlebach': {k: float(v) for k, v in R['calzone']['merlebach']['supplement'].items()}, 'saint-avold': {k: float(v) for k, v in R['calzone']['saint-avold']['supplement'].items()}})
add('option', 'double-pate-fromage', '', 'Supplément double pâte fromage', 'option pizza-flamm', HN['composer'], '',
    {'forbach': {'unique': 2.0}, 'merlebach': {k: float(v) for k, v in R['double_pate_fromage']['merlebach']['prix'].items()}, 'saint-avold': {k: float(v) for k, v in R['double_pate_fromage']['saint-avold']['prix'].items()}})
sup = R['supplements_ingredients']
labels = {}
for s in SECT:
    for e in sup[s]:
        key = e['prix']['29']
        labels.setdefault(key, {})[s] = e
for key in sorted(labels):
    lab = ' ; '.join('%s : %s' % (SN[s], e['libelle_imprime']) for s, e in labels[key].items())
    add('option', 'supplement-ingredient-%d' % key, '', 'Supplément ingrédient pizzas / flamms (%s)' % lab, 'option pizza-flamm', HN['composer'], '',
        {s: {k: float(v) for k, v in e['prix'].items()} for s, e in labels[key].items()})
OUT = ROOT
with open(os.path.join(OUT, 'menu-engineering.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=head); w.writeheader(); w.writerows(rows)
with open(os.path.join(OUT, 'menu-engineering-lignes.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=LH); w.writeheader(); w.writerows(long)
nprod = sum(1 for r in rows if r['type_ligne'] == 'produit')
FRAG['csv-stats'] = ('`menu-engineering.csv` : %d lignes, dont %d produits du catalogue, %d lignes de pâtes composées (2 bases, %d sauces) et %d options. '
    '`menu-engineering-lignes.csv` : %d lignes produit x secteur x taille (Forbach %d, Betting %d, Saint-Avold %d).') % (
    len(rows), nprod, 2 + len(pf['sauces']), len(pf['sauces']), sum(1 for r in rows if r['type_ligne'] == 'option'),
    len(long), *[sum(1 for l in long if l['secteur'] == s) for s in SECT])
# seuils de popularité par catégorie et par secteur (70 % de la part équitable)
cats = [('pizza', 'Pizzas'), ('flamm', 'Flamms'), ('pates-sauces', 'Pâtes : sauces'), ('viande', 'Escalopes'), ('salade', 'Salades'), ('dessert', 'Desserts'), ('boisson', 'Boissons')]
t = ['| Famille analysée | N Forbach | Seuil | N Betting | Seuil | N Saint-Avold | Seuil |', '|---|---|---|---|---|---|---|']
for c, lab in cats:
    cells = []
    for s in SECT:
        if c == 'pates-sauces': n = sum(1 for x in pf['sauces'] if x['disponible'].get(s))
        else: n = sum(1 for p in P.values() if p['categorie'] == c and p['disponible'].get(s))
        cells += [str(n), ('%.2f %%' % (70.0 / n)).replace('.', ',')]
    t.append('| %s | %s |' % (lab, ' | '.join(cells)))
FRAG['seuils'] = '\n'.join(t)

for fn in ('STRATEGIES.md', 'CONCEPTS.md', 'MENU_ENGINEERING.md', 'UX_DECOUVERTE.md'):
    path = os.path.join(OUT, fn)
    if not os.path.exists(path): continue
    s = open(path, encoding='utf-8').read()
    for k, v in FRAG.items():
        pat = re.compile(r'(<!-- gen:%s -->)(.*?)(<!-- /gen:%s -->)' % (re.escape(k), re.escape(k)), re.S)
        s, n = pat.subn(lambda m: m.group(1) + '\n' + v + '\n' + m.group(3), s)
    left = re.findall(r'<!-- gen:([\w-]+) -->', s)
    miss = [k for k in left if k not in FRAG]
    if miss: print('marqueurs inconnus dans', fn, miss)
    open(path, 'w', encoding='utf-8').write(s)
print(FRAG['csv-stats']); print(FRAG['seuils']); print(FRAG['affectation'][-400:])
