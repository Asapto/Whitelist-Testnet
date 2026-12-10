# O’Cadre : faisabilité des idées, avant toute recommandation

Document de travail du 3 décembre 2026. Source des faits : `../donnees/catalogue.json` (trois dépliants non datés). F = Forbach, B = Betting, SA = Saint-Avold.

> **Mise à jour du 4 décembre 2026, après la construction du site.** Aucun des concepts de ce document n’est affiché comme disponible : dans `assets/data/menu.json`, `concepts.actif` vaut `false`, et le test `../tests/fumee-carte.js` échoue si les mots « deux-saveurs », « Carré⁴ », « Carré du Mois » ou « formule » apparaissent dans la page. Sont construits, parce qu’ils présentent des produits imprimés : les collections, les Signatures existantes, le 40x60 cm, la recherche par ingrédient, la n° 29 guidée, les options de pâte et les suppléments imprimés, les pâtes composées, une suggestion « Avec ça » au prix imprimé (jamais d’alcool, une seule fois par session). L’emplacement « à l’affiche » existe dans les données et reste éteint (`editorial.a_l_affiche.actif = false`) : seul le propriétaire peut y nommer une recette.

> **Mise à jour du 10 décembre 2026.** Le propriétaire a décidé que Forbach applique les options de Freyming, aux mêmes montants par taille (29 cm / 40 cm / 40x60 cm) : calzone et pâte épaisse + 1 € / + 2 € / + 2 €, double pâte fromage + 2 € / + 4 € / + 6 €, fromages en supplément à 1 / 2 / 3 €, Saint-Jacques et escargots à 3 / 6 / 9 €. Le « Calzone + 1,50 € » et le « double pâte fromage + 2 € » sans taille cités ci-dessous restent ce qu’imprime le dépliant Forbach, plus ancien, mais ne sont plus ce que le site applique. La règle du § 8 « si le prix n’est pas imprimé pour ce secteur, l’option n’est pas proposée » connaît donc cette exception : une option peut aussi être proposée au montant répondu par le propriétaire. Source : `reponses-proprietaire.json` ; détail dans `CARTE-FORBACH.md`, à la racine du dépôt. L’analyse ci-dessous n’a pas été réécrite.

**Trois verdicts possibles**

- **Déployer maintenant** : c’est une présentation de produits réels. Rien de nouveau n’est vendu, la cuisine ne change pas.
- **Piloter** : produit ou règle nouvelle, à essayer dans un seul restaurant, sur une durée fixée, avant toute apparition sur le site.
- **Garder en concept** : idée documentée, non vendable, absente du site (`concepts.actifs = false`).

**Une contrainte vaut pour toutes les idées.** Le site n’envoie rien : le client lit son ticket au téléphone. Toute idée doit donc se dire en une phrase que le restaurant comprend sans explication. Les impacts en cuisine ci-dessous sont des **hypothèses raisonnées** : je ne connais ni le poste de travail, ni le four, ni les effectifs.

## Vue d’ensemble

| Idée | Existe déjà sur le dépliant ? | Verdict |
|---|---|---|
| 1. Compositions carrées en collections | Oui : toutes les recettes | Déployer maintenant |
| 2. Signatures exclusives | Oui pour cinq pizzas ; non pour des créations | Déployer maintenant (existantes) ; concept (créations) |
| 3. Pizza deux saveurs | Non | Piloter |
| 4. Carré⁴, quatre quarts | Non | Garder en concept |
| 5. Carré du Mois | Non ; un badge « Nouveau » existe | Déployer une mise en avant ; piloter une création |
| 6. Pizzas à partager | Oui : le format 40x60 cm | Déployer maintenant |
| 7. Parcours découverte par ingrédient | Oui : les compositions imprimées | Déployer maintenant |
| 8. Configurateur de carré | Oui : n° 29 et suppléments | Déployer une version bornée ; piloter la version libre |

---

## 1. Compositions carrées en collections

**Ce qui existe.** Les 35 pizzas, les 8 ou 9 flamms et le reste de la carte. Les collections ne sont qu’un rangement : Les Signatures, Les Classiques, Les Gourmandes, Les Intenses, Mer & Jardin (`STRATEGIES.md`, chapitre 7).

**Impact en cuisine.** Aucun. Le ticket garde le numéro et le nom imprimés.

**Question de prix.** Aucune. Une collection traverse plusieurs niveaux de prix ; chaque produit garde le sien.

**Risques.**
- Un nom de collection qui promet plus que la composition (« végétale », « piquante », « incontournable »).
- Un habitué qui ne retrouve plus son numéro si « Toute la carte » n’est pas visible.

**Verdict : déployer maintenant.**

**Au propriétaire de décider.** Les noms des collections. La pizza qu’il veut voir en tête de chacune.

---

## 2. Signatures exclusives

**Ce qui existe.** Cinq pizzas à base ou pâte propre, ou au nom de la maison :

- n° 30 O’Cadre (roquette, jambon de Parme, copeaux de parmesan, crème balsamique, tomates cerises ; « pizza tiède » sur B et SA) ;
- n° 33 Poivre (base poivrée, beurre persillé) ;
- n° 27 Carbo (base carbonara ; F seulement, flamm sur B et SA) ;
- n° 34 Bacon et n° 35 Kansas (double pâte, moitié crème moitié sauce tomate, 29 cm uniquement).

**Ce qui n’existe pas.** Une création nouvelle. Le mot « exclusif » lui-même n’est établi par rien : je ne sais pas si d’autres pizzerias proposent ces recettes.

**Impact en cuisine.**
- Présenter les cinq existantes : aucun.
- Créer une recette : un approvisionnement, un geste à apprendre, une fiche de coût, et une décision halal si elle porte de la viande.

**Question de prix.** Les cinq existantes sont déjà en haut de grille (10,50 € et 11 € en 29 cm). Une création demanderait un sixième niveau ou un rangement dans un niveau existant.

**Risques.**
- Écrire « exclusive », « unique » ou « création historique » sans preuve.
- Une mise en avant qui augmente les commandes de la n° 30, dont la complexité présumée est parmi les plus élevées de la carte (score 9 dans l’audit, comme la n° 35 ; garnitures vraisemblablement posées après cuisson). **Hypothèse** à faire confirmer par la cuisine.

**Verdict : déployer maintenant la collection des cinq existantes, sous le nom « Les Signatures », sans le mot « exclusif ». Garder toute création en concept.**

**Au propriétaire de décider.** Si « Signatures » lui convient pour ces cinq. S’il veut une création, laquelle, et dans quel restaurant l’essayer.

---

## 3. Pizza deux saveurs (moitié-moitié)

**Ce qui existe.** Rien de tel n’est imprimé. Le plus proche : les n° 34 et 35 sont « moitié crème, moitié sauce tomate », mais c’est une base, pas deux recettes. Sur 8 lignes de prix sur 12, la 40 cm coûte le double de la 29 cm : deux 29 cm donnent déjà deux recettes pour le prix d’une 40 cm.

**Impact en cuisine (hypothèses).**
- La forme à angles droits facilite la coupe en deux moitiés égales.
- Deux recettes sur une pâte : deux mises en place sur un seul passage, donc un ticket plus long à lire et plus d’erreurs possibles.
- Cuissons différentes : la n° 30 reçoit des garnitures après cuisson ; les n° 27 et 33 changent la base ; les n° 34 et 35 changent la pâte. Ces recettes devraient être exclues.
- **Halal** : une moitié marquée de l’étoile verte à côté d’une moitié au jambon sur la même pâte. C’est une décision du propriétaire, pas une question technique.

**Question de prix.** Trois règles possibles : le prix de la moitié la plus chère ; la moyenne des deux ; un supplément fixe. L’écart maximal entre deux pizzas en 40 cm est de 3,50 € à Forbach (16 € à 19,50 €) et de 5 € à Betting et Saint-Avold (16 € à 21 €). La règle « prix de la plus chère » est la seule qui se dise au téléphone sans calcul.

**Risques.**
- Ralentissement aux heures de pointe.
- Cannibalisation de deux 29 cm par une 40 cm deux saveurs, à chiffre d’affaires égal ou inférieur.
- Confusion avec la n° 29 (quatre ingrédients au choix).

**Verdict : piloter.** Un seul restaurant, 40 cm et 40x60 cm seulement, une liste fermée de recettes à base tomate, quatre à six semaines, en notant les ventes, le temps de préparation et les erreurs.

**Au propriétaire de décider.** S’il en veut. Le restaurant pilote. La règle de prix. La liste des recettes admises. La règle halal.

---

## 4. Carré⁴, quatre quarts

**Ce qui existe.** Rien. Le seul appui réel est le format 40x60 cm.

**Impact en cuisine (hypothèses).**
- Quatre recettes sur une pâte : tout ce qui est dit de la pizza deux saveurs, en double.
- Sur une 29 cm, chaque quart ferait environ 14 cm de côté si la pizza est bien carrée : peu de place pour une recette à cinq ou six garnitures. Le concept n’a de sens qu’en 40 cm ou 40x60 cm.

**Question de prix.** Quatre recettes, donc jusqu’à quatre niveaux de prix. Il faudrait un prix unique par taille, à créer.

**Risques.**
- Le produit le plus lent de la carte un soir de forte activité.
- Un ticket de quatre recettes dicté au téléphone : erreurs.
- Lancé avant la pizza deux saveurs, il n’apprend rien de plus et coûte davantage.

**Verdict : garder en concept.** À réexaminer seulement si le pilote deux saveurs est concluant.

**Au propriétaire de décider.** Rien pour l’instant. Le nom « Carré⁴ » peut être réservé.

---

## 5. Carré du Mois

**Ce qui existe.** Aucune recette du mois n’est imprimée. Un badge « Nouveau » est imprimé sur la sauce Scampi (B) et sur la sauce Rustico (SA) : la maison signale déjà ses nouveautés.

**Deux lectures de l’idée.**

- **Mise en avant d’une recette existante** (« À l’affiche ce mois-ci : n° 33 Poivre »). C’est une présentation. Elle ne doit pas dire « nouveau » ni « édition limitée ».
- **Création mensuelle.** C’est un produit nouveau.

**Impact en cuisine (hypothèses).**
- Mise en avant : aucun, sinon un afflux possible sur une recette.
- Création : une recette à concevoir, chiffrer et apprendre chaque mois. La carte utilise déjà 44 garnitures de pizza, dont 23 pour une seule recette. Une création faite uniquement d’ingrédients déjà en stock n’ajoute aucun approvisionnement.

**Question de prix.** Mise en avant : aucune. Création : la ranger dans un des cinq niveaux existants évite d’inventer un prix.

**Risques.**
- Une promesse mensuelle non tenue se voit : un « Carré du Mois » de septembre encore affiché en décembre.
- Trois restaurants, trois cartes : la création doit-elle exister partout ?
- Le site est statique : quelqu’un doit changer le fichier de données chaque mois.

**Verdict : déployer maintenant un emplacement « À l’affiche », éteint par défaut, qui met en avant une recette existante choisie par le propriétaire. Piloter une création mensuelle plus tard.**

**Au propriétaire de décider.** S’il veut choisir une recette à l’affiche, laquelle, et qui la changera. Sans choix de sa part, l’emplacement reste éteint.

---

## 6. Pizzas à partager

**Ce qui existe.**
- Le format 40x60 cm, imprimé sur les trois dépliants pour 33 pizzas sur 35 et pour toutes les flamms.
- Sur B et SA : le titre « Les Familiales » et la phrase « Toutes nos pizzas et flamms sont disponibles en format familial ».
- La pizza dessert en formats pour 4 et 8 personnes (F) ou 2-4, 4-8 et 8-12 personnes (B, SA).

**Ce qui n’est pas imprimé.**
- Un nombre de parts ou de personnes pour les pizzas salées.
- Une économie : au centimètre carré, la 40x60 est au prix de la 29 cm à quelques pour cent près (indices de 95,8 à 103,3), sous l’hypothèse de pizzas carrées.

**Impact en cuisine.** Aucun : le format existe. **Hypothèse** : davantage de 40x60 occupe plus de surface de four par commande.

**Question de prix.** Aucune. Les prix sont imprimés par taille et par secteur.

**Risques.**
- Écrire « pour 4 à 6 personnes » ou « plus avantageux » : ni l’un ni l’autre n’est établi.
- Oublier les exceptions : n° 34 et 35 en 29 cm seulement ; calzone sans prix imprimé en 40x60 sur B et SA.

**Verdict : déployer maintenant.** Une entrée « À partager : le 40x60 cm » qui liste les recettes réelles dans ce format, avec leur prix. Le mot « Familiales » n’est imprimé que sur B et SA.

**Au propriétaire de décider.** Le nombre de personnes par taille, s’il veut l’afficher. Le nom du format à Forbach.

---

## 7. Parcours découverte par ingrédient

**Ce qui existe.** Les compositions imprimées de tous les produits, sauf les lasagnes, le tiramisu, la mousse et neuf sauces de pâtes sur onze, qui n’en ont pas.

**Forme proposée.** Le client choisit un ingrédient (« saumon », « chèvre », « poivrons ») et voit toutes les recettes qui le contiennent, toutes maisons confondues. Exemple vérifié : le saumon mène à la pizza n° 28, à la flamm Saumon, à la salade Saumon, aux raviolis au saumon et à la sauce Saumon fumé.

**Impact en cuisine.** Aucun.

**Question de prix.** Aucune.

**Risques.**
- **Ce n’est pas un outil pour les allergies.** Un filtre « sans… » serait lu comme une garantie. Le parcours ne propose que « avec tel ingrédient », jamais « sans », à une exception près : « sans viande ni poisson (d’après la composition) » pour les trois produits où c’est certain (n° 4, n° 9, salade fraîcheur).
- Les regroupements sont des hypothèses : « blanc de poulet mariné » et « poulet » comptés ensemble, « cœurs d’artichauts » et « artichauts » aussi.
- « Pepperoni » (n° 1) n’est pas défini par le dépliant.
- La base « sauce tomate et fromage » n’est pas répétée dans chaque composition.
- Olives (25 pizzas) et champignons (20) ne trient rien : à ne pas proposer en premier.

**Verdict : déployer maintenant**, à partir des ingrédients qui distinguent. Mention fixe : « d’après la composition imprimée ; pour une allergie, demandez au restaurant ».

**Au propriétaire de décider.** Le sens de « pepperoni ». La validation de la table de regroupement des ingrédients.

---

## 8. Configurateur de carré interactif

**Ce qui existe.**
- **n° 29 « Spéciale : 4 ingrédients au choix »**, au quatrième niveau de prix : 10,50 € en 29 cm sur les trois dépliants ; 19,50 € et 29 € (F), 21 € et 30 € (B), 21 € et 29,50 € (SA) en 40 cm et 40x60 cm. Exclue du calzone sur les trois dépliants.
- **Suppléments d’ingrédients**, pour pizzas et flamms, en 29 / 40 / 40x60 cm :
  - légumes (F) ou légumes, fromage, sauce (B, SA) : 1 / 2 / 3 € ;
  - viande, poisson : 2 / 4 / 6 € ;
  - saumon (F) ou saumon, Saint-Jacques, escargots (B, SA) : 3 / 6 / 9 €.
- **Double pâte fromage** : + 2 € sans taille (F) ; + 2 / + 4 / + 6 € (B, SA).
- **Calzone** : + 1,50 € sans taille (F) ; « pâte épaisse / calzone » + 1 / + 2 € (B) ou + 1,50 / + 3 € (SA) en 29 / 40 cm.
- **Pâtes fraîches** : pâtes ou raviolis + 1 sauce + 1 fromage, l’autre produit composé de la carte.

**Ce qui manque.**
- La liste des ingrédients admis pour la n° 29. Aucune n’est imprimée. Le saumon et les Saint-Jacques en font-ils partie ?
- Le prix d’un supplément de fromage ou de sauce à Forbach.
- Le prix du calzone en 40x60 sur B et SA, et par taille à Forbach.
- La base de la n° 29 : sauce tomate et fromage, comme l’annonce générale ? **Hypothèse.**

**Deux versions.**

- **Version bornée.** Le client choisit la n° 29, sa taille, puis exactement quatre ingrédients dans la liste des garnitures imprimées sur les pizzas, hors ceux de la tranche à 3 € (saumon, Saint-Jacques). Le prix affiché est celui du dépliant. Le ticket dit : « n° 29 Spéciale, 40 cm : chorizo, poivrons, oignons, chèvre ». Sur toute autre pizza, le client ajoute des suppléments par catégorie imprimée, au prix imprimé pour sa taille et son secteur.
- **Version libre.** Choix de la base, quantités, plus de quatre ingrédients, aperçu dessiné du carré. Elle crée des combinaisons que le dépliant ne tarife pas.

**Impact en cuisine (hypothèses).**
- Version bornée : aucun produit nouveau. Un ticket rédigé clairement peut même réduire les allers-retours au téléphone.
- Version libre : des commandes sur mesure plus nombreuses et plus longues à préparer.

**Question de prix.** Version bornée : aucune, tant que seuls les prix imprimés sont utilisés et que le site rappelle « prix confirmés à la commande ». Version libre : une grille à créer.

**Risques.**
- Proposer un ingrédient que le restaurant refuse dans la n° 29.
- Calculer un total faux à Forbach pour un supplément dont le prix n’est pas imprimé. Règle : si le prix n’est pas imprimé pour ce secteur, l’option n’est pas proposée.
- Un aperçu dessiné pris pour une photo du plat. Il reste un schéma, sans image de synthèse présentée comme le plat.

**Verdict : déployer maintenant la version bornée, piloter la version libre après les réponses du propriétaire.**

**Au propriétaire de décider.** La liste des ingrédients admis pour la n° 29 et leurs éventuels suppléments. Le prix des suppléments fromage et sauce à Forbach. La règle calzone par secteur et par taille.

---

## Ordre proposé

1. **Maintenant, sur le site** : collections (1), Les Signatures existantes (2), le 40x60 à partager (6), le parcours par ingrédient (7), la n° 29 guidée et les suppléments imprimés (8, version bornée), l’emplacement « À l’affiche » éteint (5).
2. **Après les réponses du propriétaire** : un pilote, et un seul, de la pizza deux saveurs (3).
3. **Plus tard, sur preuves** : création mensuelle (5), configurateur libre (8), Carré⁴ (4).

Dans le fichier de données, tout ce qui relève des points 2 et 3 reste derrière le drapeau `concepts.actifs = false`.
