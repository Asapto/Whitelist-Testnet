# Carte complète Forbach

La carte Forbach a été transcrite depuis les deux photographies fournies le 9 décembre 2026. Depuis les réponses du propriétaire du 10 décembre 2026 (section « Réponses A11 à B13 » plus bas), ses **76 articles** figurent dans `web/assets/data/menu.json`, avec leurs compositions, tailles et options. Leurs identifiants commencent par `forbach--` pour conserver des catalogues distincts.

| Famille | Articles |
| --- | ---: |
| Pizzas | 35 |
| Flamms | 8 |
| Pâtes fraîches à composer | 1 |
| Raviolis maison à composer | 1 |
| Spécialités italiennes | 2 |
| Viandes | 5 |
| Salades | 9 |
| Desserts | 3 |
| Boissons | 12 |
| **Total** | **76** |

Les formats et suppléments restent des options ; ils ne sont pas comptés comme de nouveaux articles.

## Options alignées sur Freyming (décision du propriétaire, 10 décembre 2026)

Le propriétaire a répondu le 10 décembre 2026 : « Montant identique pour les 2 restos, par taille (double pâte : 2 / 4 / 6 €). Le calzone existe en 40x60 cm qui est la dimension de la pâte avant d’être pliée pour former la calzone. Ce que Betting propose, Forbach le propose aussi, le flyer de Forbach est plus ancien. » (« Betting » désigne le restaurant de Freyming ; orthographe rectifiée, texte d’origine dans `docs/carte-2026-12/reponses-proprietaire.json`.) Interrogé ensuite sur la portée, il a choisi « Options seulement » ; sur le supplément calzone et pâte épaisse en 40x60 cm, « +2 € ». Ses réponses sont consignées dans `docs/carte-2026-12/reponses-proprietaire.json`.

**Ce qui ne changeait pas à cette date** : les 77 produits que Forbach comptait alors, leurs compositions, prix, formats et illustrations. La carte de Freyming n’était pas recopiée à Forbach. Les réponses reçues ensuite le même jour ont changé les prix des plats communs, le n° 27 et les desserts : voir « Réponses A11 à B13 » plus bas. (Deux noms, une marque halal et la pizza n° 29 ont changé le même jour par une autre décision du propriétaire : voir « Réponses A6 à A10 » plus bas.)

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
- Le n° 27 est depuis la réponse B5 la Sucuk, exactement comme à Freyming : elle porte le triangle et peut donc être en calzone. (Avant cette réponse, le n° 27 de Forbach était la Carbo, sans calzone.)

**Pâte épaisse** : sur toutes les pizzas sans pâte imposée (donc pas sur les n° 34 et 35), sur aucune flamm. C’est l’hypothèse déjà faite pour Freyming, que le propriétaire n’a pas précisée. Pâte épaisse et calzone forment un seul groupe « Préparation » (un choix au plus) ; la double pâte fromage reste proposée sur pizzas et flamms sauf n° 34 et 35.

**Ingrédients en supplément** : même liste et même rangement qu’à Freyming (`docs/carte-2026-12/supplements-ingredients.json`). C’est une liste proposée par le site, aucun dépliant n’en imprime : à confirmer.

## Réponses A6 à A10 (10 décembre 2026)

Le même jour, le propriétaire a répondu aux questions A6 à A10 (`docs/carte-2026-12/QUESTIONS_PROPRIETAIRE.md`). Ses mots sont consignés tels que reçus dans `docs/carte-2026-12/reponses-proprietaire.json`, qui sépare ses mots, la lecture du site et les points restés ouverts. Les citations ci-dessous ont l’orthographe rectifiée ; le texte reçu, tel quel, est dans ce fichier. Ce qui change à Forbach, et rien d’autre :

- **A6, pizza n° 29 Spéciale** — « la pizza spéciale c’est base sauce tomate ou crème + fromage et le reste des aliments c’est au choix jusqu’à 3 et si plus c’est supplément ». Une base obligatoire sans supplément (« Sauce tomate » ou « Crème »), le fromage compris, un groupe « Jusqu’à 3 ingrédients inclus » (0 à 3, rien de coché d’avance), puis les suppléments payants ordinaires (1 / 2 / 3 €, 2 / 4 / 6 €, 3 / 6 / 9 € selon le format). L’ancien groupe « 4 ingrédients inclus au choix » et ses quatre choix pré-cochés (jambon, champignons, poivrons, olives) ont disparu ; la description ne dit plus « 4 ingrédients au choix ». Prix (10,50 / 19,50 / 29 €), photo, exclusion du calzone, pâte épaisse et double pâte : inchangés. Le dépliant imprime toujours « 4 ingrédients au choix » : le relevé le garde, la carte en ligne ne l’applique plus. **Précision du 10 décembre 2026, après vérification** : tant qu’une place reste libre parmi les trois inclus, un ingrédient de la liste des inclus ne peut pas être facturé en supplément ; sa case de supplément est grisée (« à choisir d’abord parmi les 3 inclus ») et, s’il était coché, il passe parmi les inclus, sans supplément. Le serveur (`server/src/common/product-options.ts`) et l’application iOS refusent la même commande. La règle est déduite des groupes (un groupe gratuit plafonné, mêmes noms d’ingrédients), sans champ nouveau dans les catalogues. Dans le panier, le ticket et le message de commande, la ligne s’écrit « Inclus : … · Suppléments : … » et deux sélections différentes font deux lignes (la clé d’une ligne est faite des identifiants de choix, plus de leurs noms). La légende de la photo n’est plus « Exemple : jambon, champignons, poivrons et olives. » mais « Photo d’illustration : jambon, champignons, poivrons et olives, soit 3 ingrédients inclus et 1 en supplément. » (la photo montre bien ces quatre ingrédients ; légende écrite par les outils depuis `reponses-proprietaire.json`, décision `pizza_speciale`, champ `photo`).
- **A7, halal** — « halal forbach et freyming ». Lecture : même marque dans les deux restaurants ; pour un produit vendu dans les deux, l’étoile verte d’un des deux dépliants suffit. À Forbach, **un seul produit gagne la marque : la pizza n° 33 Poivre** (étoile imprimée à Freyming, pas à Forbach). Les 18 autres produits marqués l’étaient déjà. Le libellé affiché passe de « Halal » à **« Viande halal »**, identique à Freyming ; les deux sauces des pâtes étoilées sur le dépliant Forbach (Bolognaise, Crème champignons - poulet mariné ; cette sauce s’appelle « Poulet mariné crème champignons » depuis la réponse b23) portent désormais la même note « Viande halal » qu’à Freyming (l’étoile de ces sauces était imprimée mais n’était pas reprise en ligne). **Exception gardée** : la salade O’Cadre (jambon de Parme) reste sans marque. Aucun organisme de certification n’est nommé.
- **A8, allergènes** — le propriétaire les fournira plus tard ; le site n’en publie aucun.
- **A9, créneaux** — le délai minimum de 30 minutes est confirmé ; le pas de 15 minutes et l’horizon de deux jours ne le sont pas.
- **A10, noms** — « Pizza nutella, arancini, poulet mariné ». À Forbach : « Arancina à la viande » devient **« Arancini »**, la salade « Poulet mariné chaud » devient **« Poulet mariné »** ; « Pizza Nutella » s’appelait déjà ainsi. Le sous-titre de la famille des spécialités suit (« Arancini et lasagnes bolognaise »). Identifiants (`forbach--arancina-viande`, `forbach--salade-poulet-marine-chaud`), photos, compositions (la salade garde « poulet mariné chaud » dans sa composition imprimée) et prix : inchangés.

**Toujours ouvert** : moins de trois ingrédients (ou aucun) sur la Spéciale, ingrédients chers parmi les trois inclus (saumon, noix de Saint-Jacques), même ingrédient deux fois, liste des ingrédients proposés (`docs/carte-2026-12/speciale-ingredients.json`) ; salade O’Cadre ; viande halal « toujours » ou « sur demande » ; pas et horizon des créneaux ; « Penne » / « Penne Rigate » et le nom de la sauce au poulet mariné (tranchés depuis par les réponses b22 et b23 : voir « b21 à b26 »). Ajoutés le même jour après vérification : œuf, ananas et miel sont proposés parmi les inclus mais n’ont aucun tarif de supplément (impossibles en quatrième ingrédient) ; les escargots n’existent qu’en supplément payant, pas parmi les trois inclus ; une deuxième portion payante d’un ingrédient déjà inclus est acceptée même s’il reste une place ; « halal forbach et freyming » veut-il dire « les mêmes plats marqués dans les deux restaurants » (lecture retenue) ou « toute la viande est halal dans les deux restaurants » ; la composition de la salade Poulet mariné de Forbach dit encore « poulet mariné chaud ».

**Comment c’est écrit** : `node tools/build-forbach-options.cjs` remplace dans `menu.json` les seuls groupes d’options communs, la liste d’options et le champ `calzone_autorisee` des pizzas et flamms et, depuis les réponses A6 à A10, les groupes, la description et la base de la n° 29, les champs `halal_carte` et `halal_mention`, la note halal des sauces, et les noms (avec leur texte alternatif et le sous-titre de famille) des produits renommés ; le reste du fichier reste écrit à la main. Ces valeurs sont calculées depuis `reponses-proprietaire.json` et le relevé `catalogue.json`, jamais écrites en dur. Les groupes viennent de `tools/options-communes.cjs`, qui écrit aussi ceux de Freyming. `node tools/build-forbach-options.cjs --check` signale tout écart, et `tests/restaurant-lifecycle.test.cjs` échoue si les groupes communs diffèrent entre les deux cartes.

## Réponses A11 à B13 (10 décembre 2026)

Toujours le 10 décembre 2026, le propriétaire a répondu aux questions A11, A12, B1 à B5 et B9 à B13. Ses mots sont consignés tels que reçus, fautes comprises, dans `docs/carte-2026-12/reponses-proprietaire.json`, qui sépare ses mots, la lecture du site et les points restés ouverts. `docs/carte-2026-12/catalogue.json` continue de dire ce que chaque dépliant **imprime** ; rien n’y a été modifié.

### B1 — les plats communs prennent le prix de Freyming

« b1 les prix de freyming sont les bons », puis, sur la portée, « Oui, plats communs ». Chaque plat présent sur les deux cartes prend à Forbach le prix imprimé à Freyming, format par format. **50 articles changent de prix** (format 29 cm / 40 cm / 40x60 cm pour les pizzas et flamms) :

| Famille | Article | Avant (dépliant Forbach) | Maintenant (carte de Freyming) |
| --- | --- | --- | --- |
| Pizzas | Sicilienne (n° 3) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Quatre fromages (n° 4) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Catalane (n° 5) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Romaine (n° 6) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Salami (n° 7) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Sophia (n° 8) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Végétarienne (n° 9) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Chorizo (n° 10) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Quatre saisons (n° 11) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Dame blanche (n° 12) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Mozzarella (n° 13) | 9,50 € / 19,00 € / 26,00 € | 9,50 € / 19,00 € / 27,00 € |
| Pizzas | Bolognaise (n° 14) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Chèvre miel (n° 15) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Fruits de mer (n° 16) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Dynamite (n° 17) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Parme (n° 18) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Capri (n° 19) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Palm beach (n° 20) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Orientale (n° 21) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Saint-tropez (n° 22) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Royale (n° 23) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Mexicaine (n° 24) | 9,80 € / 19,00 € / 28,00 € | 9,80 € / 19,50 € / 28,50 € |
| Pizzas | Kebab (n° 25) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Pizzas | Poulet (n° 26) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Pizzas | Saumon (n° 28) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Pizzas | Spéciale (n° 29) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Pizzas | O’cadre (n° 30) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Pizzas | Texane (n° 31) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Pizzas | Dijonnaise (n° 32) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Pizzas | Poivre (n° 33) | 10,50 € / 19,50 € / 29,00 € | 10,50 € / 21,00 € / 30,00 € |
| Flamms | Flamm tradition | 8,00 € / 16,00 € / 23,00 € | 8,50 € / 17,00 € / 24,50 € |
| Flamms | Flamm Gratinée | 9,00 € / 17,00 € / 24,00 € | 9,00 € / 18,00 € / 26,00 € |
| Flamms | Flamm Forestière | 9,50 € / 18,00 € / 24,00 € | 9,50 € / 19,00 € / 27,50 € |
| Flamms | Flamm Provençale | 10,00 € / 19,00 € / 26,00 € | 10,00 € / 20,00 € / 29,00 € |
| Flamms | Flamm Raclette | 10,50 € / 19,00 € / 26,00 € | 10,50 € / 21,00 € / 29,50 € |
| Flamms | Flamm Saumon | 11,50 € / 20,00 € / 30,00 € | 11,50 € / 23,00 € / 33,00 € |
| Flamms | Flamm Poulet | 11,50 € / 20,00 € / 30,00 € | 11,50 € / 23,00 € / 33,00 € |
| Flamms | Flamm Saint-jacques | 12,00 € / 22,00 € / 32,00 € | 12,00 € / 24,00 € / 34,00 € |
| Viandes | Escalope parmigiana | 14,90 € | 14,50 € |
| Salades fraîches | Vosgienne | 10,50 € | 12,00 € |
| Salades fraîches | Océane | 9,80 € | 11,00 € |
| Salades fraîches | Niçoise | 9,80 € | 11,00 € |
| Salades fraîches | O’Cadre | 11,50 € | 13,00 € |
| Salades fraîches | César | 11,00 € | 13,00 € |
| Salades fraîches | Kebab | 10,50 € | 12,00 € |
| Salades fraîches | Poulet mariné | 10,80 € | 12,00 € |
| Salades fraîches | Saumon | 12,00 € | 13,50 € |
| Desserts maison | Tiramisu | 4,50 € | 4,00 € |
| Boissons | Maxi sodas 1,25 L | 3,90 € | 4,00 € |
| Boissons | Eaux minérales 50 cl | 2,50 € | 2,00 € |

Le n° 27 n’est pas dans ce tableau : c’est un autre produit (voir B5). Carbo : 10,50 € / 19,50 € / 29,00 € ; Sucuk : 10,50 € / 21,00 € / 30,00 €.

**Plats communs dont le prix ne change pas** (déjà le même sur les deux dépliants) : Napolitaine (n° 1), Reine (n° 2), Bacon (n° 34), Kansas (n° 35), Arancini, Lasagnes bolognaise, escalopes panée, forestière, au curry et au gorgonzola, salade Fraîcheur, sodas 33 cl, Kronenbourg, Heineken, Desperados, vin rosé, vin rouge, pâtes fraîches et raviolis à composer (un seul prix imprimé pour les deux dépliants).

**Plats vendus seulement à Forbach** : ils gardent le prix du dépliant Forbach, plus ancien — Mousse au chocolat (3 €), sodas 50 cl, San Pellegrino, Bitburger, Licorne Black. Ces prix n’ont pas été confirmés un par un.

**Formats différents** : jusqu’à la réponse b20, la Pizza Nutella avait deux tailles à Forbach (Normale 11 €, Maxi 20 €) et trois à Freyming (2-4 personnes 11 €, 4-8 personnes 20 €, 8-12 personnes 30 €) ; la réponse B1 n’ajoutait ni ne retirait aucun format. Depuis la réponse b20 du même jour, elle a les trois tailles de Freyming dans les deux cartes : voir « b20 — Pizza Nutella en trois tailles » plus bas.

La mention sous les prix (`menu.json` → `mention_prix`, reprise par `carte.html` et `commander.html`) dit : « Prix confirmés par le restaurant le 10 décembre 2026 : ceux de la carte de Freyming pour les plats communs aux deux restaurants. Les plats vendus seulement à Forbach gardent le prix de la carte de Forbach, plus ancienne. »

### B5 — le n° 27 est la Sucuk

« b5 le n° 27 c'est Sucuk dans les deux restaurants ». À Forbach, la pizza n° 27 Carbo (`forbach--carbo`) est remplacée par la Sucuk (`forbach--sucuk`), identique à celle de Freyming : composition, prix, calzone autorisé, marque « Viande halal ». Elle n’avait d’abord **pas de photo** (cadre neutre) ; depuis l’envoi du propriétaire du même jour (message-c2), son visuel est l’image qu’il a fournie, `web/assets/img/plats/forbach/sucuk.jpg`, copiée à l’identique à Freyming. La photo de la Carbo a été retirée du site et de l’application iOS et n’est pas reprise. Aucune Flamm Carbo n’est ajoutée à Forbach (elle reste propre à Freyming). Le relevé garde ce que le dépliant Forbach imprime (n° 27 Carbo).

### B9, B10, B11, B13 — compositions et desserts

- **B9, Sicilienne (n° 3)** : « avec huile piquante ». La composition se termine par « huile piquante » et la pizza porte la marque « épicé », dans les deux cartes.
- **B10, desserts** : « mousse au chocolat et tiramisu dans les deux restaurants ». Forbach garde sa Mousse au chocolat (3 €). Les deux lignes « Tiramisu » et « Tiramisu Nutella » (4,50 € chacune) deviennent **une seule ligne « Tiramisu » à 4 €** (prix de Freyming), parfum au choix : nature, nutella ou speculos, sans écart de prix. C’est une lecture du site, non confirmée mot pour mot : point ouvert. Forbach compte donc 3 desserts au lieu de 4.
- **B11, Escalope parmigiana** : « à 14,50 € avec mozzarella ». 14,50 € dans les deux cartes (14,90 € avant à Forbach) ; « mozzarella » ajoutée à la composition.
- **B13, Napolitaine (n° 1)** : « pepperoni c'est du saucisson ». La composition écrit « Pepperoni (saucisson) » ; rien d’autre ne change.

### b20 — Pizza Nutella en trois tailles

« b20 la pizza nutella est en 3 tailles dans les deux restaurants » (10 décembre 2026). Le dépliant de Forbach n’imprime que deux tailles ; la troisième n’est imprimée qu’à Freyming, sous l’intitulé « 8-12 personnes ». Lecture du site : la Pizza Nutella de Forbach (`forbach--pizza-nutella`) prend ensemble les trois tailles du dépliant de Freyming, avec ses intitulés et ses prix, plutôt que de mêler « Normale » et « Maxi » à un troisième intitulé que le propriétaire n’a pas donné.

| Avant (dépliant Forbach) | Depuis la réponse b20 (dépliant Freyming) |
| --- | --- |
| Normale · 4 personnes : 11 € | 2-4 personnes : 11 € |
| Maxi · 8 personnes : 20 € | 4-8 personnes : 20 € |
| (aucune) | 8-12 personnes : 30 € |

Les deux premières tailles gardent leur prix. Le reste ne change pas : nom, composition (« Nutella, crème dessert, banane et/ou poire et/ou ananas »), un à trois fruits inclus parmi banane, poire et ananas, photo. La Pizza Nutella de Freyming ne change pas. L’outil copie le groupe « Format » écrit pour Freyming à partir du relevé (`fmt-parts-1100-2000-3000`) : aucun prix ni intitulé n’est écrit dans les outils. Le relevé garde ce que le dépliant de Forbach imprime (deux tailles).

Un panier enregistré avant ce changement avec « Normale » ou « Maxi » ne correspond plus à la carte : la ligne est retirée à l’ouverture, avec le message « la carte a changé », comme pour tout produit ou choix retiré ; elle n’est jamais tarifée. Le serveur et l’application refusent de la même façon un ancien choix.

**Toujours ouvert** : la composition et le choix des fruits diffèrent entre les deux restaurants (Forbach : crème dessert, un à trois fruits parmi trois ; Freyming : nappage chocolat, un fruit parmi cinq) ; les intitulés en nombre de personnes affichés à Forbach sont ceux du dépliant de Freyming (le dépliant de Forbach imprimait 4 et 8 personnes).

### b21 à b26 — pâtes, sauce Rustico et carte bancaire en livraison

Six réponses du 10 décembre 2026, citées telles que reçues dans `docs/carte-2026-12/reponses-proprietaire.json` (décisions `paiement_livraison`, `noms_pates`, `sauce_rustico`, `prix_pates`). La numérotation est celle du propriétaire : b21 répond à la question B21, b22 et b23 à la question B22, b24 à b26 à la question B19.

| Réponse | Avant, à Forbach | Depuis |
| --- | --- | --- |
| « b22 penne rigate dans les deux restaurants » | forme « Penne » | forme « Penne Rigate » |
| « b23 la sauce s'appelle poulet mariné crème champignons » | sauce « Crème champignons - poulet mariné » | sauce « Poulet mariné crème champignons » |
| « b24 pignons de pin » et « b25 la rustico a la même composition dans les deux restaurants » | Rustico : « Pesto tomate séchée, tomate cerise, copeaux parmesan, jambon de Parme, pignons de pain » | Rustico : « Pesto tomate séchée, tomate cerise, copeaux parmesan, jambon de Parme, pignons de pin » |
| « b26 le prix des pâtes est 9,80 € + la sauce » | base 9,80 € + supplément de la sauce (dès 10,80 €) | inchangé, confirmé |
| « b21 la carte bancaire est acceptée en livraison dans les deux restaurants » | aucune mention sur la page Livraison | « Carte bancaire acceptée en livraison, à Forbach comme à Freyming. » |

- **Noms (b22, b23)** : ce sont les intitulés imprimés à Freyming. Seuls les noms affichés changent ; les identifiants des choix restent `penne` et `creme-champignons-poulet-marine`, donc un panier enregistré avant ce changement reste valable et s’affiche avec le nouveau nom. Le supplément de la sauce (+ 4 €) et sa note « Viande halal » ne changent pas. La légende sous la photo dit « Exemple : penne rigate, sauce tomates-basilic et mozzarella. » Avec la réponse A10, la question B22 est entièrement tranchée.
- **Rustico (b24, b25)** : le propriétaire a donné l’orthographe (« pignons de pin ») et dit que la composition est la même dans les deux restaurants, sans dire lequel des deux textes imprimés vaut. **Lecture du site** : c’est le texte le plus complet, celui du dépliant de Forbach, qui est repris, avec l’orthographe corrigée ; le texte plus court de Freyming (« pesto tomate séchée, jambon de Parme ») en est un sous-ensemble. Rien ne change donc à Forbach que l’orthographe. « pignons de pain » n’est plus affiché nulle part ; le relevé `catalogue.json` garde le texte imprimé. Le + 5 € (réponse b19) ne change pas. Quand il aura choisi, le fichier de réponses suffit : `sauce_rustico.texte_choisi_par` passe de « site » à « proprietaire », avec le restaurant dans `composition_reprise_de` et le texte dans `composition`, puis les deux outils sont relancés.
- **Prix des pâtes (b26)** : la lecture que le site appliquait déjà est confirmée ; aucun prix ne change. « Dès 10,80 € » est la base de 9,80 € plus la sauce la moins chère (+ 1 €).
- **Carte bancaire en livraison (b21)** : le dépliant de Forbach l’imprimait (« CARTE BANCAIRE ACCEPTÉE EN LIVRAISON ») ; la page Livraison le dit désormais en une phrase, pour les deux restaurants. Le formulaire de commande proposait déjà « Carte bancaire » comme moyen prévu. Rien n’ouvre le paiement en ligne : `tarifs_valides` reste `false`. La phrase vient du fichier de réponses (`paiement_livraison.phrase_du_site`) : les deux outils l’écrivent dans `web/livraison.html` et `--check` signale un écart.

**Comment c’est écrit** : `tools/options-communes.cjs` lit les deux noms, la correction et la composition commune dans le fichier de réponses et les compare au relevé (le nom doit être celui que Freyming imprime ; la composition est recalculée à partir du texte imprimé à Forbach et de la correction) ; `tools/build-forbach-options.cjs` les écrit dans `menu.json`. Quatre champs de `menu.json` changent : le nom du choix `penne`, le nom du choix `creme-champignons-poulet-marine`, la description du choix `rustico`, la légende `image_exemple` des pâtes à composer.

**Toujours ouvert** : laquelle des deux compositions imprimées de Rustico vaut (le site a pris la plus complète) ; (le premier fromage compris dans le prix est confirmé par la réponse b27) ; les raviolis (10,80 € + la sauce), que la réponse ne mentionne pas ; les neuf autres sauces n’ont aucune composition imprimée ; « Espèces » et « Tickets restaurant », proposés par le formulaire comme moyen prévu, ne sont pas mentionnés par la réponse b21 et n’ont pas été modifiés.

### Livraison — barème par paliers

« b12 livraison offerte dès 35€ dans les deux restaurants », puis, corrigé par « b13 […] frais de livraison 5€ jusqu'à 25€, et dégressif jusqu'à 40€ (corrige fdp gratuit a partir de 40€) », et « oui » à la proposition de paliers intermédiaires. La réponse B13 **remplace** le seuil de 35 € de B12 ; les deux citations sont gardées.

| Montant des plats (avant frais) | Frais de livraison |
| --- | --- |
| Moins de 25 € | 5 € |
| De 25 € à moins de 30 € | 4 € |
| De 30 € à moins de 35 € | 3 € |
| De 35 € à moins de 40 € | 2 € |
| À partir de 40 € | Offerte |

Bornes basses incluses (25,00 € paie 4 €) : lecture du site. Le palier se lit sur le montant des plats, options et suppléments compris, avant frais ; le site (`web/assets/js/order.js`) et le serveur (`server/src/common/delivery-fee.ts`) font le même calcul, en centimes. Les paliers 4 €, 3 € et 2 € viennent du « oui » à la proposition ; 5 € sous 25 € et la gratuité dès 40 € viennent du message B13. Le minimum de commande de 15 € (valeur de travail, jamais confirmée) est retiré : **aucun minimum** (réponse b14 du propriétaire, 10 décembre 2026 : « pas de minimum de commande »). Les zones et communes livrées ne sont toujours pas confirmées.

### A12 — bouton « Commander sur ocadre.com »

« a12 la commande en ligne est toujours en service », puis « oui ajoute le bouton ». Tant que la commande n’est pas ouverte sur ce site, un bouton « Commander sur ocadre.com » est proposé partout où le site dit que la commande est fermée ou se fait par téléphone (accueil, carte, page de commande, panier, récapitulatif, page Livraison). Il ouvre dans un nouvel onglet la page du restaurant choisi (`secteurs[].espace_client`), ou les deux quand aucun restaurant n’est choisi. Le texte dit que c’est le site de commande actuel et que le panier préparé ici n’y est pas transféré. Rien n’ouvre la commande ici.

### A11, B2, B3, B4

Consignés sans changement du site, qui disait déjà la même chose : les photos des dépliants appartiennent au restaurant (A11) ; Saint-Avold est fermé définitivement (B2) ; Freyming est ouvert le midi du lundi au vendredi (B3) ; le siège est au 35 rue Nationale à Betting (B4).

**Comment c’est écrit** : `node tools/build-forbach-options.cjs` applique ces réponses à `menu.json` (prix des plats communs, n° 27, desserts, compositions, barème de livraison, mention sous les prix) et retire les photos sans produit ; `node tools/build-freyming-catalogue.cjs` fait de même pour `menu-autres.json`. Aucun montant n’est écrit dans les outils : ils viennent du relevé et du fichier de réponses. `--check` vérifie que les fichiers sont à jour.

**Toujours ouvert** : zones livrées ; prix des plats vendus seulement à Forbach ; Pizza Nutella : composition et choix des fruits différents entre les deux restaurants, intitulés des tailles repris de Freyming (ses trois tailles sont tranchées par la réponse b20) ; tiramisu en une ligne et ses parfums ; prix de la mousse au chocolat à Freyming ; page d’entrée du service ocadre.com.

La nouvelle carte s’applique uniquement à **Forbach, 40 rue Nationale, 57600 Forbach**, au **03 87 87 54 32**. **Freyming, 34 rue Nationale, 57800 Betting**, au **03 87 00 66 62**, a sa propre carte de **75 articles** dans `menu-autres.json` (voir [CARTE-FREYMING.md](CARTE-FREYMING.md)) et garde son identifiant technique stable `merlebach`. Le projet compte donc **151 articles**. Saint-Avold est fermé et ne constitue plus un restaurant ni un secteur de commande.

Chaque article Forbach possède son illustration, y compris la Sucuk n° 27 depuis l’envoi du propriétaire du 10 décembre 2026 (message-c2 ; elle n’en avait pas auparavant). Le même envoi remplace le visuel de la Pizza Nutella, qui montrait une pizza ronde, par une image de pizza carrée. Les photos de la Carbo et du Tiramisu Nutella, sans produit, ont été retirées du site et de l’application : provenance et intégration dans [PHOTOS-MENU.md](PHOTOS-MENU.md). Les photographies originales de la carte sont conservées dans la livraison séparée `photos-carte-complete/sources/` ; les anciennes collections et archives ne sont pas remplacées.

Les prix restent soumis aux réglages de validation de mise en service (`tarifs_valides` reste `false`). Cette transcription n’active ni commande ni paiement. Les frais de livraison sont ceux du barème donné par le propriétaire (section « Réponses A11 à B13 ») ; les rayons de livraison de **15 km** affichés sur `livraison.html` sont des **repères indicatifs à confirmer**, mesurés à vol d’oiseau ; ils ne garantissent pas la desserte d’une adresse.

La présence des ressources et leur correspondance ont été contrôlées sous Windows. La compilation native iOS nécessite un Mac avec Xcode et reste à effectuer dans cet environnement.
