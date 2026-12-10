# Audit de la carte O’Cadre

Construit le 3 décembre 2026 à partir des trois dépliants scannés (Forbach, Betting / Freyming-Merlebach, Saint-Avold). Données : `../donnees/catalogue.json`. Tableaux calculés : `ingredients.csv`, `similarites.csv`. Les scripts de transcription et d’analyse (`build_catalogue.py`, `analyse.py`, `finalise.py`), leurs fichiers intermédiaires et les recadrages des scans ne sont pas joints au site : ils dépendent des scans, restés dans le dossier de travail de la refonte.

> **Mise à jour du 4 décembre 2026, après la construction du site.** Le catalogue n’a pas changé depuis cet audit : `python3 docs/donnees/valider_menu.py` recompte 79 produits et 539 prix identiques entre `catalogue.json` et `assets/data/menu.json`. La relecture des données sur les scans a conduit à quatre corrections de présentation, sans toucher un chiffre : chaque carte affiche le nom imprimé sur son dépliant (« Pizza dessert », « Arancini à la viande », « Poulet mariné » à Betting et Saint-Avold) ; les suppléments calzone et double pâte de Forbach, imprimés une seule fois sans taille, portent « à confirmer » en 40 cm et en 40x60 cm ; le classement des ingrédients en « légumes » ou « viande/poisson » est dit « proposé par le site » ; la collection Les Classiques n’est plus décrite par « jambon, champignons, olives » (la n° 13 n’a pas de champignons) mais par sa règle réelle (du jambon, sans autre charcuterie ni viande).

## 0. Ce qui est vérifié et ce qui ne l’est pas

Deux statuts sont utilisés dans tout le document.

- **Vérifié sur le dépliant** : noms, compositions, prix, tailles, marques (étoile halal, piment, triangle calzone), suppléments, livraison, paiement. Tout ce qui en découle par calcul (fréquences, similarités, prix au cm²) est exact pour le dépliant, sous les hypothèses indiquées.
- **Hypothèse** : toute interprétation. Sont des hypothèses dans ce document : la normalisation des ingrédients, les surfaces des pizzas, et les quatre colonnes de jugement du tableau par produit (singularité, voisins utiles, potentiel de différenciation, complexité opérationnelle présumée). Elles sont signalées par *(hypothèse)* ou *(jugement)*.

Ce que l’audit ne contient pas, faute de source : ventes, popularité, marges, coûts matière, temps de préparation, avis clients, fournisseurs. Aucun produit n’est qualifié de « meilleure vente ».

**Contrôle des lectures.** Forbach a été lu deux fois indépendamment ; le diff par script porte sur 365 champs, 364 sont identiques, le dernier est un libellé de transcription et non une lecture différente. Betting et Saint-Avold ont été lus une fois. J’ai recadré et relu les zones de prix et de composition des trois dépliants (`work/crops`) : aucun écart avec les lectures, aucun chiffre illisible. Une réserve : le verso de Saint-Avold a été relu sur la page entière, pas sur recadrages agrandis.

**Les dépliants ne sont pas datés.** Les trois grilles de prix diffèrent. On ne sait pas laquelle est en vigueur ; sur le site, les prix restent « prix de la carte publiée par le restaurant, confirmés à la commande ».

**Jeu de référence.** Sauf mention contraire, les calculs sur les pizzas portent sur les 35 pizzas du dépliant Forbach. Betting et Saint-Avold ont les mêmes 35 numéros, avec quatre recettes imprimées différemment (n° 3, 27, 34, 35) : voir § 7.

## 1. La carte en chiffres (vérifié, calculé)

| Catégorie | Forbach | Betting | Saint-Avold |
|---|---|---|---|
| Pizzas numérotées | 35 (35,7 %) | 35 (36,5 %) | 35 (36,8 %) |
| Flamms | 8 (8,2 %) | 9 (9,4 %) | 9 (9,5 %) |
| Pâtes fraîches : lignes de choix (formes + farces + sauces + fromages) | 23 (23,5 %) | 24 (25,0 %) | 23 (24,2 %) |
| Viandes | 5 (5,1 %) | 5 (5,2 %) | 4 (4,2 %) |
| Salades | 9 (9,2 %) | 10 (10,4 %) | 10 (10,5 %) |
| Spécialités | 2 (2,0 %) | 2 (2,1 %) | 2 (2,1 %) |
| Desserts | 4 (4,1 %) | 2 (2,1 %) | 3 (3,2 %) |
| Boissons | 12 (12,2 %) | 9 (9,4 %) | 9 (9,5 %) |
| **Total des lignes** | **98** | **96** | **95** |
| Combinaisons produit x taille, pizzas + flamms | 125 | 128 | 128 |
| Combinaisons de pâtes (base x sauce x 1 fromage) | 297 | 396 | 360 |

Lecture : les pizzas pèsent un peu plus du tiers des lignes de la carte, et 33 pizzas sur 35 se déclinent en trois tailles. Pizzas et flamms font 125 combinaisons produit x taille à Forbach, alors que la grille des pizzas n’utilise que cinq lignes de prix.

Fourchettes de prix par catégorie (plus petite taille ou prix unique) :

| Catégorie | Forbach | Betting | Saint-Avold |
|---|---|---|---|
| Pizzas numérotées | 8 à 11 € (médiane 9,80 €) | 8 à 11 € (médiane 9,80 €) | 8 à 11 € (médiane 9,80 €) |
| Flamms | 8 à 12 € (médiane 10,25 €) | 8,50 à 12 € (médiane 10,50 €) | 8,50 à 12 € (médiane 10,50 €) |
| Viandes | 12,90 à 14,90 € (médiane 14,50 €) | 12,90 à 14,50 € (médiane 14,50 €) | 12,90 à 14,50 € (médiane 14,50 €) |
| Salades | 3 à 12 € (médiane 10,50 €) | 3 à 13,50 € (médiane 12 €) | 3 à 13,50 € (médiane 12 €) |
| Spécialités | 12,80 à 13,80 € (médiane 13,30 €) | 12,80 à 13,80 € (médiane 13,30 €) | 12,80 à 13,80 € (médiane 13,30 €) |
| Desserts | 3 à 11 € (médiane 4,50 €) | 4 à 11 € (médiane 7,50 €) | 4,50 à 11 € (médiane 4,50 €) |
| Boissons | 2 à 11,80 € (médiane 3,80 €) | 2 à 12,80 € (médiane 3,80 €) | 2 à 12,80 € (médiane 3,80 €) |
| Pâtes fraîches composées | 10,80 à 17,50 € | 10,80 à 18,50 € | 10,80 à 18,50 € |

Pâtes : minimum = pâtes 9,80 € + sauce à 1 € ; maximum = raviolis au saumon (10,80 + 1,70 €) + sauce à 5 € (+ « gratiné au four » 1 € à Betting et Saint-Avold), hors 2e fromage.

## 2. Échelle des prix des pizzas (vérifié, calculé)

### 2.1 Paliers

| Palier | N° | Nb | Forbach 29 / 40 / 40x60 | Betting | Saint-Avold |
|---|---|---|---|---|---|
| 1 | 1-2 | 2 | 8 / 16 / 23 € | 8 / 16 / 23 € | 8 / 16 / 23 € |
| 2 | 3-13 | 11 | 9,50 / 19 / 26 € | 9,50 / 19 / 27 € | 9,50 / 19 / 28 € |
| 3 | 14-24 | 11 | 9,80 / 19 / 28 € | 9,80 / 19,50 / 28,50 € | 9,80 / 19,50 / 28,50 € |
| 4 | 25-33 | 9 | 10,50 / 19,50 / 29 € | 10,50 / 21 / 30 € | 10,50 / 21 / 29,50 € |
| 29 cm uniquement | 34-35 | 2 | 11 € | 11 € | 11 € |

- En 29 cm, la grille est **identique sur les trois dépliants** : 8 / 9,50 / 9,80 / 10,50 / 11 €. Les écarts entre secteurs ne portent que sur les 40 cm et 40x60 cm.
- En 29 cm, 31 pizzas sur 35 coûtent entre 9,50 et 10,50 € : la fourchette utile est de 1 €. Les écarts entre paliers sont de 1,50 €, 0,30 €, 0,70 €, 0,50 € (Forbach, 29 cm).
- Paliers 2 et 3 : 0,30 € d’écart en 29 cm, et à Forbach **le même prix en 40 cm** (19 €). À Forbach, le palier 3 ne se distingue du palier 2 que par 0,30 € en 29 cm et 2 € en 40x60 cm.
- Le prix n’exprime donc presque rien de la recette : une Bolognaise (une garniture) et une Dynamite (six garnitures) sont au même palier 3.

### 2.2 Prix au cm²

**Hypothèse de surface.** Les dépliants n’impriment pas le mot « carré » : ils donnent « 29 cm » et « 40 cm » par une seule cote et « 40x60 cm » par deux. Les photos des dépliants montrent des pizzas à bords droits et à angles droits (22, 24, 17, 11, flamms, couverture Betting) et une grande pizza rectangulaire. Je suppose donc 29 x 29 = 841 cm², 40 x 40 = 1 600 cm², 40 x 60 = 2 400 cm². Rapports de surface : 40 = 1,90 x la 29 ; 40x60 = 2,85 x la 29 et 1,5 x la 40. Si la 29 cm n’était pas carrée, ce tableau serait faux.

| Secteur | Palier | Centimes par cm² : 29 / 40 / 40x60 | Prix 40 ÷ prix 29 | Prix 40x60 ÷ prix 29 | Indice cm² de la 40 (29 = 100) | Indice cm² de la 40x60 |
|---|---|---|---|---|---|---|
| Forbach | 1-2 | 0,95 / 1,00 / 0,96 | 2,00 | 2,88 | 105,2 | 100,7 |
| Forbach | 3-13 | 1,13 / 1,19 / 1,08 | 2,00 | 2,74 | 105,1 | 95,8 |
| Forbach | 14-24 | 1,17 / 1,19 / 1,17 | 1,94 | 2,86 | 102,0 | 100,2 |
| Forbach | 25-33 | 1,25 / 1,22 / 1,21 | 1,86 | 2,76 | 97,6 | 96,7 |
| Forbach | 34-35 | 1,31 (29 cm seulement) | - | - | - | - |
| Betting | 1-2 | 0,95 / 1,00 / 0,96 | 2,00 | 2,88 | 105,2 | 100,7 |
| Betting | 3-13 | 1,13 / 1,19 / 1,12 | 2,00 | 2,84 | 105,1 | 99,6 |
| Betting | 14-24 | 1,17 / 1,22 / 1,19 | 1,99 | 2,91 | 104,6 | 102,0 |
| Betting | 25-33 | 1,25 / 1,31 / 1,25 | 2,00 | 2,86 | 105,0 | 100,1 |
| Betting | 34-35 | 1,31 (29 cm seulement) | - | - | - | - |
| Saint-Avold | 1-2 | 0,95 / 1,00 / 0,96 | 2,00 | 2,88 | 105,2 | 100,7 |
| Saint-Avold | 3-13 | 1,13 / 1,19 / 1,17 | 2,00 | 2,95 | 105,1 | 103,3 |
| Saint-Avold | 14-24 | 1,17 / 1,22 / 1,19 | 1,99 | 2,91 | 104,6 | 102,0 |
| Saint-Avold | 25-33 | 1,25 / 1,31 / 1,23 | 2,00 | 2,81 | 105,0 | 98,4 |
| Saint-Avold | 34-35 | 1,31 (29 cm seulement) | - | - | - | - |

Constats (sous l’hypothèse de surface) :

- **La 40 cm coûte exactement le double de la 29 cm** sur 8 lignes de palier sur 12 (Forbach : paliers 1, 2 ; Betting : paliers 1, 2, 4 ; Saint-Avold : paliers 1, 2, 4), pour 1,90 fois la surface : au cm², elle est alors 5,2 % plus chère que la 29 cm. La 40 cm n’est moins chère au cm² que sur 1 ligne(s) : Forbach palier 4 (indice 97,6).
- **La 40x60 cm est au même prix au cm² que la 29 cm**, à quelques pour cent près (indices de 95,8 à 103,3 selon le palier et le secteur). Il n’y a pas de remise de volume lisible.
- Conséquence pour la carte : les grandes tailles ne peuvent pas être présentées comme « plus avantageuses » sans changer les prix. Ce qu’elles apportent d’après le dépliant, c’est le format (une seule pièce à partager), pas une économie. Sur les lignes où la 40 cm vaut le double, deux 29 cm coûtent le même prix qu’une 40 cm et permettent deux recettes.
- Flamms : à Betting et Saint-Avold la 40 cm vaut exactement 2 fois la 29 cm pour les neuf flamms ; à Forbach le rapport va de 1,74 à 2,00 et la 40x60 est nettement moins chère au cm² (fichier de calcul `stats.json`, non joint au site, clé `flamms_prix`).

## 3. Ingrédients des 35 pizzas (vérifié, calculé ; normalisation = hypothèse)

Base imprimée : « Base sauce tomate et fromage ». Les garnitures sont comptées hors base. La n° 29 (« 4 ingrédients au choix ») n’a pas de garniture fixe. Table complète : `ingredients.csv` (68 ingrédients, toutes catégories).

- 44 garnitures distinctes sur les 34 pizzas à recette fixe ; 4,18 garnitures par pizza en moyenne (répartition : 1 pizza(s) à 1 garniture(s), 2 pizza(s) à 2 garniture(s), 8 pizza(s) à 3 garniture(s), 8 pizza(s) à 4 garniture(s), 9 pizza(s) à 5 garniture(s), 6 pizza(s) à 6 garniture(s)).
- **Olives : 25 pizzas sur 35 (71,4 %). Champignons : 20 (57,1 %). Jambon : 13 (37,1 %).**
- Les 20 pizzas aux champignons ont toutes des olives. Le trio **jambon + champignons + olives** est présent dans 11 pizzas (n° 1, 2, 6, 8, 11, 12, 15, 17, 19, 20, 23).

| Garniture | Nb de pizzas (Forbach) | Part des 35 | N° | Autres recettes de la carte |
|---|---|---|---|---|
| olives | 25 | 71,4 % | 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 31 | 10 |
| champignons | 20 | 57,1 % | 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20, 21, 23, 26, 31 | 7 |
| jambon | 13 | 37,1 % | 1, 2, 6, 8, 11, 12, 13, 15, 17, 19, 20, 23, 24 | 2 |
| poivrons | 8 | 22,9 % | 5, 9, 11, 21, 24, 25, 26, 31 | 2 |
| oignons | 8 | 22,9 % | 3, 22, 25, 31, 32, 33, 34, 35 | 10 |
| artichauts | 5 | 14,3 % | 9, 11, 22, 23, 28 | 0 |
| tomates fraîches | 5 | 14,3 % | 22, 25, 32, 34, 35 | 12 |
| anchois | 4 | 11,4 % | 3, 6, 19, 22 | 1 |
| viande hachée | 4 | 11,4 % | 14, 31, 33, 35 | 1 |
| chorizo | 3 | 8,6 % | 10, 17, 24 | 0 |
| maïs | 3 | 8,6 % | 5, 9, 24 | 1 |
| salami | 3 | 8,6 % | 7, 17, 23 | 0 |
| asperges | 2 | 5,7 % | 9, 11 | 0 |
| basilic | 2 | 5,7 % | 22, 32 | 0 |
| chèvre | 2 | 5,7 % | 4, 15 | 0 |
| crème fraîche | 2 | 5,7 % | 12, 25 | 5 |
| jambon de Parme | 2 | 5,7 % | 18, 30 | 2 |
| merguez | 2 | 5,7 % | 17, 21 | 0 |
| poulet | 2 | 5,7 % | 26, 32 | 3 |
| parmesan | 2 | 5,7 % | 27, 30 | 6 |
| œuf | 2 | 5,7 % | 8, 27 | 5 |

### Garnitures portées par une seule pizza (risque de stock : hypothèse)

23 garnitures sur 44 (52 %) ne servent qu’à une pizza. Le fait est vérifié ; le « risque de stock » est une hypothèse, car l’ingrédient peut servir ailleurs sur la carte (colonne de droite), dans la n° 29 ou en supplément.

| Garniture | Pizza | Utilisée ailleurs sur la carte ? |
|---|---|---|
| pepperoni | n° 1 | **non : recette unique de toute la carte** |
| huile piquante | n° 3 | **non : recette unique de toute la carte** |
| mimolette | n° 4 | **non : recette unique de toute la carte** |
| mozzarella | n° 4 | flamm-forestiere, flamm-gratinee, flamm-poulet, flamm-provencale, flamm-raclette, flamm-saint-jacques, flamm-saumon, pates-fromage-au-choix, specialite-arancina-a-la-viande, viande-escalope-gorgonzola, viande-escalope-parmigiana ; et « double mozzarella » dans la base des n° 34 et 35 |
| raclette | n° 4 | flamm-provencale, flamm-raclette |
| thon | n° 5 | salade-oceane |
| mozzarella fraîche | n° 13 | **non : recette unique de toute la carte** |
| miel | n° 15 | **non : recette unique de toute la carte** |
| fruits de mer | n° 16 | **non : recette unique de toute la carte** |
| câpres | n° 19 | **non : recette unique de toute la carte** |
| ananas | n° 20 | dessert-pizza-nutella |
| viande de kebab | n° 25 | salade-kebab |
| sauce andalouse | n° 26 | **non : recette unique de toute la carte** |
| saumon | n° 28 | flamm-saumon, raviolis-saumon, salade-saumon |
| crème balsamique | n° 30 | salade-o-cadre |
| roquette | n° 30 | salade-o-cadre |
| tomates cerises | n° 30 | sauce-rustico, sauce-scampi |
| sauce barbecue | n° 31 | **non : recette unique de toute la carte** |
| moutarde | n° 32 | **non : recette unique de toute la carte** |
| beurre persillé | n° 33 | **non : recette unique de toute la carte** |
| bacon | n° 34 | **non : recette unique de toute la carte** |
| emmental | n° 35 | pates-fromage-au-choix, salade-parisienne |
| épices | n° 35 | **non : recette unique de toute la carte** |

Sur l’ensemble des trois cartes, 31 ingrédients normalisés n’apparaissent que dans une seule recette imprimée : bacon, beurre persillé, câpres, fruits de mer, miel, mimolette, moutarde, mozzarella fraîche, pepperoni, sauce andalouse, sauce barbecue, huile piquante, épices, sucuk (saucisse turque), ail, aneth, aubergine, crevettes, gorgonzola, jambon fumé, moules, noix de Saint-Jacques, persil, pesto tomate séchée, petits pois, pignons (imprimé « pignons de pain »), pommes de terre, riz (arancini), sauce curry, sauce césar, sauce kebab. Sont comptés : pizzas, flamms, salades, viandes, spécialités, sauces Scampi et Rustico, farces de raviolis, fromages des pâtes, pizza dessert, et les deux sauces dont le nom est un ingrédient (Champignons ; Crème champignons - poulet mariné). Les autres sauces de pâtes n’ont pas de composition imprimée et ne sont pas comptées, pas plus que les suppléments (« saumon / Saint-Jacques / escargots » à Betting et Saint-Avold).

## 4. Similarité des recettes (vérifié, calculé)

Indice de Jaccard sur les garnitures (hors base) : nombre de garnitures communes ÷ nombre de garnitures de l’une ou l’autre. 1 = mêmes garnitures, 0 = aucune en commun. Table complète : `similarites.csv` (1845 paires : pizzas, flamms, pizzas x flamms, salades ; par carte).

- 561 paires de pizzas (34 recettes fixes, Forbach). Jaccard moyen 0,188, médian 0,143. 227 paires sans aucune garniture commune ; 55 paires à 0,5 ou plus ; **21 paires à 0,6 ou plus**.

### 4.1 Quasi-doublons

Définition retenue : Jaccard ≥ 0,6, ou une recette égale à l’autre plus un seul ingrédient. 21 paires.

| Jaccard | Pizza A | Pizza B | Seulement dans A | Seulement dans B | Relation |
|---|---|---|---|---|---|
| 0,80 | 6. Romaine | 19. Capri | - | câpres | A inclus dans B |
| 0,75 | 1. Napolitaine | 2. Reine | pepperoni | - | B inclus dans A |
| 0,75 | 2. Reine | 6. Romaine | - | anchois | A inclus dans B |
| 0,75 | 2. Reine | 8. Sophia | - | œuf | A inclus dans B |
| 0,75 | 2. Reine | 12. Dame blanche | - | crème fraîche | A inclus dans B |
| 0,75 | 2. Reine | 20. Palm Beach | - | ananas | A inclus dans B |
| 0,71 | 9. Végétarienne | 11. Quatre saisons | maïs | jambon | un ingrédient échangé |
| 0,60 | 1. Napolitaine | 6. Romaine | pepperoni | anchois | un ingrédient échangé |
| 0,60 | 1. Napolitaine | 8. Sophia | pepperoni | œuf | un ingrédient échangé |
| 0,60 | 1. Napolitaine | 12. Dame blanche | pepperoni | crème fraîche | un ingrédient échangé |
| 0,60 | 1. Napolitaine | 20. Palm Beach | pepperoni | ananas | un ingrédient échangé |
| 0,60 | 2. Reine | 15. Chèvre miel | - | chèvre, miel | A inclus dans B |
| 0,60 | 2. Reine | 19. Capri | - | anchois, câpres | A inclus dans B |
| 0,60 | 2. Reine | 23. Royale | - | artichauts, salami | A inclus dans B |
| 0,60 | 6. Romaine | 8. Sophia | anchois | œuf | un ingrédient échangé |
| 0,60 | 6. Romaine | 12. Dame blanche | anchois | crème fraîche | un ingrédient échangé |
| 0,60 | 6. Romaine | 20. Palm Beach | anchois | ananas | un ingrédient échangé |
| 0,60 | 7. Salami | 23. Royale | - | artichauts, jambon | A inclus dans B |
| 0,60 | 8. Sophia | 12. Dame blanche | œuf | crème fraîche | un ingrédient échangé |
| 0,60 | 8. Sophia | 20. Palm Beach | œuf | ananas | un ingrédient échangé |
| 0,60 | 12. Dame blanche | 20. Palm Beach | crème fraîche | ananas | un ingrédient échangé |

- La **Reine** (jambon, champignons, olives) est dans 8 de ces 21 paires. Cinq pizzas sont exactement « Reine + un ingrédient » : Napolitaine (+ pepperoni), Romaine (+ anchois), Sophia (+ œuf), Dame blanche (+ crème fraîche), Palm Beach (+ ananas). Trois autres sont « Reine + deux » : Chèvre miel, Capri, Royale.
- Paire la plus proche : Romaine et Capri (Capri = Romaine + câpres).
- Végétarienne et Quatre saisons ne diffèrent que par maïs / jambon.
- Betting et Saint-Avold ajoutent 2 paires : 21. Orientale et 27. Sucuk (0,60) ; 34. Bacon et 35. Kansas (0,60).

### 4.2 Grappes de recettes

Classification ascendante, lien moyen, arrêt quand la similarité moyenne entre deux groupes passe sous 0,40. Le seuil est un choix de méthode *(hypothèse)*. Sensibilité, recalculée : à 0,35 les grappes A et C fusionnent (14 pizzas) et la Texane rejoint la grappe B ; à 0,45 la grappe A se scinde en un noyau « Reine » de 8 pizzas (1, 2, 6, 8, 12, 15, 19, 20) et un trio salami (7, 17, 23), et la grappe B se réduit. La paire 3 / 22 n’apparaît qu’entre 0,30 et 0,40. Le noyau « Reine » de 8 pizzas, lui, tient de 0,35 à 0,50.

| Grappe | Nb | Pizzas | Garnitures communes à toutes | Jaccard moyen interne |
|---|---|---|---|---|
| A. Famille « champignons-olives + charcuterie » | 11 | 1. Napolitaine, 2. Reine, 6. Romaine, 7. Salami, 8. Sophia, 12. Dame blanche, 15. Chèvre miel, 17. Dynamite, 19. Capri, 20. Palm Beach, 23. Royale | champignons, olives ; fréquent : jambon | 0,52 |
| B. Famille « champignons-poivrons-olives » | 5 | 5. Catalane, 9. Végétarienne, 11. Quatre saisons, 21. Orientale, 26. Poulet | champignons, poivrons, olives | 0,47 |
| C. « Champignons-olives + un ingrédient vedette » | 3 | 10. Chorizo, 16. Fruits de mer, 18. Parme | champignons, olives | 0,50 |
| D. « Anchois-oignons-olives » | 2 | 3. Sicilienne, 22. Saint-Tropez | anchois, oignons, olives | 0,43 |
| Recettes isolées | 13 | 4. Quatre fromages, 13. Mozzarella, 14. Bolognaise, 24. Mexicaine, 25. Kebab, 27. Carbo, 28. Saumon, 30. O’Cadre, 31. Texane, 32. Dijonnaise, 33. Poivre, 34. Bacon, 35. Kansas | - | - |

Les noms des grappes sont de moi *(jugement)*. Lecture : 21 pizzas sur 34 se rangent dans quatre familles, dont 11 dans la seule famille A ; 13 recettes ne se rattachent à aucune grappe à ce seuil. La n° 29 est hors calcul.

### 4.3 Pizzas et flamms

Paires pizza x flamm à 0,5 ou plus (garnitures seules, la base diffère) : 26. Poulet et flamm Poulet (0,67) ; 21. Orientale et flamm Poulet (0,50). La Flamm Poulet reprend les garnitures de la pizza n° 26 Poulet (mozzarella à la place de la sauce andalouse). À Betting et Saint-Avold, « Carbo » est une flamm ; à Forbach, c’est la pizza n° 27 : même composition imprimée (base carbonara, parmesan, œuf).

Flamms entre elles : Gratinée et Forestière (0,75) ; Flamm et Gratinée (0,67). Les trois premières flamms forment une échelle (Flamm, + mozzarella = Gratinée, + champignons = Forestière).

## 5. Tableau par produit

Colonnes **vérifiées** : nom, composition imprimée (Forbach), prix, variantes, marques. Colonnes **calculées** : voisins les plus proches (Jaccard). Colonnes de **jugement**, obtenues par des règles écrites ci-dessous et non par une connaissance du restaurant :

- *Positionnement* : le palier de prix (fait) ; je n’y ajoute aucun adjectif de gamme.
- *Singularité* : « forte » si le voisin le plus proche est à 0,34 ou moins, ou si la pizza a au moins deux garnitures qu’aucune autre pizza n’utilise, ou une base imprimée différente ; « faible » si un voisin est à 0,6 ou plus ; « moyenne » sinon.
- *Potentiel de différenciation* : repris de la singularité, avec une phrase d’argument ; trois exceptions relevées à « moyen » malgré une singularité faible, parce que l’argument ne tient pas aux voisines : n° 2 (socle de famille), n° 9 (seule pizza de légumes), n° 15 (seul miel). C’est un avis sur la recette telle qu’imprimée, pas sur ses ventes.
- *Complexité opérationnelle présumée* : score = nombre de garnitures + nombre de garnitures propres à cette pizza + 2 si base ou pâte spéciale + 1 si une garniture se pose vraisemblablement après cuisson ou en finition (roquette, jambon de Parme, crème balsamique, tomates cerises, miel, sauces, huile piquante, beurre persillé, basilic). Faible ≤ 4, moyenne 5 à 7, élevée ≥ 8. Je ne connais ni le poste de travail ni les gestes réels : à faire corriger par la cuisine.

### 5.1 Pizzas

| N° | Nom | Composition imprimée (Forbach) | Prix 29 / 40 / 40x60 | Variantes et marques | Positionnement | Singularité *(jugement)* | Voisins les plus proches *(calculé)* | Potentiel de différenciation *(jugement)* | Complexité présumée *(hypothèse)* |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Napolitaine | Pepperoni, Jambon, champignons frais, olives | 8 / 16 / 23 € (trois dépliants) | calzone : oui | palier 1 (entrée de grille) | faible ; propres : pepperoni | 2. Reine (0,75) ; 6. Romaine (0,60) ; 8. Sophia (0,60) | faible : Reine + pepperoni : variante de la Reine plus que recette propre. | moyenne (score 5) |
| 2 | Reine | Jambon, Champignons frais, olives | 8 / 16 / 23 € (trois dépliants) | calzone : oui | palier 1 (entrée de grille) | faible | 1. Napolitaine (0,75) ; 6. Romaine (0,75) ; 8. Sophia (0,75) | moyen : Socle de la famille A : repère d’entrée de carte, à nommer comme tel. | faible (score 3) |
| 3 | Sicilienne | Anchois, oignons, olives, huile piquante | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | piment (F) ; calzone : oui ; B, SA : « Anchois, oignons, olives » | palier 2 | moyenne ; propres : huile piquante | 22. Saint-Tropez (0,43) ; 6. Romaine (0,33) ; 19. Capri (0,29) | moyen : Seule pizza marquée piment (Forbach) : repère « relevé ». | moyenne (score 6) |
| 4 | Quatre fromages | Mozzarella, chèvre, raclette, mimolette | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui ; sans viande ni poisson (d’après la composition) | palier 2 | forte ; propres : mozzarella, raclette, mimolette | 15. Chèvre miel (0,12) ; 1. Napolitaine (0,00) ; 2. Reine (0,00) | fort : Seule recette tout fromages ; sans viande ni poisson d’après la composition. | moyenne (score 7) |
| 5 | Catalane | Thon, champignons frais, poivrons, olives, maïs | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | moyenne ; propres : thon | 9. Végétarienne (0,57) ; 21. Orientale (0,50) ; 24. Mexicaine (0,43) | moyen : Seule pizza au thon. | moyenne (score 6) |
| 6 | Romaine | Anchois, jambon, champignons frais, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | faible | 19. Capri (0,80) ; 2. Reine (0,75) ; 1. Napolitaine (0,60) | faible : Reine + anchois ; presque identique à la Capri. | faible (score 4) |
| 7 | Salami | Salami, champignons frais, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | faible | 23. Royale (0,60) ; 2. Reine (0,50) ; 10. Chorizo (0,50) | faible : Recette courte ; contenue dans la Royale et la Dynamite. | faible (score 3) |
| 8 | Sophia | Œufs, champignons frais, jambon, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | faible | 2. Reine (0,75) ; 1. Napolitaine (0,60) ; 6. Romaine (0,60) | faible : Reine + œuf. | faible (score 4) |
| 9 | Végétarienne | Asperges, maïs, champignons frais, cœurs d’artichauts, poivrons, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui ; sans viande ni poisson (d’après la composition) | palier 2 | faible | 11. Quatre saisons (0,71) ; 5. Catalane (0,57) ; 21. Orientale (0,43) | moyen : Seule pizza de légumes ; sans viande ni poisson d’après la composition ; jumelle de la Quatre saisons. | moyenne (score 6) |
| 10 | Chorizo | Chorizo, champignons frais, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | moyenne | 2. Reine (0,50) ; 7. Salami (0,50) ; 16. Fruits de mer (0,50) | moyen : Un ingrédient vedette sur le socle champignons-olives. | faible (score 3) |
| 11 | Quatre saisons | Jambon, cœurs d’artichauts, champignons frais, asperges, poivrons, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | faible | 9. Végétarienne (0,71) ; 23. Royale (0,57) ; 2. Reine (0,50) | faible : Jumelle de la Végétarienne (jambon à la place du maïs) ; photo sur les dépliants. | moyenne (score 6) |
| 12 | Dame blanche | Crème fraîche, champignons frais, jambon, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | faible | 2. Reine (0,75) ; 1. Napolitaine (0,60) ; 6. Romaine (0,60) | faible : Reine + crème fraîche ; base à clarifier avec le propriétaire. | faible (score 4) |
| 13 | Mozzarella | Mozzarella fraîche, jambon, olives | F 9,50 / 19 / 26 € · B 9,50 / 19 / 27 € · SA 9,50 / 19 / 28 € | calzone : oui | palier 2 | moyenne ; propres : mozzarella fraîche | 2. Reine (0,50) ; 1. Napolitaine (0,40) ; 6. Romaine (0,40) | moyen : Seule à la mozzarella fraîche. | faible (score 4) |
| 14 | Bolognaise | Viande hachée pur bœuf | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | halal ✱ (trois dépliants) ; calzone : B, SA seulement | palier 3 | forte | 33. Poivre (0,33) ; 35. Kansas (0,20) ; 31. Texane (0,17) | fort : Recette la plus courte de la carte (une garniture). | faible (score 1) |
| 15 | Chèvre miel | Fromage de chèvre, miel, champignons frais, jambon, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | faible ; propres : miel | 2. Reine (0,60) ; 1. Napolitaine (0,50) ; 6. Romaine (0,50) | moyen : Seul accord sucré-salé au miel ; nom qui dit la recette. | moyenne (score 7) |
| 16 | Fruits de mer | Fruits de mer, champignons frais, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : non | palier 3 | moyenne ; propres : fruits de mer | 2. Reine (0,50) ; 7. Salami (0,50) ; 10. Chorizo (0,50) | moyen : Seule aux fruits de mer. | faible (score 4) |
| 17 | Dynamite | Salami, jambon, chorizo, merguez, champignons frais, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | moyenne | 23. Royale (0,57) ; 2. Reine (0,50) ; 7. Salami (0,50) | moyen : Quatre charcuteries et viandes ; photo sur les dépliants. | moyenne (score 6) |
| 18 | Parme | Jambon de Parme, champignons frais, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | moyenne | 2. Reine (0,50) ; 7. Salami (0,50) ; 10. Chorizo (0,50) | moyen : Un ingrédient vedette (jambon de Parme) ; partage cet ingrédient avec la n° 30. | faible (score 4) |
| 19 | Capri | Câpres, anchois, champignons frais, jambon, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | faible ; propres : câpres | 6. Romaine (0,80) ; 2. Reine (0,60) ; 1. Napolitaine (0,50) | faible : Romaine + câpres. | moyenne (score 6) |
| 20 | Palm Beach | Ananas, champignons frais, jambon, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | faible ; propres : ananas | 2. Reine (0,75) ; 1. Napolitaine (0,60) ; 6. Romaine (0,60) | faible : Reine + ananas ; seul fruit de la carte des pizzas. | moyenne (score 5) |
| 21 | Orientale | Merguez, poivrons, champignons frais, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | halal ✱ (trois dépliants) ; calzone : B, SA seulement | palier 3 | moyenne | 5. Catalane (0,50) ; 26. Poulet (0,50) ; 9. Végétarienne (0,43) | moyen : Merguez ; étoile halal sur les trois dépliants. | faible (score 4) |
| 22 | Saint-Tropez | Anchois, basilic, tomates fraîches, oignons, cœurs d’artichauts, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | moyenne | 3. Sicilienne (0,43) ; 32. Dijonnaise (0,38) ; 25. Kebab (0,33) | moyen : Profil anchois, basilic, tomates fraîches ; photo sur les dépliants. | moyenne (score 7) |
| 23 | Royale | Salami, jambon, champignons frais, cœurs d’artichauts, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | faible | 2. Reine (0,60) ; 7. Salami (0,60) ; 11. Quatre saisons (0,57) | faible : Reine + salami + artichauts. | moyenne (score 5) |
| 24 | Mexicaine | Chorizo, jambon, maïs, poivrons frais, olives | F 9,80 / 19 / 28 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | calzone : oui | palier 3 | moyenne | 5. Catalane (0,43) ; 9. Végétarienne (0,38) ; 11. Quatre saisons (0,38) | moyen : Sans champignons, chorizo et maïs ; photo sur les dépliants. | moyenne (score 5) |
| 25 | Kebab | Viande de kebab, crème fraîche, tomates, poivrons, oignons, olives | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | halal ✱ (trois dépliants) ; calzone : oui | palier 4 (haut de grille) | forte ; propres : viande de kebab | 22. Saint-Tropez (0,33) ; 31. Texane (0,33) ; 34. Bacon (0,29) | fort : Seule à la viande de kebab ; étoile halal. | moyenne (score 7) |
| 26 | Poulet | Blanc de poulet mariné, champignons frais, poivrons, olives, sauce andalouse | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | halal ✱ (trois dépliants) ; calzone : non | palier 4 (haut de grille) | moyenne ; propres : sauce andalouse | 21. Orientale (0,50) ; 5. Catalane (0,43) ; 9. Végétarienne (0,38) | moyen : Doublée par la Flamm Poulet ; étoile halal. | moyenne (score 7) |
| 27 | Carbo | Base carbonara, parmesan, œuf | F 10,50 / 19,50 / 29 € · B absent · SA absent | calzone : non ; F seulement ; B, SA : n° 27 = Sucuk | palier 4 (haut de grille) | forte | 8. Sophia (0,20) ; 30. O’Cadre (0,17) ; 1. Napolitaine (0,00) | fort : Seule pizza à base carbonara ; devient flamm à Betting et Saint-Avold, où le n° 27 est la Sucuk. | faible (score 4) |
| 28 | Saumon | Saumon, artichauts | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | calzone : oui | palier 4 (haut de grille) | forte ; propres : saumon | 23. Royale (0,17) ; 9. Végétarienne (0,14) ; 11. Quatre saisons (0,14) | fort : Seule pizza au saumon ; recette courte. | faible (score 3) |
| 29 | Spéciale | 4 ingrédients au choix | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | calzone : non | palier 4 (haut de grille) | à part (composée par le client) | sans objet | fort : Seul produit de la carte composé par le client : appui réel pour un parcours « composez ». | variable |
| 30 | O’Cadre | Roquette, jambon de Parme, copeaux de parmesan, crème balsamique, tomates cerises | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | calzone : non ; B, SA : (pizza tiède) | palier 4 (haut de grille) | forte ; propres : roquette, crème balsamique, tomates cerises | 27. Carbo (0,17) ; 18. Parme (0,14) ; 1. Napolitaine (0,00) | fort : Porte le nom de la maison ; « pizza tiède » à Betting et Saint-Avold ; trois garnitures qu’aucune autre pizza n’utilise. | élevée (score 9) |
| 31 | Texane | Viande de bœuf hachée, poivrons, oignons, champignons frais, sauce barbecue, olives | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | halal ✱ (trois dépliants) ; calzone : B, SA seulement | palier 4 (haut de grille) | moyenne ; propres : sauce barbecue | 21. Orientale (0,43) ; 5. Catalane (0,38) ; 26. Poulet (0,38) | moyen : Sauce barbecue ; étoile halal. | élevée (score 8) |
| 32 | Dijonnaise | Poulet, moutarde, oignons, tomates fraîches, basilic | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | halal ✱ (trois dépliants) ; calzone : non | palier 4 (haut de grille) | moyenne ; propres : moutarde | 22. Saint-Tropez (0,38) ; 34. Bacon (0,33) ; 35. Kansas (0,25) | moyen : Seule à la moutarde ; étoile halal. | moyenne (score 7) |
| 33 | Poivre | Viande hachée, base poivrée, beurre persillé, oignons | F 10,50 / 19,50 / 29 € · B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | halal ✱ (B, SA seulement) ; calzone : B, SA seulement | palier 4 (haut de grille) | forte ; propres : beurre persillé | 14. Bolognaise (0,33) ; 35. Kansas (0,33) ; 31. Texane (0,29) | fort : Base poivrée et beurre persillé : registre à part. | moyenne (score 7) |
| 34 | Bacon | Bacon, double pâte, double mozzarella, moitié crème, moitié sauce tomate, oignons, tomates | 11 € (trois dépliants) | calzone : non ; B, SA : « Double pâte fromage, mi-crème, mi-tomate, bacon, oignons, tomates fraîches, emmental » | hors palier, 29 cm seulement (prix le plus haut en 29 cm) | forte ; propres : bacon | 32. Dijonnaise (0,33) ; 35. Kansas (0,33) ; 22. Saint-Tropez (0,29) | fort : Double pâte, moitié crème moitié tomate, 29 cm seulement : format à part. | moyenne (score 6) |
| 35 | Kansas | Viande de bœuf hachée, double pâte, double mozzarella, moitié crème, moitié sauce tomate, oignons, emmental, épices, tomates | 11 € (trois dépliants) | halal ✱ (trois dépliants) ; calzone : non ; B, SA : « Double pâte fromage, mi-crème, mi-tomate, viande hachée de bœuf, oignons, tomates fraîches, emmental » | hors palier, 29 cm seulement (prix le plus haut en 29 cm) | forte ; propres : emmental, épices | 33. Poivre (0,33) ; 34. Bacon (0,33) ; 32. Dijonnaise (0,25) | fort : Idem n° 34, version bœuf ; étoile halal. | élevée (score 9) |
| 27 | Sucuk (B, SA) | Saucisse turque, poivrons, champignons frais, olives | B 10,50 / 21 / 30 € · SA 10,50 / 21 / 29,50 € | halal ✱ (B, SA) ; calzone : oui | palier 4 (haut de grille) | moyenne ; propre : sucuk | 21. Orientale (0,60) | moyen : Orientale avec saucisse turque à la place de la merguez ; étoile halal. | moyenne (score 5, calculé sur la carte Betting) |

Répartition de la singularité (35 pizzas Forbach) : forte 9, moyenne 13, faible 12, à part 1 (n° 29).

### 5.2 Flamms

« Base crème fraîche. » Positionnement : de 8 à 12 € en 29 cm à Forbach, soit la même fourchette que les pizzas ; plus chères que les pizzas en grandes tailles à Betting et Saint-Avold. Singularité *(jugement)* : forte pour la catégorie entière face aux pizzas (autre base, lardons, raclette, pommes de terre, Saint-Jacques) ; faible à l’intérieur pour le trio Flamm / Gratinée / Forestière. Complexité présumée : faible à moyenne, sauf Saint-Jacques (trois ingrédients que rien d’autre n’utilise).

| Nom | Composition imprimée (référence) | Prix | Variantes et marques | Notes |
|---|---|---|---|---|
| Flamm | Lardons, oignons | F 8 / 16 / 23 € · B 8,50 / 17 / 24,50 € · SA 8,50 / 17 / 24,50 € | calzone : oui | - |
| Gratinée | Lardons, oignons, mozzarella | F 9 / 17 / 24 € · B 9 / 18 / 26 € · SA 9 / 18 / 26 € | calzone : oui | - |
| Forestière | Lardons, champignons frais, oignons, mozzarella | F 9,50 / 18 / 24 € · B 9,50 / 19 / 27,50 € · SA 9,50 / 19 / 27,50 € | calzone : oui | Forbach : 40x60 à 24 €, comme la Gratinée (lu net sur les deux lectures ; progression irrégulière, à confirmer). |
| Provençale | Jambon blanc, raclette, oignons, tomates, mozzarella | F 10 / 19 / 26 € · B 10 / 20 / 29 € · SA 10 / 20 / 29 € | calzone : oui | - |
| Raclette | Jambon fumé, pommes de terre, raclette, oignons, mozzarella | F 10,50 / 19 / 26 € · B 10,50 / 21 / 29,50 € · SA 10,50 / 21 / 29,50 € | calzone : oui | - |
| Carbo | Base sauce carbonara, parmesan, œuf | F absent · B 10,50 / 21 / 29,50 € · SA 10,50 / 21 / 29,50 € | calzone : non ; présent : B, SA | Absente du dépliant Forbach, où « Carbo » est la pizza n° 27. « Base sauce carbonara » imprimée : lue comme remplaçant la base crème fraîche (hypothèse). |
| Saumon | Saumon, oignons, mozzarella | F 11,50 / 20 / 30 € · B 11,50 / 23 / 33 € · SA 11,50 / 23 / 33 € | calzone : oui | - |
| Poulet | Blanc de poulet mariné, champignons frais, poivrons, olives, mozzarella | F 11,50 / 20 / 30 € · B 11,50 / 23 / 33 € · SA 11,50 / 23 / 33 € | halal ✱ (trois dépliants) ; calzone : non | - |
| Saint-Jacques | Noix de Saint-Jacques, moules, persil, mozzarella | F 12 / 22 / 32 € · B 12 / 24 / 34 € · SA 12 / 24 / 34 € | calzone : non | - |

### 5.3 Pâtes fraîches (produit composé)

« Fabriquées sur place. » « Nos sauces sont faites maison. » Structure imprimée, identique sur les trois dépliants : **pâtes 9,80 € ou raviolis 10,80 € + 1 sauce + 1 fromage** (le 2e fromage + 0,50 €).

- Formes : Spaghettis, Penne, Fusilli, Tagliatelles, Gnocchis (« Penne Rigate » à Betting).
- Farces de raviolis : Speck (lardons), Champignons, Ricotta (+ épinards), Saumon (+ 1,70 €).
- Fromages : Emmental, Mozzarella, Parmesan ; « Gratiné (au four) + 1 € » en plus à Betting et Saint-Avold.

| Sauce | Supplément | Détail imprimé | Présence et marques |
|---|---|---|---|
| Tomates-basilic | + 1 € | (aucun) | trois dépliants |
| Arrabbiata | + 1 € | (aucun) | trois dépliants ; piment |
| 4 fromages | + 2 € | (aucun) | trois dépliants |
| Bolognaise | + 2 € | (aucun) | trois dépliants ; halal ✱ |
| Carbonara | + 2 € | (aucun) | trois dépliants |
| Pesto-basilic | + 2 € | (aucun) | trois dépliants |
| Champignons | + 2 € | (aucun) | trois dépliants |
| Crème champignons - poulet mariné | + 4 € | (aucun) | trois dépliants ; halal ✱ ; B nom : Poulet mariné crème champignons |
| Saumon fumé | + 4 € | (aucun) | trois dépliants |
| Scampi | + 5 € | sauce crème, épinard, crevette, ail, tomates cerises | F, B seulement ; B badge : Nouveau |
| Rustico | + 5 € | pesto tomate séchée, tomate cerise, copeaux parmesan, jambon de Parme, pignons de pain | trois dépliants ; B detail : pesto tomate séchée, jambon de Parme ; SA badge : Nouveau |

Positionnement : de 10,80 € à 17,50 € l’assiette à Forbach. Singularité *(jugement)* : forte pour la catégorie (seule mention « fabriquées sur place » avec les desserts ; seul produit, avec la n° 29, que le client compose). Complexité présumée : c’est la catégorie qui génère le plus de combinaisons (297 à Forbach avec un seul fromage) à partir de 23 lignes.

### 5.4 Viandes

« Toutes nos viandes sont accompagnées de pâtes fraîches et de salade. » Les cinq plats sont la même escalope de poulet panée avec quatre garnitures : singularité interne faible *(jugement)*, mais c’est la seule catégorie entièrement marquée halal sur les trois dépliants.

| Nom | Composition imprimée (référence) | Prix | Variantes et marques | Notes |
|---|---|---|---|---|
| Escalope panée | Escalope de poulet panée | 12,90 € (trois dépliants) | halal ✱ (trois dépliants) | « Toutes nos viandes sont accompagnées de pâtes fraîches et de salade. » (imprimé) |
| Escalope forestière | Escalope de poulet panée, crème, champignons | 14,50 € (trois dépliants) | halal ✱ (trois dépliants) | « Toutes nos viandes sont accompagnées de pâtes fraîches et de salade. » (imprimé) |
| Escalope parmigiana | Escalope de poulet panée, sauce tomate, aubergine, tomates, parmesan, mozzarella | F 14,90 € · B 14,50 € · SA 14,50 € | halal ✱ (trois dépliants) ; B, SA : « Escalope de poulet panée, sauce tomate, aubergine, tomates, parmesan » | « Toutes nos viandes sont accompagnées de pâtes fraîches et de salade. » (imprimé) |
| Escalope curry | Escalope de poulet panée, sauce curry, poivrons | F 14,50 € · B 14,50 € · SA absent | halal ✱ (F, B) ; présent : F, B ; B : « Escalope de poulet panée, sauce curry, poivrons, oignons » | « Toutes nos viandes sont accompagnées de pâtes fraîches et de salade. » (imprimé) |
| Escalope gorgonzola | Escalope de poulet panée, gorgonzola, crème, mozzarella | 14,50 € (trois dépliants) | halal ✱ (trois dépliants) | « Toutes nos viandes sont accompagnées de pâtes fraîches et de salade. » (imprimé) |

### 5.5 Salades

Toutes partent de « salade verte » ; la Salade fraîcheur est contenue dans la Vosgienne. Singularité interne *(jugement)* : faible à moyenne. Hors Salade fraîcheur, elles coûtent de 1,20 € à 2 € de plus à Betting et Saint-Avold qu’à Forbach.

| Nom | Composition imprimée (référence) | Prix | Variantes et marques | Notes |
|---|---|---|---|---|
| Salade fraîcheur | Salade verte, tomates, croûtons de pain, olives | 3 € (trois dépliants) | sans viande ni poisson (d’après la composition) | - |
| Vosgienne | Salade verte, tomates, crème fraîche, lardons, croûtons de pain, olives | F 10,50 € · B 12 € · SA 12 € | - | - |
| Océane | Salade verte, thon, tomates, œuf, olives | F 9,80 € · B 11 € · SA 11 € | - | - |
| Niçoise | Salade verte, tomates, œufs durs, anchois, maïs, olives | F 9,80 € · B 11 € · SA 11 € | - | - |
| O’Cadre | Salade verte, roquette, copeaux de parmesan, tomates, crème balsamique, jambon de Parme, olives | F 11,50 € · B 13 € · SA 13 € | halal ✱ (B, SA seulement) | Étoile halal imprimée à Betting et Saint-Avold alors que la composition contient du jambon de Parme ; pas d’étoile à Forbach. Ne pas afficher « halal » sur ce produit sans confirmation. |
| César | Salade verte, copeaux de parmesan, œuf dur, blancs de poulet panés, sauce césar | F 11 € · B 13 € · SA 13 € | halal ✱ (trois dépliants) ; B, SA : « Salade verte, tomates, copeaux de parmesan, œuf dur, blancs de poulet panés, sauce césar » | - |
| Kebab | Salade verte, tomates, oignons, olives, viande kebab, sauce kebab | F 10,50 € · B 12 € · SA 12 € | halal ✱ (trois dépliants) | - |
| Poulet mariné chaud | Salade verte, tomates, olives, oignons, champignons, poulet mariné chaud | F 10,80 € · B 12 € · SA 12 € | halal ✱ (F seulement) ; B, SA : « POULET MARINÉ » ; B, SA : « Salade verte, tomates, olives, oignons, champignons frais, poulet mariné » | Étoile halal imprimée à Forbach seulement. |
| Saumon | Salade verte, saumon, oignons, tomates, olives | F 12 € · B 13,50 € · SA 13,50 € | B, SA : « Salade verte, saumon, oignons, tomates, olives, aneth » | - |
| Parisienne | Salade verte, tomates, jambon, œuf, emmental, olives | F absent · B 12 € · SA 12 € | présent : B, SA | Absente du dépliant Forbach. |

### 5.6 Spécialités

Deux plats, mêmes prix sur les trois dépliants. Singularité *(jugement)* : forte (seuls plats qui ne sont ni pizza, ni flamm, ni pâtes composées, ni escalope).

| Nom | Composition imprimée (référence) | Prix | Variantes et marques | Notes |
|---|---|---|---|---|
| Arancina à la viande | Boules de riz, petits pois, sauce tomate, mozzarella, viande hachée | 13,80 € (trois dépliants) | halal ✱ (trois dépliants) ; B, SA : « ARANCINI À LA VIANDE » | - |
| Lasagnes bolognaise | (aucune composition imprimée) | 12,80 € (trois dépliants) | halal ✱ (trois dépliants) | Aucune composition imprimée. |

### 5.7 Desserts

« Nos Desserts sont fabriqués sur place. »

| Nom | Composition imprimée (référence) | Prix | Variantes et marques | Notes |
|---|---|---|---|---|
| Pizza Nutella | Nutella, crème dessert, banane et/ou poire et/ou ananas | F Normale (4 personnes) : 11 € ; Maxi (8 personnes) : 20 € · B 2-4 personnes : 11 € ; 4-8 personnes : 20 € ; 8-12 personnes : 30 € · SA 2-4 personnes : 11 € ; 4-8 personnes : 20 € ; 8-12 personnes : 30 € | B, SA : « PIZZA DESSERT » ; B, SA : « Base : Nutella. Nappage : chocolat. Fruits : poire, banane, ananas, pomme ou fraise (selon saison) » | La photo du dépliant est légendée « PIZZA NUTELLA » sur les trois dépliants. |
| Tiramisu | (aucune composition imprimée) | F 4,50 € · B 4 € · SA 4,50 € | B : « Au choix : nature / nutella / speculos » | Aucune composition imprimée. |
| Tiramisu Nutella | (aucune composition imprimée) | F 4,50 € · B absent · SA 4,50 € | présent : F, SA | Betting : pas de ligne séparée ; « nutella » est un des choix du tiramisu à 4 €. Aucune composition imprimée. |
| Mousse au chocolat | (aucune composition imprimée) | F 3 € · B absent · SA absent | présent : F | Dépliant Forbach seulement. Aucune composition imprimée. |

### 5.8 Boissons

| Nom | Composition imprimée (référence) | Prix | Variantes et marques | Notes |
|---|---|---|---|---|
| Sodas 33 cl | (aucune composition imprimée) | 2 € (trois dépliants) | B, SA : Coca-Cola, Coca-Zero, Coca-Cherry, Sprite, Fanta Orange, Ice-Tea, Oasis Tropical, Oasis Fruits Rouges | - |
| Sodas 50 cl | (aucune composition imprimée) | F 2,90 € · B absent · SA absent | présent : F | Dépliant Forbach seulement. |
| Maxi sodas 1,25 L | (aucune composition imprimée) | F 3,90 € · B 4 € · SA 4 € | B, SA : Coca-Cola, Coca-Zero, Coca-Cherry, Sprite, Fanta Orange, Ice-Tea | - |
| Eaux minérales 50 cl | (aucune composition imprimée) | F 2,50 € · B 2 € · SA 2 € | - | - |
| San Pellegrino 1 L | (aucune composition imprimée) | F 3,90 € · B absent · SA absent | présent : F | Dépliant Forbach seulement. |
| Kronenbourg 25 cl (4,2°) | (aucune composition imprimée) | 2,50 € (trois dépliants) | - | - |
| Heineken 33 cl (5°) | (aucune composition imprimée) | 3,30 € (trois dépliants) | - | - |
| Bitburger 33 cl (4,6°) | (aucune composition imprimée) | F 3,80 € · B absent · SA absent | présent : F | Dépliant Forbach seulement. |
| Licorne Black 33 cl (6°) | (aucune composition imprimée) | F 3,80 € · B absent · SA absent | présent : F | Dépliant Forbach seulement. |
| Desperados 33 cl (5,9°) | (aucune composition imprimée) | 3,80 € (trois dépliants) | - | - |
| Vin rosé 75 cl (12,5°) | (aucune composition imprimée) | 10,80 € (trois dépliants) | - | - |
| Vin rouge 75 cl (12,5°) | (aucune composition imprimée) | 11,80 € (trois dépliants) | - | - |
| Lambrusco 75 cl (12,5°) | (aucune composition imprimée) | F absent · B 12,80 € · SA 12,80 € | présent : B, SA | Absent du dépliant Forbach. |

## 6. Constats

### 6.1 Redondances (vérifié par le calcul ; l’interprétation est un jugement)

1. **Une famille de 11 pizzas autour de champignons-olives et d’une charcuterie**, dont cinq sont la Reine plus un ingrédient. Vue de la carte, c’est 11 lignes ; vue du client, c’est une recette et ses variations.
2. **Olives sur 25 pizzas, champignons sur 20** : les deux garnitures ne distinguent plus rien. Les descriptions se terminent presque toutes par « champignons frais, olives ».
3. **Végétarienne / Quatre saisons**, **Romaine / Capri**, **Orientale / Sucuk** et **Bacon / Kansas** (ces deux-là sur les cartes Betting et Saint-Avold) : paires qui ne diffèrent que d’un ingrédient.
4. **Pizza Poulet et Flamm Poulet**, **Carbo pizza ou flamm** : même garniture sur deux bases, présentée dans deux catégories.
5. **Trois premières flamms** : une échelle d’ajouts, pas trois recettes.
6. **Cinq escalopes** : un plat, quatre sauces.
7. **Paliers 2 et 3** : deux lignes de prix pour 0,30 € d’écart en 29 cm, et aucun en 40 cm à Forbach.

### 6.2 Catégories surdimensionnées (jugement appuyé sur les comptes du § 1)

- **Pizzas** : 35 numéros, soit 35,7 % des lignes de la carte Forbach, pour 21 paires de quasi-doublons. C’est la catégorie où le choix apparent dépasse le plus le choix réel.
- **Pâtes** : peu de lignes mais 297 combinaisons ; la liste de 11 sauces est présentée à plat, par prix croissant, sans description pour 9 d’entre elles.
- **Boissons à Forbach** : 12 lignes dont cinq bières et deux formats de soda proches (33 et 50 cl) ; 9 lignes sur les deux autres dépliants.
- Les autres catégories (viandes, spécialités, desserts) sont courtes. Les **spécialités** (2 lignes) et les **flamms** (8 ou 9) sont plutôt sous-exposées que surdimensionnées.

### 6.3 Produits qui méritent de la visibilité (argument : singularité de la recette imprimée, jamais les ventes)

- **N° 30 O’Cadre** : elle porte le nom de la maison, et ses garnitures (roquette, crème balsamique, tomates cerises) ne servent à aucune autre pizza. Voisin le plus proche à 0,17. Mention « pizza tiède » à Betting et Saint-Avold. La photo de couverture du dépliant Betting montre une pizza de cette composition (association non imprimée).
- **Le format 40x60 cm** : fait imprimé, commun aux trois dépliants, « Les Familiales » à Betting et Saint-Avold. C’est le seul format qui dit quelque chose de la maison sans rien inventer.
- **N° 29 Spéciale** et **pâtes composées** : les deux seuls produits que le client compose. Base réelle pour un parcours guidé.
- **N° 34 Bacon et n° 35 Kansas** : seule pâte double, moitié crème moitié tomate, taille unique.
- **N° 4 Quatre fromages** et **n° 9 Végétarienne** : seules pizzas sans viande ni poisson d’après la composition ; la n° 4 a pour voisine la plus proche une pizza à 0,12.
- **Recettes isolées à base ou sauce propre** : n° 33 Poivre, n° 27 Carbo (Forbach), n° 32 Dijonnaise, n° 25 Kebab, n° 28 Saumon, n° 15 Chèvre miel (seul miel).
- **Flamms** : une seconde identité à part entière (autre base, 8 ou 9 recettes), aujourd’hui placée sous les pizzas 34-35 dans la maquette.
- **Pâtes « fabriquées sur place », sauces « faites maison », desserts « fabriqués sur place »** : trois mentions imprimées, les seules promesses de fabrication de la carte.
- **Arancina à la viande** : seul produit de son espèce.
- **Les produits marqués halal** (étoile verte) : 18 produits et 2 sauces de pâtes à Forbach. À n’afficher que là où l’étoile est imprimée, et après réponse du propriétaire sur les écarts.

### 6.4 Options de simplification (hypothèses de travail, à arbitrer par le propriétaire)

Aucune ne supprime un produit : elles changent ce qui est **apparent**. Aucun effet sur les ventes ne peut être chiffré avec les données disponibles.

1. **Présenter par familles plutôt que par numéros.** Les quatre grappes et les recettes isolées du § 4.2 donnent un premier découpage ; les 35 pizzas restent accessibles, avec leur numéro.
2. **Montrer la famille A comme « la Reine et ses variations »** : une fiche, puis les ajouts (anchois, œuf, crème, ananas, câpres…) au lieu de onze lignes égales.
3. **Mettre devant un petit nombre de recettes isolées** (§ 6.3) et renvoyer le reste à « toute la carte ». Le choix des recettes est un jugement ; il se corrige dès que le propriétaire donne ses propres repères.
4. **Afficher un prix « à partir de » par famille et le détail des trois tailles à la demande**, tant que tous les prix restent atteignables sans effet ni attente. La grille n’a que cinq niveaux.
5. **Ne pas promettre d’économie sur les grandes tailles** (§ 2.2). Parler de format et de partage, pas de prix au cm².
6. **Rapprocher les doublons de base** : Poulet (pizza ou flamm), Carbo (pizza ou flamm selon le secteur).
7. **Regrouper les sauces de pâtes par registre** (tomate, crème, pesto, mer) au lieu d’une liste par prix. Les registres seraient une interprétation des noms : à valider, neuf sauces n’ayant pas de composition imprimée.
8. **Fusionner les paliers 2 et 3** serait une décision de prix : elle n’appartient qu’au propriétaire. Signalé, non proposé pour le site.

Les idées de produits nouveaux (deux saveurs, Carré⁴, Carré du Mois, formules) ne sont pas sur les dépliants : ce sont des concepts. Dans `../donnees/catalogue.json`, `concepts.actifs` vaut `false` et la liste est vide.

## 7. Ce qui change d’un dépliant à l’autre (vérifié)

- **Prix** : 29 cm identiques ; 40 et 40x60 cm plus chers à Betting et Saint-Avold (§ 2.1). Flamms : 8 / 16 / 23 € à Forbach contre 8,50 / 17 / 24,50 € ailleurs pour la Flamm. Salades plus chères de 1,20 € à 2 € hors Fraîcheur. Tiramisu 4 € à Betting.
- **Recettes** : n° 27 Carbo (F) / Sucuk (B, SA) ; n° 3 avec huile piquante et piment à Forbach seulement ; n° 34 et 35 imprimées autrement (« double pâte fromage, mi-crème, mi-tomate », emmental sur la Bacon, pas d’« épices » sur la Kansas) ; n° 30 « pizza tiède » (B, SA).
- **Calzone** : pizzas exclues à Forbach : 14, 16, 21, 26, 27, 29, 30, 31, 32, 33, 34, 35. Sans triangle à Betting et Saint-Avold : 16, 26, 29, 30, 32, 34, 35. Suppléments différents dans les trois secteurs.
- **Halal** : n° 33 (B, SA seulement), salade Poulet mariné (F seulement), salade O’Cadre (B, SA, incohérent avec le jambon de Parme).
- **Produits propres à un dépliant** : flamm Carbo, salade Parisienne, Lambrusco, « gratiné au four » (B, SA) ; mousse au chocolat, Bitburger, Licorne Black, San Pellegrino, sodas 50 cl (F) ; pas de Scampi ni d’Escalope Curry à Saint-Avold.
- **Livraison** : par montant (F, SA) ou par secteur avec communes (B).
- **Coordonnées** : un restaurant à Saint-Avold avec son numéro est imprimé sur deux dépliants ; trois versions des horaires de midi de Betting. Rien n’est appliqué au site.

Détail zone par zone : le relevé des différences de la transcription (non joint au site) (recontrôlé sur les scans).

## 8. Hypothèses et limites

- **Surfaces** : 29 x 29 et 40 x 40 cm supposés (§ 2.2).
- **Normalisation** : « blanc de poulet mariné » et « poulet » comptés ensemble ; « cœurs d’artichauts » et « artichauts » ensemble ; « tomates » et « tomates fraîches » ensemble ; les trois libellés de viande hachée ensemble (la n° 33 n’imprime pas « bœuf ») ; « mozzarella fraîche » distincte de « mozzarella » ; « jambon blanc » (flamm) compté avec « jambon ». Table : `catalogue.json`, clé `normalisation`.
- **Base** : « sauce tomate et fromage » appliquée à toutes les pizzas sauf base imprimée dans la composition (n° 27, 33, 34, 35). Pour les n° 12 et 25, la crème fraîche est comptée comme garniture.
- **Similarité** : Jaccard sur les garnitures, sans pondération ; il ne voit ni les quantités, ni la cuisson, ni le goût. La n° 29 est exclue.
- **Seuils** (0,6 pour les quasi-doublons, 0,40 pour les grappes, scores de complexité) : choix de méthode.
- **Paliers** : affectation lue sur la mise en page.
- **Aucune donnée de vente** : rien ici ne dit ce qui se vend.

## 9. Questions pour le propriétaire

22 questions ouvertes, non appliquées au site (texte complet dans `../donnees/catalogue.json`, clé `questions_proprietaire` ; la liste à jour, avec les questions nées de la construction du site, est dans `QUESTIONS_PROPRIETAIRE.md`) :

1. **Dépliants non datés, trois grilles de prix.** Aucun des trois dépliants n’est daté. Les prix diffèrent entre secteurs dès le 2e palier de pizzas (40x60 cm : 26 € Forbach, 27 € Betting, 28 € Saint-Avold), pour les flamms, les salades et plusieurs boissons. Est-ce voulu par secteur, ou s’agit-il d’éditions d’années différentes ? Quelle grille est en vigueur aujourd’hui dans chaque restaurant ?
2. **Saint-Avold : restaurant, adresse, téléphone.** Les dépliants Forbach et Saint-Avold impriment un restaurant à Saint-Avold : « Rond point du moulin neuf » (sans numéro ni code postal), 03 87 04 49 34, « 25 places assises », ouvert du lundi au samedi midi. Le site présente Saint-Avold comme secteur desservi, sans adresse, avec le 03 87 00 66 62 (numéro de Betting) et fermé le samedi midi. Le dépliant Betting, lui, range Saint-Avold dans son secteur de livraison à + 2 €. Le restaurant de Saint-Avold existe-t-il toujours ? Quel numéro et quels horaires publier ? (Non appliqué au site.)
3. **Betting : horaires de midi.** Trois versions imprimées : « du lundi au vendredi midi de 11h30 à 14h00 » et « Nouveau : ouvert les midis ! » (dépliant Betting) ; « Fermé les midis » (dépliant Saint-Avold) ; « ouvert tous les jours de 17h30 à 22h00 » sans midi (dépliant Forbach). Le site reprend la version du dépliant Betting. Laquelle est en vigueur ?
4. **Adresses du site sans source sur les dépliants.** Les dépliants impriment « 34 Rue Nationale BETTING » (identique au site) et « 40 Rue Nationale - FORBACH » (identique au site), sans code postal. Les mentions légales du site donnent en plus « 35 rue Nationale, 57800 Betting » (siège) et « 18 rue François, 57800 Freyming-Merlebach », absents des dépliants : à confirmer. La couverture du dépliant Betting porte « FREYMING ».
5. **Pizza n° 27 : Carbo ou Sucuk.** Le n° 27 est « Carbo » (base carbonara, parmesan, œuf) sur le dépliant Forbach et « Sucuk » (saucisse turque, poivrons, champignons frais, olives, étoile halal) sur les dépliants Betting et Saint-Avold, où « Carbo » devient une flamm. Est-ce bien la carte actuelle de chaque secteur ?
6. **Calzone : pizzas concernées et supplément.** Forbach : phrase d’exclusion (n° 14, 16, 21, 26, 27, 29 à 35, flamms poulet et Saint-Jacques) et « +1,50 € » sans taille. Betting et Saint-Avold : triangle par produit, et les n° 14, 21, 31, 33 y sont marqués calzone alors qu’ils sont exclus à Forbach ; supplément « pâte épaisse / calzone » +1 € / +2 € (Betting) ou +1,50 € / +3 € (Saint-Avold) en 29 / 40 cm, rien d’imprimé en 40x60 cm. Quelle règle par secteur ? Le calzone existe-t-il en 40x60 ? À Forbach, +1,50 € vaut-il pour toutes les tailles ? La « pâte épaisse » existe-t-elle à Forbach ?
7. **Supplément double pâte fromage.** « + 2 € » sans taille à Forbach ; + 2 / + 4 / + 6 € selon la taille à Betting et Saint-Avold. Quel montant par taille à Forbach ?
8. **Marques halal qui diffèrent ou se contredisent.** La salade O’Cadre porte l’étoile halal à Betting et Saint-Avold alors que sa composition contient du jambon de Parme (pas d’étoile à Forbach) : erreur d’impression ? La pizza n° 33 Poivre a l’étoile à Betting et Saint-Avold, pas à Forbach. La salade Poulet mariné a l’étoile à Forbach, pas ailleurs. Aucun organisme de certification n’est imprimé. Quelles mentions halal le site peut-il afficher, produit par produit ? D’ici là : étoile reprise seulement là où elle est imprimée, et jamais sur la salade O’Cadre.
9. **Sicilienne : huile piquante.** Forbach imprime « Anchois, oignons, olives, huile piquante » avec le pictogramme piment ; Betting et Saint-Avold « Anchois, oignons, olives » sans piment. Recette différente ou oubli ?
10. **Produits présents sur un dépliant et pas sur un autre.** Scampi (absent à Saint-Avold), Escalope Curry (absente à Saint-Avold ; « oignons » en plus à Betting), salade Parisienne (absente à Forbach), flamm Carbo (absente à Forbach), mousse au chocolat (Forbach seulement), tiramisu Nutella en ligne séparée (Forbach, Saint-Avold), Lambrusco (Betting, Saint-Avold), Bitburger, Licorne Black, San Pellegrino et sodas 50 cl (Forbach seulement), « Gratiné (au four) + 1 € » pour les pâtes (Betting, Saint-Avold). Disponibilités réelles par secteur ?
11. **Escalope Parmigiana.** 14,90 € avec « mozzarella » dans la composition à Forbach ; 14,50 € sans mozzarella à Betting et Saint-Avold. Confirmer prix et recette.
12. **Frais et zones de livraison.** Forbach et Saint-Avold : barème par montant (offerte au-dessus de 25 €, 2 € de 20 à 25 €, 3 € de 15 à 20 €, 4 € en dessous de 15 €), sans zone ni minimum, bornes 15 / 20 / 25 € non départagées. Betting : barème par secteur (+ 2 €, offert pour 25 € ; hors secteur + 4 €, offert pour 40 €) avec listes de communes. Le site contient des valeurs de travail qui ne viennent d’aucun dépliant (2,50 € de frais, 15 € de minimum, gratuité à 30 €) et des listes de communes différentes (Cocheren et Rosbruck sous Forbach sur le site, sous Betting sur le dépliant ; Macheren et Saint-Avold sous Betting sur le dépliant). Quel barème et quelles communes par secteur ? (Le site garde livraison_validee = false.)
13. **Pizza n° 1 : « Pepperoni ».** Le mot est imprimé nettement ; le dépliant ne dit pas s’il s’agit de saucisson piquant ou de poivrons/piments. Que mettre dans la description ?
14. **Bases des pizzas n° 12, 25, 27, 33.** Le dépliant annonce « Base sauce tomate et fromage ». Dame Blanche (crème fraîche en tête de composition), Kebab (crème fraîche), Carbo (« base carbonara ») et Poivre (« base poivrée ») : la base annoncée remplace-t-elle la sauce tomate, ou s’y ajoute-t-elle ? Le catalogue garde le texte imprimé et signale l’hypothèse retenue.
15. **Pizza n° 29 Spéciale.** « 4 ingrédients au choix » : quels ingrédients sont éligibles (tous ceux de la carte ? saumon, Saint-Jacques compris ?) et y a-t-il un supplément selon l’ingrédient ? Le n° 29 est exclu du calzone sur les trois dépliants.
16. **Dimensions réelles.** Les dépliants impriment « 29 cm », « 40 cm » et « 40x60 cm » sans le mot « carré ». L’audit suppose 29 x 29 cm et 40 x 40 cm. À confirmer, ainsi que le nombre de parts ou de personnes par taille (non imprimé pour les pizzas ; imprimé seulement pour la pizza dessert).
17. **Photos des dépliants.** Mention imprimée : « Photographies non contractuelles. Crédits photos : Arobase Design, O’Cadre, 123RF. » 123RF est une banque d’images. Quelles photos sont celles des plats de la maison (les pizzas et flamms légendées par numéro ou par nom le semblent), lesquelles viennent de la banque d’images ? Sans réponse, un recadrage ne peut pas être présenté comme la photo du plat servi.
18. **Flamm Forestière 40x60 à Forbach.** 24 € imprimé, soit le même prix que la Gratinée (24 €) alors que la Forestière est plus chère dans les deux autres tailles. Lu identique par les deux lecteurs et relu sur le scan : coquille du dépliant ou prix réel ?
19. **Sauces Rustico et Scampi.** « pignons de pain » est imprimé (Forbach, Saint-Avold) : probablement « pignons de pin ». À Betting, la composition de Rustico est plus courte (« pesto tomate séchée, jambon de Parme ») et un seul « + 5 € » est imprimé entre les lignes Rustico et Scampi : vaut-il pour les deux ? Les neuf autres sauces n’ont aucune composition imprimée.
20. **Desserts.** Tiramisu à 4,50 € (Forbach, Saint-Avold) ou 4 € « au choix : nature / nutella / speculos » (Betting). « Pizza Nutella » Normale (4 personnes) 11 € / Maxi (8 personnes) 20 € à Forbach ; « Pizza dessert » 2-4 pers. 11 €, 4-8 pers. 20 €, 8-12 pers. 30 € à Betting et Saint-Avold, avec une composition différente. Quelle version par secteur ?
21. **Mentions de commande et de paiement.** Les dépliants impriment « Commandez sur notre site internet www.ocadre.com » et, à Forbach et Saint-Avold, « Carte bancaire acceptée en livraison » (absent à Betting). Toujours d’actualité, et vrai aussi à Betting ?
22. **Orthographes qui varient.** « Arancina à la viande » (Forbach) / « Arancini à la viande » (Betting, Saint-Avold) ; « Poulet mariné chaud » (Forbach) / « Poulet mariné » ; « Penne » / « Penne Rigate » (Betting) ; « Crème champignons - poulet mariné » / « Poulet mariné crème champignons » (Betting). Quelle forme retenir ?
