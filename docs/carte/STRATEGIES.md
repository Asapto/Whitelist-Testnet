# O’Cadre : trois stratégies de carte, une recommandation, une architecture

Document de travail du 3 décembre 2026. Il s’appuie sur le catalogue vérifié (`../donnees/catalogue.json`) et sur l’audit (`AUDIT.md`).

> **Mise à jour du 4 décembre 2026, après la construction du site.** Le temps 1 de la recommandation (chapitre 6) est construit ; les temps 2 et 3 n’ont pas commencé et aucune donnée de vente n’existe toujours. Quatre points de ce document ne correspondent pas au site tel qu’il est : (1) le premier écran montre six cases (cinq envies et « Toute la carte »), pas la liste du § 7.5 ; les Signatures sont sous « Découvrir » et en tête des collections ; (2) aucune variation n’est repliée derrière une recette de tête ; (3) Les Classiques sont décrits par leur règle réelle, « Autour du jambon : la Reine et ses variantes », la formule « jambon, champignons, olives » ne valant pas pour les dix (la n° 13 Mozzarella n’a pas de champignons) ; (4) chaque carte écrit les noms comme son dépliant (« Pizza dessert », « Arancini à la viande », « Poulet mariné » à Betting et Saint-Avold). Détail des écarts : `COMPARAISON.md`, § 5 et § 7.

**Comment lire ce document**

- **Vérifié** : lu sur un des trois dépliants (Forbach, Betting, Saint-Avold) ou calculé à partir d’eux. Les dépliants ne sont pas datés : tout prix cité est « le prix de la carte publiée par le restaurant, confirmé à la commande ».
- **Jugement** : mon avis de consultant, argumenté, sans mesure derrière.
- **Hypothèse** : supposition à faire confirmer par le propriétaire ou par la cuisine.
- **Concept** : idée de produit qui n’existe sur aucun dépliant. Elle n’est pas vendable et n’apparaît pas sur le site comme disponible.
- **Aucune donnée de vente n’existe dans ce dossier.** Je ne sais pas ce qui se vend. Aucune phrase de ce document ne dit qu’un produit est populaire, préféré ou rentable.

Abréviations : F = dépliant Forbach, B = dépliant Betting (secteur Freyming-Merlebach du site), SA = dépliant Saint-Avold.

---

## 1. Le point de départ, en dix faits vérifiés

1. La carte Forbach compte 98 lignes, dont 35 pizzas numérotées (35,7 %). Betting en compte 96, Saint-Avold 95.
2. 33 pizzas sur 35 existent en trois tailles (29 cm, 40 cm, 40x60 cm) ; les n° 34 et 35 n’existent qu’en 29 cm.
3. La grille des pizzas n’a que cinq niveaux de prix. En 29 cm, 31 pizzas sur 35 coûtent entre 9,50 € et 10,50 €.
4. Les olives sont sur 25 pizzas, les champignons sur 20, le jambon sur 13. Onze pizzas portent le trio jambon, champignons, olives.
5. Cinq pizzas sont exactement « la Reine plus un ingrédient » : Napolitaine, Romaine, Sophia, Dame blanche, Palm Beach. 21 paires de pizzas sont des quasi-doublons (indice de Jaccard à 0,6 ou plus) et la Reine est dans 8 d’entre elles.
6. À l’inverse, 13 recettes ne ressemblent à aucune autre au seuil retenu, dont la n° 30 qui porte le nom de la maison.
7. 23 garnitures de pizza sur 44 ne servent qu’à une seule pizza ; 13 d’entre elles ne servent à aucune autre recette de toute la carte.
8. Deux produits sont composés par le client : la pizza n° 29 « Spéciale : 4 ingrédients au choix » et les pâtes fraîches (pâtes ou raviolis + 1 sauce + 1 fromage).
9. La 40 cm coûte exactement le double de la 29 cm sur 8 lignes de prix sur 12. Les grandes tailles n’apportent pas d’économie lisible : elles apportent un format.
10. Trois mentions de fabrication sont imprimées : pâtes « fabriquées sur place », sauces « faites maison », desserts « fabriqués sur place ».

Le problème de la carte n’est donc pas le nombre de recettes. C’est que 35 lignes égales, classées par prix, cachent à la fois les variations d’une même recette (faits 4 et 5) et les recettes qui n’existent qu’ici (fait 6).

---

## 2. Stratégie A : « Simplification de la perception »

**Principe.** Toutes les recettes sont conservées. On en montre beaucoup moins à la fois.

### Architecture

- Les 35 pizzas sont rangées en familles de composition au lieu d’une liste par prix. Les familles viennent des grappes calculées dans l’audit (§ 4.2) : une famille « Reine » (jambon, champignons, olives), une famille « poivrons », un groupe « ingrédient vedette », un groupe « anchois », et les recettes isolées.
- Les autres catégories gardent leur titre imprimé : flamms, pâtes fraîches, viandes, salades, spécialités, desserts, boissons.
- Les variations sont pliées sous leur recette de tête :
  - la Reine, puis ses ajouts (pepperoni, anchois, œuf, crème fraîche, ananas ; câpres, chèvre et miel) ;
  - la Flamm, puis Gratinée (+ mozzarella), puis Forestière (+ champignons) ;
  - l’escalope panée, puis ses quatre garnitures.

### Premier écran (téléphone)

Ce qui est montré d’abord, exactement :

1. le choix du secteur, s’il n’est pas déjà fait (les prix et quelques recettes changent d’un dépliant à l’autre) ;
2. huit portes : Pizzas, Flamms, Pâtes fraîches, Viandes, Salades, Spécialités, Desserts, Boissons, chacune avec son nombre de produits ;
3. sous « Pizzas », cinq lignes de famille au lieu de 35 numéros, chacune avec son prix de départ en 29 cm.

Comment le reste est atteint :

- un tap sur une famille ouvre ses recettes, numéros, compositions et trois prix visibles ;
- un bouton « Toute la carte » reste visible en permanence et ouvre la liste complète par numéro, telle que sur le dépliant ;
- un champ « N° » envoie directement à une pizza.

### Nommage

Aucun nom ne change. Les numéros restent. Les familles portent un nom descriptif tiré des compositions (« Jambon, champignons, olives »). Sous chaque variante, une ligne dit l’écart avec la recette de tête : « la Reine + œuf ».

### Ce qui change en cuisine

Rien. Mêmes recettes, mêmes numéros, mêmes tickets.

### Risques

- **Faible désir** *(jugement)* : une carte mieux rangée reste un catalogue. Des familles nommées par leurs ingrédients n’ont pas d’identité.
- **Variantes moins visibles** : une recette pliée sous la Reine demande un tap de plus. Sans chiffres de vente, je ne sais pas si l’une d’elles est la plus commandée de la carte.
- **Familles calculées** : le découpage dépend d’un seuil (0,40). À un autre seuil, les groupes changent (audit § 4.2).

---

## 3. Stratégie B : « Rationalisation de l’offre »

**Principe.** La carte raccourcit vraiment : on fusionne ou on retire des recettes.

**Statut de tout ce chapitre : recommandations en attente.** Les candidats ci-dessous sortent du calcul de similarité, pas des ventes. Aucun ne doit être retiré avant 8 à 12 semaines de relevés de caisse et un coût matière par recette (voir `MENU_ENGINEERING.md`). Une recette redondante sur le papier peut être celle que les habitués commandent chaque semaine.

### Candidats, par rang

**Rang 1 : fusion en « Reine + ajout » (la recette reste faisable, la ligne disparaît)**

| Pizza | Écart avec la Reine (n° 2) | Jaccard avec la Reine | Prix 29 cm F | Reine 29 cm F |
|---|---|---|---|---|
| n° 8 Sophia | + œuf | 0,75 | 9,50 € | 8 € |
| n° 12 Dame blanche | + crème fraîche | 0,75 | 9,50 € | 8 € |
| n° 20 Palm Beach | + ananas | 0,75 | 9,80 € | 8 € |
| n° 6 Romaine | + anchois | 0,75 | 9,50 € | 8 € |

**Rang 1 bis : paire la plus proche de la carte**

- n° 6 Romaine et n° 19 Capri (0,80) : la Capri est la Romaine plus des câpres. Garder une seule des deux lignes. Si la Romaine devient « Reine + anchois », c’est la Capri qui reste.

**Rang 2 : absorption par une voisine**

- n° 23 Royale : la Reine plus salami et artichauts (0,60 avec la n° 2 et avec la n° 7).
- n° 1 Napolitaine : la Reine plus « pepperoni », au même prix que la Reine (8 € en 29 cm). Réserve : c’est l’une des deux seules pizzas du premier niveau de prix.

**Rang 3 : à trancher sur chiffres uniquement**

- n° 7 Salami, n° 10 Chorizo, n° 18 Parme : la même structure (champignons, olives, une charcuterie). Une seule ligne « au choix » est possible, mais la Parme est à un autre niveau de prix.
- n° 16 Fruits de mer et n° 13 Mozzarella : chacune porte un ingrédient qui ne sert à aucune autre recette de la carte (fruits de mer, mozzarella fraîche).
- À Betting et Saint-Avold : n° 21 Orientale et n° 27 Sucuk (0,60), merguez contre saucisse turque.

**Hors pizzas**

- Flamm, Gratinée, Forestière : une échelle d’ajouts. Une ligne et deux ajouts suffiraient.
- Pizza n° 26 Poulet et Flamm Poulet : mêmes garnitures sur deux bases (0,67).
- Boissons à Forbach : 12 lignes dont cinq bières, contre 9 lignes sur les deux autres dépliants.

**À ne pas toucher malgré la similarité** *(jugement)*

- n° 9 Végétarienne et n° 11 Quatre saisons (0,71) : la n° 9 est l’une des deux seules pizzas sans viande ni poisson d’après la composition.
- n° 34 Bacon et n° 35 Kansas : le seul format double pâte de la carte.

### Ampleur

Rangs 1, 1 bis et 2 appliqués en entier : six lignes en moins (n° 1, 8, 12, 20, 23, et la Romaine ou la Capri). La carte des pizzas passe de 35 à 29 numéros à Forbach. Le rang 3 n’est pas chiffré : il dépend des ventes.

### Architecture, premier écran, nommage

- Architecture : celle du dépliant, raccourcie. Les numéros retirés ne sont jamais réattribués.
- Premier écran : la liste des pizzas restantes par niveau de prix, puis les autres catégories.
- Nommage : les noms retirés restent trouvables. Chercher « Sophia » ou « 8 » mène à « la Reine + œuf ».

### Ce qui change en cuisine

- **Stock** : presque rien. L’œuf, la crème, l’ananas, l’anchois, le salami et les artichauts servent à d’autres recettes. Seuls deux ingrédients sortiraient : le « pepperoni » si la Napolitaine part, les câpres si c’est la Capri qui part.
- **Gestes** : aucun geste supprimé, puisque « Reine + ajout » se prépare comme avant.
- **Prise de commande** : moins de noms à connaître, mais plus de commandes « avec supplément » à noter.
- **Conclusion** *(jugement)* : les doublons partagent leurs ingrédients, donc les retirer n’allège pas la mise en place. Ce sont les recettes singulières qui portent les ingrédients à usage unique, et ce sont celles qu’on veut garder.

### Risques

- **Les prix bougent.** La grille de suppléments imprimée ne redonne pas les prix actuels. À Forbach en 29 cm, la Reine (8 €) plus un supplément « viande/poisson » (2 €) fait 10 €, contre 9,50 € pour la Romaine. La Napolitaine, elle, est au prix de la Reine. Toute fusion est une décision de prix qui n’appartient qu’au propriétaire.
- **Les habitués.** Retirer un numéro commandé depuis des années coûte plus qu’une ligne de carte. Aucune donnée ne permet de mesurer ce risque aujourd’hui.
- **Trois cartes.** Les trois dépliants diffèrent déjà (n° 27, flamm Carbo, salade Parisienne). Rationaliser sans décider d’abord si la carte est commune ajoute un quatrième état.
- **Pas d’identité gagnée** : une carte plus courte n’est pas une carte plus désirable.

---

## 4. Stratégie C : « Carte signature »

**Principe.** La carte se lit comme une sélection de la maison : des collections, des produits emblématiques, des créations.

### Architecture

- Une collection de tête, « Les Signatures », faite des recettes que la carte ne décline pas ailleurs.
- Des collections de pizzas nommées, peu nombreuses, chacune avec une phrase d’intention.
- Les flamms et les pâtes fraîches traitées comme deux savoir-faire, pas comme des annexes.
- Des créations exclusives : pizza deux saveurs, Carré⁴, Carré du Mois. **Ce sont des concepts** : rien de tel n’est imprimé, rien n’est vendable (`concepts.actifs = false`). Leur faisabilité est dans `CONCEPTS.md`.

### Produits emblématiques (existants, argument : la recette imprimée)

- n° 30 O’Cadre : le nom de la maison ; roquette, crème balsamique et tomates cerises ne servent à aucune autre pizza ; mention « pizza tiède » sur B et SA.
- n° 34 Bacon et n° 35 Kansas : double pâte, double mozzarella, moitié crème moitié sauce tomate, 29 cm uniquement.
- n° 33 Poivre : base poivrée, beurre persillé.
- n° 27 Carbo (F) : base carbonara ; la même recette est une flamm sur B et SA.
- Le format 40x60 cm : imprimé sur les trois dépliants, titré « Les Familiales » sur B et SA.
- La n° 29 Spéciale : la seule pizza que le client compose.

### Premier écran

Une accroche, la n° 30 en tête, les quatre ou cinq Signatures avec leurs prix, puis les portes des collections. Le bouton « Toute la carte » et le champ « N° » restent visibles.

### Nommage

Des noms de collection éditoriaux. Les noms et numéros des produits ne changent pas.

### Ce qui change en cuisine

- Sans création nouvelle : rien.
- Avec créations : de nouveaux gestes, de nouvelles règles de prix, un risque sur les marques halal (voir `CONCEPTS.md`).

### Risques

- **Promesse plus grande que la preuve** : « signature » ne doit pas devenir « meilleure vente » ou « recette historique ». Rien de tel n’est établi.
- **Habitués désorientés** si les numéros passent au second plan.
- **Collections floues** : des noms comme « gourmandes » ou « intenses » ne disent pas ce qu’il y a dans l’assiette s’ils ne sont pas tenus par une règle de composition.
- **Créations lancées sans pilote** : complexité en cuisine un samedi soir.

---

## 5. Grille de comparaison

Notes de 1 (faible) à 5 (fort). **Ce sont des jugements de consultant, pas des mesures.** Pour la complexité en cuisine, 5 veut dire « aucune complexité ajoutée ».

| Critère | A. Perception | B. Rationalisation | C. Signature | Pourquoi |
|---|---|---|---|---|
| Facilité de décision | 4 | 4 | 4 | A réduit l’affichage de 35 lignes à 5 familles. B réduit la liste de 6 lignes seulement. C guide par l’envie mais ajoute un vocabulaire à apprendre. |
| Attractivité | 3 | 2 | 5 | A range, B retire, C raconte. Seule C met en avant ce qui est propre à la maison. |
| Différenciation | 2 | 2 | 5 | A et B produisent une carte de pizzeria ordinaire, mieux tenue. C part de la n° 30, de la double pâte et du 40x60. |
| Potentiel commercial | 3 | 3 | 4 | Non mesurable sans ventes. C expose les niveaux de prix hauts (10,50 € et 11 €) et les formats ; A et B ne déplacent rien. |
| Fidélisation des habitués | 5 | 2 | 3 | A garde tout, numéros compris. B retire des recettes. C les garde mais peut les reléguer. |
| Complexité en cuisine | 5 | 4 | 3 | A ne change rien. B allège peu (les doublons partagent leurs ingrédients) et ajoute des suppléments. C coûte dès qu’une création est lancée ; sans création, elle vaut 5. |
| Cohérence de marque | 3 | 3 | 5 | « O’Cadre » et le carré ne sont portés que par C. |

Lecture : A est sûre et terne, B est risquée et rapporte peu tant que les ventes sont inconnues, C est la seule désirable mais elle demande des garde-fous.

---

## 6. Recommandation : « la façade signature, la carte entière derrière, la rationalisation sur preuves »

Je recommande une combinaison, en trois temps. Elle prend la façade de C, le mécanisme de A, et reporte B.

### Temps 1 : maintenant, sur le site (présentation de produits réels uniquement)

- **De C** : des collections peu nombreuses, « Les Signatures » en tête, une entrée par intentions, le 40x60 présenté comme format à partager, la n° 29 comme point d’entrée de « Composer mon carré ».
- **De A** : aucune recette retirée ; les variations pliées sous leur recette de tête ; « Toute la carte » et le champ « N° » visibles en permanence ; les trois prix lisibles sur chaque produit sans effet ni attente.
- **Garde-fou** : chaque collection est définie par une règle de composition écrite (chapitre 7). Aucune phrase ne parle de ventes, de préférence des clients ou d’ancienneté d’une recette.
- **En cuisine** : rien ne change. Le ticket annoncé au téléphone porte toujours le numéro et le nom imprimés.

### Temps 2 : 8 à 12 semaines de mesure

- Relever les ventes par produit, taille et secteur ; chiffrer le coût matière des recettes (`MENU_ENGINEERING.md`).
- Répondre aux questions ouvertes du catalogue : grille en vigueur par secteur, n° 27, règles calzone, liste des ingrédients de la n° 29, marques halal.
- Piloter au plus un concept, dans un seul restaurant (`CONCEPTS.md`).

### Temps 3 : décisions sur preuves

- Appliquer B là où les chiffres le confirment : fusionner les variantes peu vendues, garder celles qui se vendent.
- Décider si les trois secteurs partagent une seule carte.
- Généraliser ou abandonner le concept piloté.

### Pourquoi pas C seule, ni A seule

- C seule lancerait des créations sans mesure et risquerait de cacher les numéros des habitués.
- A seule ne répond pas à « plus de désir, une identité plus forte ».
- B d’abord serait une décision à l’aveugle.

---

## 7. Architecture finale

### 7.1 Évaluation du classement suggéré

| Collection suggérée | Verdict | Raison |
|---|---|---|
| Signatures | **Gardée** | Règle objective possible : base ou pâte imprimée différente, ou nom de la maison. Cinq pizzas à Forbach, quatre ailleurs. |
| Incontournables | **Renommée « Les Classiques »** | « Incontournable » affirme une popularité que rien ne prouve. « Classique » décrit un répertoire : la Reine et ses variations. |
| Gourmandes | **Gardée, tenue par une règle** | Seul, le mot ne dit rien. Fixé à « salami, chorizo ou jambon de Parme », il devient lisible. |
| Intenses | **Gardée, tenue par une règle** | Fixé à « bœuf haché, poulet, kebab, merguez, saucisse turque ». Le mot ne doit pas promettre du piquant : un seul pictogramme piment existe sur les pizzas (n° 3, Forbach). |
| Végétales | **Remplacée par « Mer & Jardin » et par un filtre** | Deux pizzas seulement sont sans viande ni poisson d’après la composition (n° 4 et n° 9), et la n° 4 est faite de fromages : « végétale » serait faux. La collection regroupe les sept pizzas sans viande ni charcuterie ; un filtre « sans viande ni poisson (d’après la composition) » isole les deux. |
| Flamms | **Gardée** | Catégorie imprimée, base crème fraîche, 8 ou 9 recettes. |
| Atelier italien | **Gardée et élargie** | Pâtes fraîches composées, lasagnes, arancina, et les cinq escalopes, que le dépliant sert « accompagnées de pâtes fraîches et de salade ». Réserve : l’escalope curry n’a rien d’italien ; le sous-titre « Escalopes » suffit à ne rien affirmer. |
| Desserts | **Gardée** | Catégorie imprimée. |
| *(absentes)* | **Ajoutées** | Le classement suggéré oublie les salades (10 produits), les boissons (13) et la n° 29. Elles reçoivent une maison chacune. |

### 7.2 Les maisons

Six portes au premier niveau, onze maisons au total.

| Porte (premier niveau) | Maisons | Phrase éditoriale (rien qui ne soit imprimé) |
|---|---|---|
| **Les Carrés** | Les Signatures | « Une base ou une pâte à part, et le carré qui porte notre nom. » |
| | Les Classiques | « Jambon, champignons, olives : la Reine, et ce qu’on lui ajoute. » |
| | Les Gourmandes | « Salami, chorizo, jambon de Parme. » |
| | Les Intenses | « Bœuf haché, poulet, kebab, merguez. » |
| | Mer & Jardin | « Anchois, thon, saumon, fruits de mer, légumes, fromages : sans viande ni charcuterie. » |
| | Composer mon carré | « N° 29 : vos 4 ingrédients. » |
| **Les Flamms** | Les Flamms | « Base crème fraîche. » |
| **L’Atelier italien** | L’Atelier italien | « Pâtes fabriquées sur place, sauces faites maison. » |
| **Les Salades** | Les Salades | (pas de phrase : le titre suffit) |
| **Les Desserts** | Les Desserts | « Fabriqués sur place. » |
| **Les Boissons** | Les Boissons | (pas de phrase) |

Remarques :

- « Les Carrés » est le mot de la maison pour ses pizzas. Les dépliants n’impriment pas « carré » : le mot vient de l’identité de la marque et des photos, pas de la carte. **Hypothèse à confirmer** : 29 x 29 cm et 40 x 40 cm.
- La phrase de Mer & Jardin s’écrit « d’après la composition » dès qu’elle sert d’argument alimentaire.
- La phrase des Intenses n’annonce pas « halal ». Fait vérifié : les sept pizzas de cette collection portent l’étoile verte sur tous les dépliants où elles figurent. L’affichage de l’étoile reste produit par produit, secteur par secteur, et attend la réponse du propriétaire sur les écarts.
- Ordre de priorité des règles, pour qu’aucune pizza n’ait deux maisons : Signatures, puis Composer, puis la règle de composition.

### 7.3 Affectation de chaque produit

Chaque produit réel a une maison et une seule. Les compositions sont celles du dépliant de référence (Forbach quand le produit y figure).

<!-- gen:affectation -->
#### Les Signatures : 5 produits (F 5 · B 4 · SA 4)

Règle d’affectation : Base ou pâte imprimée différente de « sauce tomate et fromage », ou nom de la maison.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| n° 27 Carbo | Base carbonara, parmesan, œuf | F seulement | - |
| n° 30 O’Cadre | Roquette, jambon de Parme, copeaux de parmesan, crème balsamique, tomates cerises | F, B, SA | - |
| n° 33 Poivre | Viande hachée, base poivrée, beurre persillé, oignons | F, B, SA | étoile halal ✱ (B, SA seulement) |
| n° 34 Bacon | Bacon, double pâte, double mozzarella, moitié crème, moitié sauce tomate, oignons, tomates | F, B, SA | - |
| n° 35 Kansas | Viande de bœuf hachée, double pâte, double mozzarella, moitié crème, moitié sauce tomate, oignons, emmental, épices, tomates | F, B, SA | étoile halal ✱ (partout où il figure) |

#### Les Classiques : 10 produits (F 10 · B 10 · SA 10)

Règle d’affectation : Jambon pour seule charcuterie (la Reine et ses variations) ; la n° 1 y est rangée avec la Reine.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| n° 2 Reine | Jambon, Champignons frais, olives | F, B, SA | - |
| n° 1 Napolitaine | Pepperoni, Jambon, champignons frais, olives | F, B, SA | - |
| n° 6 Romaine | Anchois, jambon, champignons frais, olives | F, B, SA | - |
| n° 8 Sophia | Œufs, champignons frais, jambon, olives | F, B, SA | - |
| n° 12 Dame blanche | Crème fraîche, champignons frais, jambon, olives | F, B, SA | - |
| n° 20 Palm Beach | Ananas, champignons frais, jambon, olives | F, B, SA | - |
| n° 19 Capri | Câpres, anchois, champignons frais, jambon, olives | F, B, SA | - |
| n° 15 Chèvre miel | Fromage de chèvre, miel, champignons frais, jambon, olives | F, B, SA | - |
| n° 13 Mozzarella | Mozzarella fraîche, jambon, olives | F, B, SA | - |
| n° 11 Quatre saisons | Jambon, cœurs d’artichauts, champignons frais, asperges, poivrons, olives | F, B, SA | - |

#### Les Gourmandes : 6 produits (F 6 · B 6 · SA 6)

Règle d’affectation : Salami, chorizo ou jambon de Parme dans la composition.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| n° 7 Salami | Salami, champignons frais, olives | F, B, SA | - |
| n° 10 Chorizo | Chorizo, champignons frais, olives | F, B, SA | - |
| n° 18 Parme | Jambon de Parme, champignons frais, olives | F, B, SA | - |
| n° 23 Royale | Salami, jambon, champignons frais, cœurs d’artichauts, olives | F, B, SA | - |
| n° 17 Dynamite | Salami, jambon, chorizo, merguez, champignons frais, olives | F, B, SA | - |
| n° 24 Mexicaine | Chorizo, jambon, maïs, poivrons frais, olives | F, B, SA | - |

#### Les Intenses : 7 produits (F 6 · B 7 · SA 7)

Règle d’affectation : Bœuf haché, poulet, kebab, merguez ou saucisse turque, sans charcuterie.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| n° 14 Bolognaise | Viande hachée pur bœuf | F, B, SA | étoile halal ✱ (partout où il figure) |
| n° 21 Orientale | Merguez, poivrons, champignons frais, olives | F, B, SA | étoile halal ✱ (partout où il figure) |
| n° 27 Sucuk | Saucisse turque, poivrons, champignons frais, olives | B, SA seulement | étoile halal ✱ (partout où il figure) |
| n° 25 Kebab | Viande de kebab, crème fraîche, tomates, poivrons, oignons, olives | F, B, SA | étoile halal ✱ (partout où il figure) |
| n° 26 Poulet | Blanc de poulet mariné, champignons frais, poivrons, olives, sauce andalouse | F, B, SA | étoile halal ✱ (partout où il figure) |
| n° 31 Texane | Viande de bœuf hachée, poivrons, oignons, champignons frais, sauce barbecue, olives | F, B, SA | étoile halal ✱ (partout où il figure) |
| n° 32 Dijonnaise | Poulet, moutarde, oignons, tomates fraîches, basilic | F, B, SA | étoile halal ✱ (partout où il figure) |

#### Mer & Jardin : 7 produits (F 7 · B 7 · SA 7)

Règle d’affectation : Ni viande ni charcuterie dans la composition : poisson, fruits de mer, légumes ou fromages.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| n° 4 Quatre fromages | Mozzarella, chèvre, raclette, mimolette | F, B, SA | sans viande ni poisson (d’après la composition) |
| n° 9 Végétarienne | Asperges, maïs, champignons frais, cœurs d’artichauts, poivrons, olives | F, B, SA | sans viande ni poisson (d’après la composition) |
| n° 3 Sicilienne | Anchois, oignons, olives, huile piquante | F, B, SA | pictogramme piment (F) |
| n° 22 Saint-Tropez | Anchois, basilic, tomates fraîches, oignons, cœurs d’artichauts, olives | F, B, SA | - |
| n° 5 Catalane | Thon, champignons frais, poivrons, olives, maïs | F, B, SA | - |
| n° 16 Fruits de mer | Fruits de mer, champignons frais, olives | F, B, SA | - |
| n° 28 Saumon | Saumon, artichauts | F, B, SA | - |

#### Composer mon carré : 1 produits (F 1 · B 1 · SA 1)

Règle d’affectation : Recette choisie par le client (n° 29) ; porte aussi les options réelles.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| n° 29 Spéciale | 4 ingrédients au choix | F, B, SA | - |

#### Les Flamms : 9 produits (F 8 · B 9 · SA 9)

Règle d’affectation : Catégorie imprimée « Flamms », base crème fraîche.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| Flamm | Lardons, oignons | F, B, SA | - |
| Gratinée | Lardons, oignons, mozzarella | F, B, SA | - |
| Forestière | Lardons, champignons frais, oignons, mozzarella | F, B, SA | - |
| Provençale | Jambon blanc, raclette, oignons, tomates, mozzarella | F, B, SA | - |
| Raclette | Jambon fumé, pommes de terre, raclette, oignons, mozzarella | F, B, SA | - |
| Carbo | Base sauce carbonara, parmesan, œuf | B, SA seulement | - |
| Saumon | Saumon, oignons, mozzarella | F, B, SA | - |
| Poulet | Blanc de poulet mariné, champignons frais, poivrons, olives, mozzarella | F, B, SA | étoile halal ✱ (partout où il figure) |
| Saint-Jacques | Noix de Saint-Jacques, moules, persil, mozzarella | F, B, SA | - |

#### L’Atelier italien : 7 produits (F 7 · B 7 · SA 6)

Règle d’affectation : Pâtes fraîches composées, escalopes (servies avec pâtes fraîches et salade), spécialités.

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| Escalope panée | Escalope de poulet panée | F, B, SA | étoile halal ✱ (partout où il figure) |
| Escalope forestière | Escalope de poulet panée, crème, champignons | F, B, SA | étoile halal ✱ (partout où il figure) |
| Escalope parmigiana | Escalope de poulet panée, sauce tomate, aubergine, tomates, parmesan, mozzarella | F, B, SA | étoile halal ✱ (partout où il figure) |
| Escalope curry | Escalope de poulet panée, sauce curry, poivrons | F, B seulement | étoile halal ✱ (partout où il figure) |
| Escalope gorgonzola | Escalope de poulet panée, gorgonzola, crème, mozzarella | F, B, SA | étoile halal ✱ (partout où il figure) |
| Arancina à la viande | Boules de riz, petits pois, sauce tomate, mozzarella, viande hachée | F, B, SA | étoile halal ✱ (partout où il figure) |
| Lasagnes bolognaise | (aucune composition imprimée) | F, B, SA | étoile halal ✱ (partout où il figure) |
| Pâtes fraîches composées | PÂTES 9,80 € ou RAVIOLIS 10,80 € + 1 SAUCE + 1 FROMAGE (le 2e + 0,50 €). Formes : Spaghettis, Penne, Fusilli, Tagliatelles, Gnocchis. Raviolis : Speck (lardons), Champignons, Ricotta (+ épinards), Saumon. Sauces : Tomates-basilic, Arrabbiata, 4 fromages, Bolognaise, Carbonara, Pesto-basilic, Champignons, Crème champignons - poulet mariné, Saumon fumé, Scampi, Rustico | F, B, SA (Scampi : F, B seulement) | étoile halal ✱ sur les sauces Bolognaise et Crème champignons - poulet mariné ; pictogramme piment sur Arrabbiata |

#### Les Salades : 10 produits (F 9 · B 10 · SA 10)

Règle d’affectation : Catégorie imprimée « Salades ».

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| Salade fraîcheur | Salade verte, tomates, croûtons de pain, olives | F, B, SA | sans viande ni poisson (d’après la composition) |
| Vosgienne | Salade verte, tomates, crème fraîche, lardons, croûtons de pain, olives | F, B, SA | - |
| Océane | Salade verte, thon, tomates, œuf, olives | F, B, SA | - |
| Niçoise | Salade verte, tomates, œufs durs, anchois, maïs, olives | F, B, SA | - |
| O’Cadre | Salade verte, roquette, copeaux de parmesan, tomates, crème balsamique, jambon de Parme, olives | F, B, SA | étoile halal ✱ (B, SA seulement) |
| César | Salade verte, copeaux de parmesan, œuf dur, blancs de poulet panés, sauce césar | F, B, SA | étoile halal ✱ (partout où il figure) |
| Kebab | Salade verte, tomates, oignons, olives, viande kebab, sauce kebab | F, B, SA | étoile halal ✱ (partout où il figure) |
| Poulet mariné chaud | Salade verte, tomates, olives, oignons, champignons, poulet mariné chaud | F, B, SA | étoile halal ✱ (F seulement) |
| Saumon | Salade verte, saumon, oignons, tomates, olives | F, B, SA | - |
| Parisienne | Salade verte, tomates, jambon, œuf, emmental, olives | B, SA seulement | - |

#### Les Desserts : 4 produits (F 4 · B 2 · SA 3)

Règle d’affectation : Catégorie imprimée « Desserts ».

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| Pizza Nutella | Nutella, crème dessert, banane et/ou poire et/ou ananas | F, B, SA | - |
| Tiramisu | (aucune composition imprimée) | F, B, SA | - |
| Tiramisu Nutella | (aucune composition imprimée) | F, SA seulement | - |
| Mousse au chocolat | (aucune composition imprimée) | F seulement | - |

#### Les Boissons : 13 produits (F 12 · B 9 · SA 9)

Règle d’affectation : Catégorie imprimée « Boissons ».

| Produit | Composition imprimée (référence) | Dépliants | Marques imprimées |
|---|---|---|---|
| Sodas | (aucune composition imprimée) | F, B, SA | - |
| Sodas | (aucune composition imprimée) | F seulement | - |
| Maxi sodas | (aucune composition imprimée) | F, B, SA | - |
| Eaux minérales | (aucune composition imprimée) | F, B, SA | - |
| San Pellegrino | (aucune composition imprimée) | F seulement | - |
| Kronenbourg | (aucune composition imprimée) | F, B, SA | - |
| Heineken | (aucune composition imprimée) | F, B, SA | - |
| Bitburger | (aucune composition imprimée) | F seulement | - |
| Licorne Black | (aucune composition imprimée) | F seulement | - |
| Desperados | (aucune composition imprimée) | F, B, SA | - |
| Vin rosé | (aucune composition imprimée) | F, B, SA | - |
| Vin rouge | (aucune composition imprimée) | F, B, SA | - |
| Lambrusco | (aucune composition imprimée) | B, SA seulement | - |

Contrôle (script `construire_strategie.py`) : 79 produits du catalogue, 79 affectés, chacun une seule fois (Les Signatures 5 ; Les Classiques 10 ; Les Gourmandes 6 ; Les Intenses 7 ; Mer & Jardin 7 ; Composer mon carré 1 ; Les Flamms 9 ; L’Atelier italien 7 ; Les Salades 10 ; Les Desserts 4 ; Les Boissons 13), plus le bloc composé des pâtes fraîches rangé dans L’Atelier italien.
<!-- /gen:affectation -->

### 7.4 Cas à signaler

- **n° 27** : Carbo à Forbach (Signatures), Sucuk à Betting et Saint-Avold (Intenses). Deux produits, un numéro. Question ouverte au propriétaire.
- **n° 1 Napolitaine** : « Pepperoni » est imprimé sans précision (saucisson piquant ou piment). Elle est rangée avec la Reine, dont elle partage le prix et les trois autres garnitures.
- **n° 15 Chèvre miel** : contient le trio de la Reine, donc rangée aux Classiques. C’est le seul miel de la carte : elle est aussi proposée sous l’intention « découvrir ».
- **n° 17 Dynamite** : contient de la merguez, mais aussi salami, jambon et chorizo. Rangée aux Gourmandes par la règle de priorité.
- **n° 4 Quatre fromages** : rangée dans Mer & Jardin faute de mieux. Si le propriétaire préfère, une septième collection « Fromages » ne contiendrait qu’elle : je ne la recommande pas.
- **Salade fraîcheur (3 €)** : c’est un accompagnement par son prix. Elle reste dans Les Salades et sert aussi de suggestion d’accompagnement (`MENU_ENGINEERING.md`).
- **Salade O’Cadre** : l’étoile halal imprimée sur B et SA contredit le jambon de Parme de la composition. Ne jamais l’afficher sans confirmation.

### 7.5 Ce que montre le premier écran de la carte (téléphone)

1. **Le secteur**, si ce n’est pas déjà fait : trois boutons. Le choix est retenu.
2. **Cinq intentions** : « J’ai envie d’un classique », « de découvrir », « de quelque chose de généreux », « de relever le goût », « de composer mon carré » (`UX_DECOUVERTE.md`).
3. **Les Signatures** : cinq fiches à Forbach, quatre à Betting et Saint-Avold. Chaque fiche porte le numéro, le nom, la composition imprimée et les prix.
4. **Les portes des autres maisons**, avec leur nombre de produits.
5. **En permanence**, dans une barre fixe : « Toute la carte », « N° », « Mon ticket », « Appeler ».

Compte : cinq produits visibles d’abord, au lieu de 35 lignes de pizzas. Les 98 lignes de la carte Forbach restent à un ou deux taps, et « Toute la carte » les donne toutes, avec leurs prix, sans JavaScript ni animation.

### 7.6 Règles de présentation qui tiennent l’architecture

- Le numéro et le nom imprimés figurent sur chaque fiche et sur le ticket.
- Les prix des trois tailles sont lisibles sur la fiche, sans survol.
- Une variante affiche son écart avec la recette de tête (« la Reine + anchois »). L’écart est calculé sur les compositions imprimées.
- Aucune étiquette de vente (« le plus commandé », « coup de cœur des clients »).
- Une mise en avant éditoriale se signe : « le choix de la maison » n’est utilisable que si le propriétaire le choisit lui-même.
- Les images de synthèse gardent leur légende et n’illustrent jamais un plat précis.
- Les grandes tailles se présentent par le format (« une seule pièce à partager »), jamais par une économie, et sans nombre de parts ou de personnes : rien de tel n’est imprimé pour les pizzas.

---

## 8. Ce que le propriétaire doit trancher pour aller plus loin

1. La grille de prix en vigueur dans chaque restaurant, et si la carte est commune aux trois secteurs.
2. Le n° 27 de chaque secteur.
3. Les noms des collections : « Les Gourmandes » et « Les Intenses » lui conviennent-ils avec leur règle de composition ?
4. Le mot « carré » pour les 29 et 40 cm, et les dimensions réelles.
5. Les marques halal affichables, produit par produit.
6. L’accès aux ventes de caisse par produit et par taille, sans quoi le temps 3 n’a pas lieu.
7. Les 22 questions du catalogue (`AUDIT.md`, § 9), dont celles qui touchent l’architecture : calzone, n° 29, bases des n° 12, 25, 27 et 33.
