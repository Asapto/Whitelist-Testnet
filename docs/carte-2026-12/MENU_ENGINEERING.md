# O’Cadre : menu engineering

Document de travail du 3 décembre 2026. Fichiers associés : `menu-engineering.csv` (une ligne par produit) et `menu-engineering-lignes.csv` (une ligne par produit, secteur et taille). F = Forbach, B = Betting, SA = Saint-Avold.

> **Mise à jour du 4 décembre 2026, après la construction du site.** Rien de ce document n’est affiché sur le site : aucune classe (« star », « plowhorse »…), aucune popularité, aucune marge. Les colonnes de ventes et de coûts des deux CSV sont toujours vides : elles ne peuvent être remplies que par le restaurant. Les CSV se régénèrent par `python3 docs/carte/construire_strategie.py` (qui lit `docs/donnees/catalogue.json`). Les leviers du § 2.5 construits sur le site se limitent à une suggestion « Avec ça » par ajout, au prix imprimé, jamais précochée, jamais de l’alcool, jamais répétée dans la session. Les formules du § 2.6 restent des hypothèses, éteintes.

> **Mise à jour du 10 décembre 2026.** Le propriétaire a décidé que Forbach applique les options de Freyming, aux mêmes montants par taille (29 cm / 40 cm / 40x60 cm) : calzone et pâte épaisse + 1 € / + 2 € / + 2 €, double pâte fromage + 2 € / + 4 € / + 6 €, fromages en supplément à 1 / 2 / 3 €, Saint-Jacques et escargots à 3 / 6 / 9 €. Le « Calzone + 1,50 € » et le « double pâte fromage + 2 € » sans taille cités ci-dessous restent ce qu’imprime le dépliant Forbach, plus ancien, mais ne sont plus ce que le site applique. Dans le tableau du § 2.5, les lignes « Calzone » et « Double pâte fromage » sont donc des additions de prix imprimés, pas les montants en vigueur sur le site (calzone 29 cm : + 1 €). Source : `reponses-proprietaire.json` ; détail dans `CARTE-FORBACH.md`, à la racine du dépôt. L’analyse ci-dessous n’a pas été réécrite.

> **Mise à jour du 10 décembre 2026, réponse b20.** Le propriétaire a écrit : « b20 la pizza nutella est en 3 tailles dans les deux restaurants ». Lecture du site : à Forbach, la Pizza Nutella prend les trois formats imprimés sur le dépliant de Freyming (« 2-4 personnes » 11 €, « 4-8 personnes » 20 €, « 8-12 personnes » 30 €). L’intitulé « Normale (4 personnes) » cité aux § 2.5 et 2.6 ci-dessous est celui du dépliant Forbach, plus ancien ; le site affiche désormais « 2-4 personnes », au même prix de 11 €. Source : `reponses-proprietaire.json` ; détail dans `CARTE-FORBACH.md`. L’analyse ci-dessous n’a pas été réécrite.

**État des données**

- **Connu** : les noms, les catégories, les compositions et les prix imprimés sur trois dépliants non datés. Ces prix restent « à confirmer à la commande ».
- **Inconnu** : les quantités vendues, les coûts matière, les marges, les temps de préparation. Les colonnes correspondantes sont **vides** dans les deux fichiers. Aucune n’a été estimée.
- Conséquence : **aucun produit n’est classé aujourd’hui.** Ce document donne le modèle à remplir, puis ce qu’on peut déjà dire sans ventes, en séparant les faits des hypothèses.

---

## 1. Le modèle

### 1.1 Les quatre classes

Chaque recette est située sur deux axes : sa popularité (part des ventes de sa famille) et sa marge unitaire.

| Classe | Popularité | Marge | Nom de travail | Conduite habituelle |
|---|---|---|---|---|
| **Star** | haute | haute | Étoile | Garder telle quelle, bien placée, ne pas toucher au prix sans raison. |
| **Plowhorse** | haute | basse | Valeur sûre à faible marge | Retravailler le coût (grammage, ingrédient cher) ou remonter le prix par petits pas ; ne pas mettre en avant. |
| **Puzzle** | basse | haute | Rentable mais peu populaire | Donner de la visibilité, renommer, mieux décrire, proposer en suggestion. |
| **Dog** | basse | basse | Poids mort | Candidat au retrait ou à la fusion, sauf rôle particulier (seule option sans viande, produit d’appel). |

### 1.2 Formules

Pour chaque ligne *i* d’une famille de *N* produits, sur une période donnée :

| Colonne | Formule |
|---|---|
| `prix_vente_ht` | `prix_vente_ttc / (1 + taux_tva_pct / 100)` |
| `marge_unitaire_ht` | `prix_vente_ht - cout_matiere_ht` |
| `cout_matiere_pct` | `cout_matiere_ht / prix_vente_ht x 100` |
| `marge_totale_ht` | `marge_unitaire_ht x quantite_vendue` |
| `part_mix_pct` | `quantite_vendue / somme des quantités de la famille x 100` |
| `seuil_popularite_pct` | `70 % x (100 / N)` : 70 % de la part équitable |
| `marge_moyenne_ponderee_ht` | `somme des marges totales de la famille / somme des quantités de la famille` |
| `popularite_H_B` | `H` si `part_mix_pct >= seuil_popularite_pct`, sinon `B` |
| `rentabilite_H_B` | `H` si `marge_unitaire_ht >= marge_moyenne_ponderee_ht`, sinon `B` |
| `classe` | `H/H` = star ; `H/B` = plowhorse ; `B/H` = puzzle ; `B/B` = dog |

Le taux de TVA est à faire renseigner par le comptable, ligne par ligne : il peut différer selon le produit et le mode de vente. Je n’en suppose aucun.

### 1.3 Seuils de popularité par famille

Le seuil dépend du nombre de produits de la famille. Calculé sur le catalogue :

<!-- gen:seuils -->
| Famille analysée | N Forbach | Seuil | N Betting | Seuil | N Saint-Avold | Seuil |
|---|---|---|---|---|---|---|
| Pizzas | 35 | 2,00 % | 35 | 2,00 % | 35 | 2,00 % |
| Flamms | 8 | 8,75 % | 9 | 7,78 % | 9 | 7,78 % |
| Pâtes : sauces | 11 | 6,36 % | 11 | 6,36 % | 10 | 7,00 % |
| Escalopes | 5 | 14,00 % | 5 | 14,00 % | 4 | 17,50 % |
| Salades | 9 | 7,78 % | 10 | 7,00 % | 10 | 7,00 % |
| Desserts | 4 | 17,50 % | 2 | 35,00 % | 3 | 23,33 % |
| Boissons | 12 | 5,83 % | 9 | 7,78 % | 9 | 7,78 % |
<!-- /gen:seuils -->

Lecture : avec 35 pizzas, une pizza est « populaire » dès qu’elle fait 2 % des pizzas vendues. Le seuil est bas parce que la carte est longue. La marge moyenne pondérée, elle, ne peut pas être calculée sans ventes ni coûts.

### 1.4 Règles d’application

- **Une analyse par famille et par secteur.** On ne compare pas une pizza à une boisson. Les trois dépliants ont des prix et quelques recettes différents : trois analyses, puis une lecture commune.
- **Popularité à la recette, marge à la taille.** Pour les pizzas et les flamms :
  - la popularité se calcule sur la recette, toutes tailles additionnées ;
  - la marge unitaire se calcule taille par taille, puis se pondère par les quantités vendues dans chaque taille.
  C’est le rôle de `menu-engineering-lignes.csv`.
- **Les produits composés.**
  - Pâtes fraîches : la famille analysée est celle des sauces (11 lignes, 10 à Saint-Avold), avec le prix de la base ajouté.
  - n° 29 Spéciale : une seule ligne, avec un coût matière moyen des quatre ingrédients réellement choisis.
- **Les options** (calzone, double pâte, suppléments) se suivent à part : taux de prise par commande et marge de l’option.
- **Durée** : 8 à 12 semaines d’activité normale au minimum, sans mélanger deux grilles de prix.
- **Petits nombres** : une famille de 2 à 5 produits (desserts, escalopes) donne des classes fragiles. S’y fier aux quantités brutes plutôt qu’aux classes.
- **Le modèle ne voit pas tout** : ni le temps de préparation, ni la fidélité, ni le rôle d’image d’une recette. Une classe est une question posée au propriétaire, pas une décision.

### 1.5 Données à collecter

**À la caisse, pour chaque ligne vendue**

- date et heure ;
- restaurant ;
- canal : sur place, à emporter, livraison ;
- produit (numéro et nom imprimés) ;
- taille ;
- options : calzone, double pâte, chaque supplément et sa catégorie ;
- pour la n° 29 : les quatre ingrédients choisis ;
- pour les pâtes : forme ou farce, sauce, fromage, deuxième fromage, gratiné ;
- quantité, prix encaissé, remise éventuelle ;
- identifiant de commande, pour relier les lignes d’un même panier.

Si la caisse ne sort pas ce détail, un relevé manuel des tickets sur deux semaines donne déjà un premier ordre de grandeur.

**Au coût de revient, pour chaque recette et chaque taille**

- fiche technique : grammage de chaque ingrédient, base et pâte comprises ;
- prix d’achat hors taxes de chaque ingrédient, rendement après parage ;
- coût de l’emballage par taille (la boîte d’une 40x60 n’est pas celle d’une 29 cm) ;
- condiments servis avec le produit ;
- pertes constatées par ingrédient (jeté, périmé).

**En cuisine, si possible**

- temps de préparation par recette, chronométré sur quelques services ;
- nombre de commandes modifiées par service.

### 1.6 Les fichiers

<!-- gen:csv-stats -->
`menu-engineering.csv` : 100 lignes, dont 79 produits du catalogue, 13 lignes de pâtes composées (2 bases, 11 sauces) et 8 options. `menu-engineering-lignes.csv` : 559 lignes produit x secteur x taille (Forbach 184, Betting 188, Saint-Avold 187).
<!-- /gen:csv-stats -->

Colonnes de `menu-engineering.csv` :

| Groupe | Colonnes | État |
|---|---|---|
| Identité | `type_ligne`, `id`, `numero`, `nom`, `categorie`, `collection`, `composition_imprimee`, `depliants` | remplies (catalogue) |
| Marques | `halal_etoile_verte` (secteurs où l’étoile est imprimée), `sans_viande_ni_poisson` | remplies telles qu’imprimées ou déduites de la composition |
| Prix imprimés | `prix_<secteur>_29`, `_40`, `_40x60`, `_unique` pour forbach, merlebach, saint-avold ; `autres_formats_imprimes` ; `source_prix` | remplies ; vide = absent du dépliant de ce secteur |
| Ventes | `periode_du`, `periode_au`, `secteur_analyse`, `taille_analysee`, `quantite_vendue`, `prix_vente_ttc`, `taux_tva_pct` | **vides** |
| Coûts | `prix_vente_ht`, `cout_matiere_ht`, `marge_unitaire_ht`, `cout_matiere_pct`, `marge_totale_ht` | **vides** |
| Classement | `part_mix_pct`, `seuil_popularite_pct`, `marge_moyenne_ponderee_ht`, `popularite_H_B`, `rentabilite_H_B`, `classe` | **vides** |
| Cuisine | `temps_preparation_s`, `part_commandes_personnalisees_pct` | **vides** |
| Suite | `decision` | **vide** |

Remarques :

- `collection` reprend les maisons de `STRATEGIES.md`, chapitre 7.
- La colonne `halal_etoile_verte` reprend l’impression, y compris pour la salade O’Cadre (B, SA), où l’étoile contredit le jambon de Parme de la composition. Ne pas s’en servir pour afficher quoi que ce soit sans réponse du propriétaire.
- Les lignes de type « composant » (sauces de pâtes) et « option » portent un supplément, pas un prix de vente complet.
- Les deux fichiers sont produits par `construire_strategie.py` à partir du catalogue. Les corriger à la main serait perdu à la prochaine génération : corriger le catalogue.

---

## 2. Ce qu’on peut dire sans données de vente

### 2.1 Mutualisation des ingrédients (vérifié, calculé)

- 44 garnitures distinctes pour les 34 pizzas à recette fixe, 4,18 par pizza en moyenne.
- Trois garnitures portent la carte : olives (25 pizzas), champignons (20), jambon (13).
- Poivrons et oignons : 8 pizzas chacun. Artichauts et tomates fraîches : 5 chacun.
- Plusieurs ingrédients traversent les catégories :
  - le saumon sert à la pizza n° 28, à la flamm Saumon, à la salade Saumon, aux raviolis au saumon ; une sauce de pâtes s’appelle « Saumon fumé » ;
  - le jambon de Parme, la roquette, la crème balsamique et le parmesan servent à la pizza n° 30 et à la salade O’Cadre ;
  - la viande de kebab sert à la pizza n° 25 et à la salade Kebab ;
  - le poulet sert aux pizzas n° 26 et 32, à la flamm Poulet, à une salade et à une sauce de pâtes ; le poulet pané aux cinq escalopes et à la salade César.

**Lecture** *(jugement)* : le socle est très mutualisé. La famille de la Reine ne coûte presque rien en stock : ses onze pizzas tirent sur les mêmes bacs.

### 2.2 Risque de stock et de perte : les ingrédients à usage unique

**Fait vérifié.** 23 garnitures de pizza sur 44 ne servent qu’à une pizza. Treize d’entre elles ne servent à aucune autre recette de toute la carte :

| Ingrédient | Seule recette | Maison |
|---|---|---|
| pepperoni | n° 1 Napolitaine | Classiques |
| huile piquante | n° 3 Sicilienne (F) | Mer & Jardin |
| mimolette | n° 4 Quatre fromages | Mer & Jardin |
| mozzarella fraîche | n° 13 Mozzarella | Classiques |
| miel | n° 15 Chèvre miel | Classiques |
| fruits de mer | n° 16 Fruits de mer | Mer & Jardin |
| câpres | n° 19 Capri | Classiques |
| sauce andalouse | n° 26 Poulet | Intenses |
| sauce barbecue | n° 31 Texane | Intenses |
| moutarde | n° 32 Dijonnaise | Intenses |
| beurre persillé | n° 33 Poivre | Signatures |
| bacon | n° 34 Bacon | Signatures |
| épices | n° 35 Kansas (F) | Signatures |

Sur l’ensemble des trois cartes, 31 ingrédients n’apparaissent que dans une recette. Hors pizzas : noix de Saint-Jacques, moules et persil (flamm Saint-Jacques), jambon fumé et pommes de terre (flamm Raclette), gorgonzola, aubergine et sauce curry (escalopes), riz et petits pois (arancina), entre autres.

**Hypothèses**

- Le risque de perte dépend de la conservation : il est vraisemblablement faible pour le miel, la moutarde, les câpres ou une sauce en bouteille, plus réel pour les fruits de mer, la mozzarella fraîche, les Saint-Jacques et les moules. **À faire confirmer par la cuisine**, avec les pertes constatées.
- Un ingrédient « à usage unique » peut servir ailleurs sans que le dépliant le dise : dans la n° 29, en supplément, ou dans une sauce sans composition imprimée.
- Les recettes à ingrédient unique sont souvent les plus singulières. Le menu engineering dira si elles sont des puzzles (à pousser) ou des dogs (à revoir). D’ici là, rien ne justifie de les retirer.

### 2.3 Vitesse de préparation (hypothèses raisonnées)

Je n’ai aucun temps mesuré. L’audit donne un score de complexité présumée fondé sur la composition imprimée.

- **Vraisemblablement rapides** : recettes courtes sur la base annoncée. n° 14 Bolognaise (une garniture), n° 2 Reine, n° 7 Salami, n° 10 Chorizo, n° 28 Saumon ; Flamm et Gratinée.
- **Vraisemblablement plus longues** :
  - n° 30 O’Cadre (score 9) : roquette, jambon de Parme, copeaux, crème balsamique, vraisemblablement posés après cuisson ; mention « pizza tiède » sur B et SA ;
  - n° 35 Kansas (score 9) et n° 34 Bacon : double pâte, deux bases sur une pizza ;
  - n° 31 Texane (score 8) : six garnitures dont une sauce ;
  - les calzones : pliage et cuisson différents.
- **Conséquence pour la carte** : la façade « Signatures » pousse justement les recettes présumées les plus longues. Avant de la déployer, demander à la cuisine si un afflux sur les n° 30, 34 et 35 un samedi soir est tenable.

### 2.4 Complexité des commandes personnalisées (hypothèses raisonnées)

Les personnalisations réelles sont : n° 29 (quatre ingrédients), suppléments par catégorie, calzone, double pâte, pâtes composées.

- Les pâtes fraîches donnent 297 combinaisons à Forbach avec un seul fromage (396 à Betting, 360 à Saint-Avold). Mais c’est un assemblage de bacs prêts : le nombre de combinaisons ne dit pas le temps.
- La n° 29 et les suppléments allongent la lecture du ticket plus que la préparation. Le risque est l’erreur, surtout au téléphone.
- Les règles diffèrent selon le secteur : calzone refusé sur douze pizzas à Forbach, sur sept à Betting et Saint-Avold ; double pâte à prix unique ou par taille. Un outil de commande doit porter ces règles, sinon il fabrique des commandes impossibles.
- **Levier sans coût** : un ticket qui écrit l’option en clair (« n° 7 Salami, 40 cm, calzone, + supplément légumes ») réduit vraisemblablement les erreurs. À mesurer par le nombre de commandes refaites.

### 2.5 Leviers de panier moyen, avec les seuls produits réels

Tous les montants viennent du dépliant Forbach, sauf mention. Ce sont des additions de prix imprimés, pas des prévisions de vente.

**Point de référence** : une pizza 29 cm du deuxième niveau de prix, 9,50 €.

| Ajout réel | Prix imprimé (F) | Panier | Hausse |
|---|---|---|---|
| Supplément légumes | + 1 € | 10,50 € | + 10,5 % |
| Calzone | + 1,50 € | 11 € | + 15,8 % |
| Soda 33 cl | + 2 € | 11,50 € | + 21,1 % |
| Double pâte fromage | + 2 € | 11,50 € | + 21,1 % |
| Supplément viande ou poisson | + 2 € | 11,50 € | + 21,1 % |
| Salade fraîcheur | + 3 € | 12,50 € | + 31,6 % |
| Mousse au chocolat (F seulement) | + 3 € | 12,50 € | + 31,6 % |
| Tiramisu | + 4,50 € | 14 € | + 47,4 % |
| Soda 33 cl et tiramisu | + 6,50 € | 16 € | + 68,4 % |

**Lecture** *(jugement)*

1. **La boisson et le dessert sont les deux leviers les plus forts et les plus simples.** Ils n’ajoutent aucun geste au four. Aujourd’hui, sur la maquette du dépliant, ils sont au verso.
2. **Le changement de taille n’est pas un levier d’économie pour le client.** La 40 cm vaut le double de la 29 cm sur 8 lignes de prix sur 12. On ne peut pas écrire « plus avantageux ». On peut écrire « une seule pièce à partager ».
3. **Le 40x60 cm est un levier de panier par nature** : de 23 € à 29 € la pièce à Forbach. Il appelle une boisson de grand format (Maxi soda 1,25 L à 3,90 €) et un dessert à partager (Pizza Nutella « Normale (4 personnes) » à 11 €).
4. **Le calzone et la double pâte** sont des options à faible effort de vente : une case à cocher sur la fiche, là où le dépliant les autorise.
5. **La Salade fraîcheur à 3 €** est le seul accompagnement de la carte. Elle n’est présentée nulle part comme tel.

**Le seuil de livraison** *(sous réserve)*. Le dépliant Forbach imprime : livraison offerte au-dessus de 25 € de commande, 2 € de 20 à 25 €, 3 € de 15 à 20 €, 4 € en dessous de 15 €. Le site garde ces barèmes non validés (`livraison_validee = false`). Si le propriétaire les confirme :

| Commande livrée | Produits | Frais | Total |
|---|---|---|---|
| Deux pizzas 29 cm à 9,50 € | 19 € | 3 € | 22 € |
| + deux sodas 33 cl | 23 € | 2 € | 25 € |
| + deux sodas 33 cl et un tiramisu | 25,50 € | 0 € | 25,50 € |

Pour 3,50 € de plus, le client reçoit 6,50 € de produits en plus. Un message « encore X € pour la livraison offerte » serait le levier le plus direct. Il ne peut être affiché qu’avec un barème confirmé. Betting imprime un autre modèle (par secteur, offerte à partir de 25 € ou 40 €).

### 2.6 Formules et ventes additionnelles

**Fait.** Aucune formule n’est imprimée sur les dépliants. Une formule est donc un **concept** : elle n’apparaît pas sur le site comme une offre.

**Ce qui peut se faire maintenant : des suggestions, sans prix nouveau.** Sur la fiche et dans le ticket, proposer un produit réel à son prix imprimé :

| Moment | Suggestion (produits réels) | Condition |
|---|---|---|
| Après l’ajout d’une pizza ou d’une flamm 29 cm | Soda 33 cl ; tiramisu | toujours |
| Après l’ajout d’une 40 cm | Deux sodas 33 cl ou un Maxi soda 1,25 L | toujours |
| Après l’ajout d’une 40x60 cm | Maxi soda 1,25 L ; Pizza Nutella | toujours |
| Sur la fiche d’une pizza | Calzone ; double pâte fromage | seulement si le dépliant du secteur l’autorise pour cette pizza |
| Sur la fiche d’une pizza | Suppléments par catégorie | au prix imprimé pour la taille et le secteur |
| Avec un plat de pâtes | Salade fraîcheur | toujours |
| Ticket sans dessert | Tiramisu ; mousse au chocolat | mousse à Forbach seulement |

Règles : une seule suggestion à la fois, refusable d’un tap, jamais pré-cochée. Les boissons alcoolisées ne sont pas suggérées automatiquement.

**Ce qui relève d’une décision du propriétaire : des formules à prix remisé.** Trois structures possibles, toutes faites de produits réels. Les sommes sont au prix imprimé à Forbach, sans remise :

| Structure (concept) | Contenu réel | Somme des prix imprimés (F) |
|---|---|---|
| Solo | Pizza 29 cm à 9,50 € + soda 33 cl | 11,50 € |
| Solo complet | Pizza 29 cm à 9,50 € + soda 33 cl + tiramisu | 16 € |
| À partager | Pizza 40x60 cm à 26 € + Maxi soda 1,25 L + Pizza Nutella Normale | 40,90 € |

**Pertinence** *(jugement)*

- Une remise sans connaître la marge est un pari. Les boissons et les desserts sont probablement les produits que le client ajouterait de lui-même si on les lui proposait : commencer par la suggestion, mesurer le taux de prise, et ne remiser qu’ensuite.
- La formule « À partager » est la plus cohérente avec la marque : elle part du format 40x60, qui est réel et propre à la maison.
- Une formule du midi supposerait des horaires de midi fiables : les trois dépliants se contredisent pour Betting.
- Toute formule devra dire ce qu’elle exclut (niveaux de prix, n° 34 et 35, suppléments).

---

## 3. Feuille de route

1. **Semaine 0** : le propriétaire confirme la grille en vigueur par secteur et dit ce que la caisse sait exporter.
2. **Semaines 1 à 2** : fiches techniques des pizzas par taille (grammages, prix d’achat), en commençant par les cinq Signatures et la famille de la Reine.
3. **Semaines 1 à 12** : relevé des ventes par produit, taille, options et canal.
4. **Semaine 12** : remplissage de `menu-engineering-lignes.csv`, classement par famille et par secteur.
5. **Ensuite** : décisions de la stratégie B (`STRATEGIES.md`, chapitre 3), produit par produit, avec le propriétaire.
