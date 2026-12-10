# Photos individuelles des plats

Le projet contient **146 visuels d’illustration** : **75 articles de la carte Forbach** et **71 articles de la carte Freyming**, qui reprennent à l’identique le visuel du plat de même nom à Forbach (pour huit d’entre eux la composition imprimée à Freyming diffère un peu : voir la réserve de `CARTE-FREYMING.md`, section « Visuels »). Cinq plats n’ont pas de photo — **photo à fournir** — et n’empruntent celle d’aucun autre plat : la Sucuk n° 27 dans les deux restaurants (depuis la réponse du propriétaire du 10 décembre 2026, elle remplace la Carbo à Forbach, dont la photo a été retirée avec celle du Tiramisu Nutella, ligne supprimée) et, à Freyming, la flamm Carbo, la salade Parisienne et le Lambrusco ; la mousse au chocolat de Freyming reprend la photo de celle de Forbach ; voir [CARTE-FREYMING.md](CARTE-FREYMING.md). Les JPEG de 768 × 768 pixels sont intégrés à la carte web, à la commande et aux ressources natives iOS. Saint-Avold est fermé.

La carte et la commande affichent ces photos dans des fiches adaptatives avec chargement différé et textes alternatifs. Les URL renvoyées par l’API sont conservées si elles sont du même site ; une URL externe est écartée au profit du fichier local. Les favoris reprennent également les photos.

Le seed serveur utilise la photo du produit ; un produit sans photo n’a pas d’image (`imageUrl` nul), sans repli sur la photo de la catégorie. Pour une base déjà initialisée, relancer le seed selon `server/README.md` pour synchroniser les URL. Aucun seed n’a été exécuté sur une base réelle dans cette livraison.

L’application embarque 146 catalogues `Dish_*`, sélectionnés par identifiant de produit ; les photos restent donc disponibles hors ligne. Un plat sans photo y est présenté dans un cadre neutre. Les fiches et le panier utilisent cette correspondance.

La nouvelle série Forbach compte 69 images nouvelles ou corrigées et 8 images compatibles réutilisées. Les pizzas salées et les flamms représentées sont carrées ; la pizza au Nutella reste ronde, conformément à la vraie carte fournie. Les compositions au choix montrent une présentation possible.

La galerie Forbach, ses 77 originaux PNG de 1254 × 1254 pixels, ses 77 aperçus JPEG, ses prompts et les deux JPG sources de la carte sont livrés séparément dans `photos-carte-complete/` et dans l’archive `ocadre-forbach-carte-complete-photos.zip`. Ce sont des images générées à titre d’illustration. Les anciennes collections et archives sont préservées.

Les formats, la provenance, les chemins d’intégration et les contrôles sont détaillés dans [PHOTOS-MENU.md](PHOTOS-MENU.md). La répartition des 77 articles Forbach figure dans [CARTE-FORBACH.md](CARTE-FORBACH.md).

Les 146 copies JPEG web/iOS sont comparées octet par octet par `node ios/Scripts/verify-catalogue.cjs` et correspondent ; la compilation et le rendu natif iOS restent à vérifier sur Mac avec Xcode.
