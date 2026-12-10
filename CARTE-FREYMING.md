# Carte de Freyming

La carte du restaurant **O’Cadre Freyming, 34 rue Nationale à Betting** (identifiant technique stable `merlebach`) remplace, dans `web/assets/data/menu-autres.json`, les 44 produits provisoires qui n’étaient pas la carte du restaurant. Elle vient du **dépliant Freyming** dont les scans (`ocadre-betting-1.jpg`, extérieur, et `ocadre-betting-2.jpg`, intérieur) sont publiés sur ocadre.com, lus le 3 décembre 2026 et relevés dans `docs/carte-2026-12/catalogue.json` (clé `merlebach`).

Le fichier n’est pas écrit à la main : il est produit par `node tools/build-freyming-catalogue.cjs`, qui lit le relevé (seule source des faits imprimés), les réponses datées du propriétaire (`docs/carte-2026-12/reponses-proprietaire.json`, pour ce que le dépliant n’imprime pas) et `menu.json` (gabarit de structure). `node tools/build-freyming-catalogue.cjs --check` signale tout écart. `tests/restaurant-lifecycle.test.cjs` compare chaque produit, prix et montant d’option au relevé et aux réponses, et échoue si le fichier publié n’est plus la sortie du générateur.

Les options des pizzas et flamms (préparation, double pâte fromage, suppléments d’ingrédients) sont écrites par `tools/options-communes.cjs`, qui sert aussi à la carte de Forbach : depuis le 10 décembre 2026, ces groupes sont identiques dans les deux cartes (voir « Réponses du propriétaire » ci-dessous et [CARTE-FORBACH.md](CARTE-FORBACH.md)).

**Le dépliant n’est pas daté.** Aucun de ces prix n’est « en vigueur » tant que le restaurant ne l’a pas confirmé : `tarifs_valides` reste `false`, le site affiche « Prix du dépliant de Freyming (non daté), à confirmer auprès du restaurant avant commande », et rien n’ouvre les commandes ni les paiements.

## Ce qui a été transcrit

| Famille | Articles | Remarques |
| --- | ---: | --- |
| Pizzas | 35 | n° 1 à 35 ; le n° 27 est « Sucuk » à Freyming ; n° 34 et 35 uniquement en 29 cm |
| Flamms | 9 | dont « Carbo », absente de Forbach |
| Pâtes fraîches à composer | 1 | 5 formes, 11 sauces, 1 fromage inclus |
| Raviolis à composer | 1 | 4 farces, mêmes sauces et fromages |
| Spécialités italiennes | 2 | arancini à la viande, lasagnes bolognaise |
| Viandes | 5 | escalopes, avec pâtes fraîches et salade |
| Salades | 10 | dont « Parisienne », absente de Forbach |
| Desserts | 2 | pizza dessert (3 tailles), tiramisu au choix |
| Boissons | 9 | dont « Lambrusco », absent de Forbach |
| **Total** | **74** | 72 lignes du dépliant + les deux articles « à composer » |

Les identifiants sont de la forme `freyming--<slug>`, distincts de tous les `forbach--…`. Les familles reprennent les identifiants de Forbach. Les produits imprimés seulement sur le dépliant Forbach (pizza Carbo n° 27, tiramisu Nutella en ligne séparée, mousse au chocolat, sodas 50 cl, San Pellegrino, Bitburger, Licorne Black) ne sont pas proposés à Freyming.

## Faits imprimés repris

- Numéro, composition et prix de chaque produit, relus sur le scan ; les noms sont ceux du dépliant, mis en forme pour le site (voir hypothèse 12) ; les trois formats 29 cm, 40 cm et 40x60 cm des pizzas et flamms ; « Uniquement en 29 cm » pour les n° 34 et 35 ; « (pizza tiède) » pour la n° 30.
- Étoile verte et triangle bleu, produit par produit. La légende imprimée est « Nos plats disponibles avec ✱ Viande Halal △ Calzone » : l’étoile signale une disponibilité, aucun organisme de certification n’est imprimé. Le site n’écrit donc pas « Halal » à Freyming mais « Étoile verte du dépliant : viande halal » (voir hypothèse 13). Aucun pictogramme piment n’est imprimé sur les pizzas de Freyming (la Sicilienne n’y mentionne pas l’huile piquante) ; le piment de la sauce Arrabbiata et l’étoile des sauces Bolognaise et Poulet mariné crème champignons figurent dans le détail de ces sauces.
- Suppléments pizzas et flamms, par format (29 / 40 / 40x60 cm) : légumes / fromage / sauce 1 / 2 / 3 € ; viande / poisson 2 / 4 / 6 € ; saumon / Saint-Jacques / escargots 3 / 6 / 9 € ; double pâte fromage 2 / 4 / 6 €.
- « Supplément pâte épaisse / calzone » : + 1 € en 29 cm, + 2 € en 40 cm. Aucun prix n’est imprimé en 40x60 cm ; le relevé (`catalogue.json`) continue de le dire. Le montant appliqué dans ce format vient du propriétaire, pas du dépliant : voir la section suivante.
- Pâtes fraîches, « Fabriquées sur place. » : « PÂTES 9,80 € » ou « RAVIOLIS 10,80 € », « + 1 SAUCE » (lignes à + 1 €, + 2 €, + 4 €, + 5 €), « + 1 FROMAGE > le 2e + 0,50 € », « Gratiné (au four) + 1 € », farce saumon + 1,70 €, « Penne Rigate ». La façon dont ces montants se combinent est une lecture : voir hypothèse 8.
- Pizza dessert : 11 € (2-4 personnes), 20 € (4-8), 30 € (8-12). Tiramisu 4 € « au choix : nature / nutella / speculos ». Parfums imprimés des sodas 33 cl (8) et des maxi sodas 1,25 L (6).

## Réponses du propriétaire (10 décembre 2026)

Consignées, citées et datées dans `docs/carte-2026-12/reponses-proprietaire.json`, que lit le générateur. Ce ne sont pas des faits imprimés. Les citations ci-dessous ont l’orthographe rectifiée ; le texte d’origine est dans ce fichier.

- « Le calzone existe en 40x60 cm qui est la dimension de la pâte avant d’être pliée pour former la calzone. » À la question du montant dans ce format, pour le calzone et pour la pâte épaisse, il a choisi « +2 € ». Le supplément est donc **+ 1 € en 29 cm, + 2 € en 40 cm (imprimés), + 2 € en 40x60 cm (réponse du propriétaire)**. Jusqu’au 10 décembre, ces deux préparations n’étaient pas proposées en 40x60 cm, faute de prix imprimé.
- « Montant identique pour les 2 restos, par taille (double pâte : 2 / 4 / 6 €). » Ce sont les montants déjà imprimés à Freyming ; ils valent désormais aussi à Forbach.
- « Ce que Betting propose, Forbach le propose aussi, le flyer de Forbach est plus ancien. » La carte de Forbach reprend les options de Freyming (et seulement les options) : voir [CARTE-FORBACH.md](CARTE-FORBACH.md).

Ces réponses ne datent pas le dépliant et ne valident pas sa grille de prix : `tarifs_valides` reste `false`.

Le mécanisme `unavailableFormats` (un choix déclaré « non proposé » dans un format : grisé sur le site, refusé par le serveur, « indisponible » dans l’application) reste dans le code et dans les tests, sur des données d’essai. Plus aucune des deux cartes ne s’en sert. Un format oublié sans cette déclaration, ou une clé inconnue, fait toujours échouer l’import serveur.

## Hypothèses (à confirmer par le restaurant)

1. **Lecture de mise en page** (voir « incertitudes » du relevé) : affectation des pizzas aux paliers de prix, colonnes 29 / 40 / 40x60 des flamms, « + 5 € » unique pour les sauces Rustico et Scampi.
2. **Calzone** : proposé seulement sur les produits portant le triangle (exclusions déduites de son absence : pizzas n° 16, 26, 29, 30, 32, 34, 35 ; flamms Carbo, Poulet, Saint-Jacques). Le propriétaire a confirmé le 10 décembre 2026 que le calzone existe en 40x60 cm ; il n’a pas été interrogé sur la liste des produits, qui reste cette lecture du dépliant.
3. **Pâte épaisse** : proposée sur toutes les pizzas sans pâte imposée (donc pas sur les n° 34 et 35, déjà en double pâte fromage), et non sur les flamms. Le dépliant ne dit pas à quels produits elle s’applique, et le propriétaire ne l’a pas précisé le 10 décembre 2026 : l’hypothèse reste entière, et vaut maintenant aussi pour Forbach. Pâte épaisse et calzone forment un seul groupe « Préparation » (un choix au plus).
4. **Double pâte fromage** : proposée sur pizzas et flamms, sauf n° 34 et 35 (comme dans le fichier Forbach). Les montants 2 / 4 / 6 € sont imprimés et confirmés par le propriétaire le 10 décembre 2026 ; la liste des produits reste une hypothèse.
5. **Liste des ingrédients proposés en supplément** : le dépliant n’imprime que des catégories. La liste est celle que portait le fichier Forbach avant le 10 décembre 2026 (elle-même une hypothèse), conservée depuis dans `docs/carte-2026-12/supplements-ingredients.json` et rangée selon les catégories de Freyming : les fromages (mozzarella, chèvre, raclette, mimolette, parmesan, emmental) avec les légumes ; les noix de Saint-Jacques et les escargots avec le saumon. Les moules et fruits de mer restent en « viande / poisson ».
6. **Supplément « sauce » à 1 / 2 / 3 €** : imprimé, mais aucune liste de sauces ne l’est. Il n’est pas proposé en ligne.
7. **N° 29 Spéciale** : la liste des « 4 ingrédients au choix » et les quatre cochés par défaut sont ceux du fichier Forbach.
8. **Pâtes et raviolis, lecture du prix** : le site lit « 9,80 € + 1 sauce + 1 fromage » comme une base à laquelle s’ajoute obligatoirement une sauce, facturée au montant imprimé sur sa ligne, puis un premier fromage obligatoire et sans supplément (sauf « Gratiné » à + 1 €). Le premier prix payable devient donc 10,80 € (pâtes) et 11,80 € (raviolis), et la fiche affiche « dès 10,80 € » alors que le dépliant imprime 9,80 € et 10,80 € ; la base imprimée reste écrite dans la description. Même lecture que dans le fichier Forbach ; à confirmer par le restaurant. Le 2e fromage se choisit parmi emmental, mozzarella et parmesan ; « Gratiné (au four) » n’est proposé qu’en premier choix. Les choix pré-cochés (penne rigate, tomates-basilic, mozzarella, speck) sont de simples valeurs de départ.
9. **Pizza dessert** : un seul fruit au choix parmi ceux imprimés ; la disponibilité « selon saison » n’est pas gérée en ligne.
10. **Étoile halal de la salade O’Cadre** : imprimée à Freyming alors que la composition contient du jambon de Parme. Elle n’est **pas** affichée, dans l’attente d’une confirmation (question déjà posée dans `docs/carte-2026-12/QUESTIONS_PROPRIETAIRE.md`).
11. **Bases des pizzas** : « Base sauce tomate et fromage. » est imprimé une seule fois, en tête de section. Le site l’écrit devant la composition de chaque pizza n° 1 à 32, y compris la n° 12 Dame blanche et la n° 25 Kebab, dont la composition contient de la crème fraîche sans que le dépliant dise si elle remplace la sauce tomate. À l’inverse, il ne l’écrit pas devant les n° 33 (« base poivrée ») et n° 34, 35 (« mi-crème, mi-tomate »), lues comme remplaçant la base générale : le dépliant ne le dit pas non plus. La flamm Carbo imprime « Base sauce carbonara » sous le titre « Base crème fraîche. » : même lecture. Les mots « Pepperoni » et « viande hachée » sont repris sans préciser leur sens.
12. **Noms et intitulés adaptés pour la lisibilité** : les noms imprimés en capitales sont écrits en minuscules avec une majuscule initiale ; les flamms s’appellent « Flamm <nom> » ; la contenance est ajoutée au nom des boissons ; les deux fiches « Pâtes fraîches à composer » et « Raviolis à composer » sont des intitulés du site. Les noms de familles sont ceux du fichier Forbach (familles partagées par les deux restaurants) et ne sont pas tous imprimés à Freyming : le dépliant titre « Nos spécialités » (le site : « Spécialités italiennes ») et range les raviolis sous « Pâtes fraîches » (le site : « Raviolis maison » ; le mot « maison » n’y est imprimé que pour les sauces et les desserts).
13. **Sens de l’étoile verte** : « disponibles avec viande halal » peut vouloir dire « toujours préparé ainsi » ou « sur demande ». Le site ne tranche pas et cite le dépliant ; formule à valider par le restaurant (`docs/carte-2026-12/QUESTIONS_PROPRIETAIRE.md`, A7 et B8).

## Visuels

Soixante-dix plats existent aussi à Forbach : leur illustration Forbach est copiée à l’identique dans `web/assets/img/plats/freyming/<slug>.jpg` (le générateur supprime de ce dossier tout fichier qui n’est le visuel d’aucun produit, et `--check` le signale). Ce sont des visuels d’illustration générés. Ce sont les visuels du plat de même nom à Forbach, pas des photos des plats de Freyming : pour huit d’entre eux la composition imprimée diffère un peu de celle de Forbach (Sicilienne, Bacon, Kansas, escalopes parmigiana et curry, salades César et Saumon, pizza dessert dont le visuel montre une pizza Nutella à la banane) : le texte fait foi.

**Photo à fournir** — quatre plats propres à Freyming n’ont aucun visuel et n’empruntent celui d’aucun autre plat (fiche sans image sur le site, `imageUrl` nul côté serveur, cadre neutre dans l’application) :

- n° 27 Sucuk (`freyming--sucuk`)
- Flamm Carbo (`freyming--flamm-carbo`)
- Salade Parisienne (`freyming--salade-parisienne`)
- Lambrusco 75 cl (`freyming--lambrusco`)

Les 44 visuels du catalogue provisoire (`web/assets/img/plats/*.jpg` et leurs `Dish_*.imageset`) ont été retirés.

## Ce qui reste à confirmer ou à faire

- La date et la validité du dépliant, donc tous les prix.
- **Livraison** : le bloc `secteurs` (frais 2,50 €, minimum 15 €, gratuité dès 30 €, communes, codes postaux) est repris tel quel de `menu.json`. Ce sont des valeurs de travail, **pas** le barème imprimé à Freyming (« livraison sur secteur + 2 €, offerte pour 25 € de commande » ; « hors secteur + 4 €, offerte pour 40 € », avec deux listes de communes). Sans serveur, le site affiche « À confirmer » pour la livraison ; avec le serveur, ce sont ces valeurs de travail que le seed enregistre (`deliveryFeeCents`, `deliveryMinimumCents`, `freeDeliveryFromCents`) : **à corriger avant toute ouverture des commandes à Freyming**, sinon le serveur appliquerait 2,50 € / 15 € / 30 € au lieu du barème imprimé.
- Horaires et coordonnées : non modifiés ici ; les mentions imprimées figurent dans le relevé (`coordonnees_imprimees`).
- Les points 1 à 13 ci-dessus (les montants du calzone, de la pâte épaisse et de la double pâte ne sont plus en attente : réponses du 10 décembre 2026).
- **Côté serveur et application** : une famille est une ligne partagée par les deux restaurants. Son nom renvoyé par l’API est celui de Forbach ; son sous-titre n’est renvoyé que s’il est identique dans les deux cartes (sinon `null`, et le site affiche celui de `menu-autres.json`). L’application iOS n’affiche pas ce sous-titre. Un nom ou un sous-titre par restaurant demanderait une évolution du schéma.
- Dans une base déjà alimentée, le seed masque les 44 anciens produits provisoires et efface leur `imageUrl` (leurs fichiers ont été retirés). Les lignes de commandes ou favoris passés garderaient l’ancienne adresse d’image ; les commandes n’ont jamais été ouvertes.
- Aucune information allergène n’est imprimée ; aucune n’est affichée.
- Vérifications refaites le 10 décembre 2026, après l’alignement des options, sur une base PostgreSQL locale jetable : migrations, seed (deux fois), `server/test/restaurant-lifecycle.postgres.cjs` et `server/test/catalogue.postgres.cjs` (dont des commandes Freyming : calzone et pâte épaisse à 9 € en 29 cm et 25 € en 40x60 cm sur la n° 1, et une commande Forbach aux mêmes montants). Non faites : `auth.postgres.cjs` et `orders.postgres.cjs` (non concernés), compilation et tests iOS (contrôle statique seulement, `node ios/Scripts/verify-catalogue.cjs`).
