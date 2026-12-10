# Carte complète Forbach

La carte Forbach a été transcrite depuis les deux photographies fournies le 9 décembre 2026. Ses **77 articles** figurent dans `web/assets/data/menu.json`, avec leurs compositions, tailles et options. Leurs identifiants commencent par `forbach--` pour conserver des catalogues distincts.

| Famille | Articles |
| --- | ---: |
| Pizzas | 35 |
| Flamms | 8 |
| Pâtes fraîches à composer | 1 |
| Raviolis maison à composer | 1 |
| Spécialités italiennes | 2 |
| Viandes | 5 |
| Salades | 9 |
| Desserts | 4 |
| Boissons | 12 |
| **Total** | **77** |

Les formats et suppléments restent des options ; ils ne sont pas comptés comme de nouveaux articles.

## Options alignées sur Freyming (décision du propriétaire, 10 décembre 2026)

Le propriétaire a répondu le 10 décembre 2026 : « Montant identique pour les 2 restos, par taille (double pâte : 2 / 4 / 6 €). Le calzone existe en 40x60 cm qui est la dimension de la pâte avant d’être pliée pour former la calzone. Ce que Betting propose, Forbach le propose aussi, le flyer de Forbach est plus ancien. » (« Betting » désigne le restaurant de Freyming ; orthographe rectifiée, texte d’origine dans `docs/carte-2026-12/reponses-proprietaire.json`.) Interrogé ensuite sur la portée, il a choisi « Options seulement » ; sur le supplément calzone et pâte épaisse en 40x60 cm, « +2 € ». Ses réponses sont consignées dans `docs/carte-2026-12/reponses-proprietaire.json`.

**Ce qui ne change pas** : les 77 produits de Forbach, leurs compositions, prix, formats et illustrations. La carte de Freyming n’est pas recopiée à Forbach. (Deux noms, une marque halal et la pizza n° 29 ont changé le même jour par une autre décision du propriétaire : voir « Réponses A6 à A10 » plus bas.)

**Ce qui change** : les options des 35 pizzas et des 8 flamms sont celles de Freyming, aux mêmes montants (29 cm / 40 cm / 40x60 cm) :

| Option | Montant | Avant (dépliant Forbach, plus ancien) |
| --- | --- | --- |
| En calzone | + 1 € / + 2 € / + 2 € | « Calzone + 1,50 € », sans taille |
| Pâte épaisse | + 1 € / + 2 € / + 2 € | non imprimée, non proposée |
| Double pâte fromage | + 2 € / + 4 € / + 6 € | « + 2 € », sans taille |
| Légumes ou fromage | + 1 € / + 2 € / + 3 € | légumes seulement ; aucun fromage en supplément |
| Viande ou poisson | + 2 € / + 4 € / + 6 € | inchangé (les noix de Saint-Jacques y étaient rangées) |
| Saumon, Saint-Jacques ou escargots | + 3 € / + 6 € / + 9 € | saumon seulement ; escargots non proposés |

Les mentions imprimées « Calzone + 1,50 € » et « supplément double pâte fromage : + 2 € » du dépliant Forbach, ainsi que sa phrase d’exclusion du calzone, ne sont donc plus appliquées. Elles restent consignées telles qu’imprimées dans le relevé (`docs/carte-2026-12/catalogue.json`).

**Qui a droit au calzone** : les produits qui portent le triangle sur le dépliant Freyming, pizza par numéro, flamm par nom.

- Quatre pizzas gagnent le calzone par rapport au dépliant Forbach : n° 14 Bolognaise, n° 21 Orientale, n° 31 Texane, n° 33 Poivre.
- Restent sans calzone : n° 16, 26, 29, 30, 32, 34, 35 et les flamms Poulet et Saint-Jacques (sans triangle à Freyming, déjà exclues à Forbach).
- La n° 27 Carbo n’existe pas sur le dépliant Freyming (le n° 27 y est « Sucuk ») : elle n’a pas de triangle et reste sans calzone, comme sur le dépliant Forbach. À confirmer par le restaurant.

**Pâte épaisse** : sur toutes les pizzas sans pâte imposée (donc pas sur les n° 34 et 35), sur aucune flamm. C’est l’hypothèse déjà faite pour Freyming, que le propriétaire n’a pas précisée. Pâte épaisse et calzone forment un seul groupe « Préparation » (un choix au plus) ; la double pâte fromage reste proposée sur pizzas et flamms sauf n° 34 et 35.

**Ingrédients en supplément** : même liste et même rangement qu’à Freyming (`docs/carte-2026-12/supplements-ingredients.json`). C’est une liste proposée par le site, aucun dépliant n’en imprime : à confirmer.

## Réponses A6 à A10 (10 décembre 2026)

Le même jour, le propriétaire a répondu aux questions A6 à A10 (`docs/carte-2026-12/QUESTIONS_PROPRIETAIRE.md`). Ses mots sont consignés tels que reçus dans `docs/carte-2026-12/reponses-proprietaire.json`, qui sépare ses mots, la lecture du site et les points restés ouverts. Les citations ci-dessous ont l’orthographe rectifiée ; le texte reçu, tel quel, est dans ce fichier. Ce qui change à Forbach, et rien d’autre :

- **A6, pizza n° 29 Spéciale** — « la pizza spéciale c’est base sauce tomate ou crème + fromage et le reste des aliments c’est au choix jusqu’à 3 et si plus c’est supplément ». Une base obligatoire sans supplément (« Sauce tomate » ou « Crème »), le fromage compris, un groupe « Jusqu’à 3 ingrédients inclus » (0 à 3, rien de coché d’avance), puis les suppléments payants ordinaires (1 / 2 / 3 €, 2 / 4 / 6 €, 3 / 6 / 9 € selon le format). L’ancien groupe « 4 ingrédients inclus au choix » et ses quatre choix pré-cochés (jambon, champignons, poivrons, olives) ont disparu ; la description ne dit plus « 4 ingrédients au choix ». Prix (10,50 / 19,50 / 29 €), photo, exclusion du calzone, pâte épaisse et double pâte : inchangés. Le dépliant imprime toujours « 4 ingrédients au choix » : le relevé le garde, la carte en ligne ne l’applique plus. **Précision du 10 décembre 2026, après vérification** : tant qu’une place reste libre parmi les trois inclus, un ingrédient de la liste des inclus ne peut pas être facturé en supplément ; sa case de supplément est grisée (« à choisir d’abord parmi les 3 inclus ») et, s’il était coché, il passe parmi les inclus, sans supplément. Le serveur (`server/src/common/product-options.ts`) et l’application iOS refusent la même commande. La règle est déduite des groupes (un groupe gratuit plafonné, mêmes noms d’ingrédients), sans champ nouveau dans les catalogues. Dans le panier, le ticket et le message de commande, la ligne s’écrit « Inclus : … · Suppléments : … » et deux sélections différentes font deux lignes (la clé d’une ligne est faite des identifiants de choix, plus de leurs noms). La légende de la photo n’est plus « Exemple : jambon, champignons, poivrons et olives. » mais « Photo d’illustration : jambon, champignons, poivrons et olives, soit 3 ingrédients inclus et 1 en supplément. » (la photo montre bien ces quatre ingrédients ; légende écrite par les outils depuis `reponses-proprietaire.json`, décision `pizza_speciale`, champ `photo`).
- **A7, halal** — « halal forbach et freyming ». Lecture : même marque dans les deux restaurants ; pour un produit vendu dans les deux, l’étoile verte d’un des deux dépliants suffit. À Forbach, **un seul produit gagne la marque : la pizza n° 33 Poivre** (étoile imprimée à Freyming, pas à Forbach). Les 18 autres produits marqués l’étaient déjà. Le libellé affiché passe de « Halal » à **« Viande halal »**, identique à Freyming ; les deux sauces des pâtes étoilées sur le dépliant Forbach (Bolognaise, Crème champignons - poulet mariné) portent désormais la même note « Viande halal » qu’à Freyming (l’étoile de ces sauces était imprimée mais n’était pas reprise en ligne). **Exception gardée** : la salade O’Cadre (jambon de Parme) reste sans marque. Aucun organisme de certification n’est nommé.
- **A8, allergènes** — le propriétaire les fournira plus tard ; le site n’en publie aucun.
- **A9, créneaux** — le délai minimum de 30 minutes est confirmé ; le pas de 15 minutes et l’horizon de deux jours ne le sont pas.
- **A10, noms** — « Pizza nutella, arancini, poulet mariné ». À Forbach : « Arancina à la viande » devient **« Arancini »**, la salade « Poulet mariné chaud » devient **« Poulet mariné »** ; « Pizza Nutella » s’appelait déjà ainsi. Le sous-titre de la famille des spécialités suit (« Arancini et lasagnes bolognaise »). Identifiants (`forbach--arancina-viande`, `forbach--salade-poulet-marine-chaud`), photos, compositions (la salade garde « poulet mariné chaud » dans sa composition imprimée) et prix : inchangés.

**Toujours ouvert** : moins de trois ingrédients (ou aucun) sur la Spéciale, ingrédients chers parmi les trois inclus (saumon, noix de Saint-Jacques), même ingrédient deux fois, liste des ingrédients proposés (`docs/carte-2026-12/speciale-ingredients.json`) ; salade O’Cadre ; viande halal « toujours » ou « sur demande » ; pas et horizon des créneaux ; « Penne » / « Penne Rigate » et le nom de la sauce au poulet mariné. Ajoutés le même jour après vérification : œuf, ananas et miel sont proposés parmi les inclus mais n’ont aucun tarif de supplément (impossibles en quatrième ingrédient) ; les escargots n’existent qu’en supplément payant, pas parmi les trois inclus ; une deuxième portion payante d’un ingrédient déjà inclus est acceptée même s’il reste une place ; « halal forbach et freyming » veut-il dire « les mêmes plats marqués dans les deux restaurants » (lecture retenue) ou « toute la viande est halal dans les deux restaurants » ; la composition de la salade Poulet mariné de Forbach dit encore « poulet mariné chaud ».

**Comment c’est écrit** : `node tools/build-forbach-options.cjs` remplace dans `menu.json` les seuls groupes d’options communs, la liste d’options et le champ `calzone_autorisee` des pizzas et flamms et, depuis les réponses A6 à A10, les groupes, la description et la base de la n° 29, les champs `halal_carte` et `halal_mention`, la note halal des sauces, et les noms (avec leur texte alternatif et le sous-titre de famille) des produits renommés ; le reste du fichier reste écrit à la main. Ces valeurs sont calculées depuis `reponses-proprietaire.json` et le relevé `catalogue.json`, jamais écrites en dur. Les groupes viennent de `tools/options-communes.cjs`, qui écrit aussi ceux de Freyming. `node tools/build-forbach-options.cjs --check` signale tout écart, et `tests/restaurant-lifecycle.test.cjs` échoue si les groupes communs diffèrent entre les deux cartes.

La nouvelle carte s’applique uniquement à **Forbach, 40 rue Nationale, 57600 Forbach**, au **03 87 87 54 32**. **Freyming, 34 rue Nationale, 57800 Betting**, au **03 87 00 66 62**, a sa propre carte de **74 articles** dans `menu-autres.json` (voir [CARTE-FREYMING.md](CARTE-FREYMING.md)) et garde son identifiant technique stable `merlebach`. Le projet compte donc **151 articles**. Saint-Avold est fermé et ne constitue plus un restaurant ni un secteur de commande.

Chaque article Forbach possède son illustration : provenance et intégration dans [PHOTOS-MENU.md](PHOTOS-MENU.md). Les photographies originales de la carte sont conservées dans la livraison séparée `photos-carte-complete/sources/` ; les anciennes collections et archives ne sont pas remplacées.

Les prix transcrits restent soumis aux réglages de validation de mise en service. Cette transcription n’active ni commande ni paiement. Les rayons de livraison de **15 km** affichés sur `livraison.html` sont des **repères indicatifs à confirmer**, mesurés à vol d’oiseau ; ils ne garantissent pas la desserte d’une adresse.

La présence des ressources et leur correspondance ont été contrôlées sous Windows. La compilation native iOS nécessite un Mac avec Xcode et reste à effectuer dans cet environnement.
