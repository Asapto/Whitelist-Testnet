# Illustrations des catalogues Forbach et Freyming

Le projet utilise **146 photos de produits** : **75 pour la carte Forbach** et **71 pour la carte Freyming**, copies identiques du visuel Forbach du plat de même nom (huit compositions diffèrent un peu à Freyming : voir `CARTE-FREYMING.md`, section « Visuels »). Cinq plats n’ont pas de photo (à fournir) : la Sucuk n° 27 dans les deux restaurants et trois plats propres à Freyming. Les images sont présentes dans le site, ses catalogues et les ressources natives iOS.

La série Forbach d’origine (77 images) couvrait 35 pizzas, 8 flamms, 1 article de pâtes à composer, 1 article de raviolis à composer, 2 spécialités, 5 viandes, 9 salades, 4 desserts et 12 boissons. Elle comprend **69 illustrations nouvelles ou corrigées et 8 illustrations compatibles réutilisées** de la collection précédente. Les huit réemplois sont identiques aux originaux précédents par empreinte SHA-256. Depuis les réponses du propriétaire du 10 décembre 2026, deux de ces images ne sont plus sur le site ni dans l’application : celle de la Carbo (le n° 27 est la Sucuk, sans photo) et celle du Tiramisu Nutella (une seule ligne « Tiramisu »). Elles restent dans la livraison photographique séparée.

## Formats et fichiers

- Forbach : 75 JPEG de 768 × 768 pixels dans `web/assets/img/plats/forbach/`, associés aux produits `forbach--…` de `web/assets/data/menu.json`.
- Freyming : 71 JPEG de 768 × 768 pixels dans `web/assets/img/plats/freyming/`, associés aux produits `freyming--…` de `web/assets/data/menu-autres.json` et copiés par `tools/build-freyming-catalogue.cjs`. Les 44 JPEG du catalogue provisoire ont été retirés de `web/assets/img/plats/`.
- iOS : 146 catalogues `Dish_*.imageset`, chacun avec une photo JPEG. La comparaison des **146 copies web/iOS** est conforme.
- Livraison photographique séparée `photos-carte-complete/` : galerie, 77 originaux PNG de 1254 × 1254 pixels, 77 aperçus JPEG, 77 fiches de prompt, plan de correspondance et deux photographies JPG sources de la carte Forbach.

Les photographies de la carte fournies par l’utilisateur, les anciennes séries et les archives précédentes restent conservées. La nouvelle collection photographique est également livrée dans `ocadre-forbach-carte-complete-photos.zip`, sans archive imbriquée.

## Représentation des plats

Ces images générées par IA servent d’**illustrations**. Elles ne constituent pas des photographies documentaires de portions réellement servies. Les pizzas salées et les flamms représentées restent carrées ; **la pizza au Nutella est ronde**, suivant l’exception de la vraie carte fournie. Le format carré du fichier ne détermine pas la forme du plat.

Les pâtes, raviolis, garnitures au choix et boissons montrent un exemple de présentation. Le produit commandé dépend des choix disponibles et de la confirmation du restaurant. La série ne remplace ni les ingrédients écrits, ni les informations sur les options.

## Périmètre et vérification

Forbach et Freyming sont les deux restaurants actifs ; Saint-Avold est fermé. La carte Freyming de 75 produits est documentée dans [CARTE-FREYMING.md](CARTE-FREYMING.md), avec la liste des plats sans photo. Le détail de la carte Forbach est documenté dans [CARTE-FORBACH.md](CARTE-FORBACH.md).

Contrôles effectués pour la livraison photographique : comptage des 77 articles et des neuf catégories ; présence de 77 PNG, 77 JPEG et 77 prompts ; dimensions des 77 PNG vérifiées ; contrôle SHA-256 des 8 réemplois et, à l’époque, des 121 correspondances web/iOS (146 aujourd’hui). Ces vérifications de fichiers ne constituent pas une compilation native. **La compilation et les essais iOS restent à effectuer sur Mac avec Xcode.**
