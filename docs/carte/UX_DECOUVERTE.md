# O’Cadre : découvrir la carte sur un téléphone

Document de travail du 3 décembre 2026. Source des produits : `../donnees/catalogue.json`. Architecture : `STRATEGIES.md`, chapitre 7. F = Forbach, B = Betting, SA = Saint-Avold.

> **Mise à jour du 4 décembre 2026, après la construction du site.** Les parcours ont été re-mesurés sur la page construite : voir `COMPARAISON.md`, § 7 (aucun ne dépasse le nombre de taps visé au chapitre 5 ; le parent atteint le 40x60 cm sans filtre, les trois prix étant sur chaque ligne). Ce qui diffère de ce document : la barre d’action de la fiche est fixe au téléphone et devient la confirmation après l’ajout ; « Généreux » commence par les six garnitures et dit que chaque pizza existe aussi en 40x60 cm ; il n’y a pas de filtre « 40x60 » ; les libellés de filtres sont courts, leur précision est écrite à part. État des contrôles du chapitre 7 : en dernière section.

**Statut.** Ce document décrit un parcours à construire. Les nombres de taps sont des **objectifs de conception** : ils n’ont pas été mesurés, puisque rien n’est encore construit. Les six personas sont des **hypothèses de travail** que j’ai posées ; aucune étude de clientèle n’existe dans le dossier.

---

## 1. Principes

1. **Guider sans enfermer.** Chaque mode de découverte propose peu de produits. « Toute la carte » est toujours à un tap.
2. **Le prix est une information, pas une récompense.** Il est visible sur chaque fiche et chaque ligne, sans survol, sans animation, sans attente.
3. **Le numéro reste.** Les habitués commandent par numéro : il figure partout, y compris sur le ticket.
4. **Rien n’est affirmé sans source.** Les listes ci-dessous sont produites par des règles écrites sur les compositions imprimées. Aucune ne dit « le plus commandé ».
5. **Tout finit par un ticket lu au téléphone.** Le site n’envoie rien.
6. **Sans JavaScript et sans mouvement**, la carte entière reste lisible avec ses prix. Les modes de découverte sont un supplément, pas une condition.

## 2. La barre fixe

Présente sur toute la carte, en bas de l’écran du téléphone, quatre cibles d’au moins 44 px :

| Bouton | Effet |
|---|---|
| **Toute la carte** | La liste complète par maison puis par numéro, avec les prix des trois tailles. |
| **N°** | Un champ numérique : taper « 17 » ouvre la fiche de la n° 17. |
| **Mon ticket** | Le ticket en cours, avec son total. |
| **Appeler** | Le numéro du restaurant du secteur choisi. |

Le secteur se choisit une fois, au premier passage, et reste affiché en haut de la carte. Il est nécessaire : les prix des grandes tailles, le n° 27 et quelques produits changent d’un dépliant à l’autre.

---

## 3. Les six modes de découverte

| Mode | Question du client | Ce que le site montre | Source |
|---|---|---|---|
| Par envie | « J’ai envie de… » | Cinq intentions, quatre à dix produits chacune | Règles sur les compositions (chapitre 4) |
| Par saveur | « Plutôt crème, mer, fromage ? » | Des registres transversaux aux maisons | Mots imprimés dans les compositions |
| Par collection | « Qu’est-ce que vous avez ? » | Les onze maisons | `STRATEGIES.md`, chapitre 7 |
| Par ingrédient | « Qu’y a-t-il au saumon ? » | Toutes les recettes contenant l’ingrédient | Compositions imprimées, table de regroupement |
| Par recommandation | « Que me conseillez-vous ? » | Des voisinages calculés et des accompagnements | Similarité des recettes ; prix imprimés |
| Par personnalisation | « Je veux la mienne. » | La n° 29, les options réelles, les pâtes composées | Règles imprimées par secteur |

### 3.1 Par saveur

Registres définis par un mot imprimé, jamais par un goût supposé :

| Registre | Règle | Produits |
|---|---|---|
| Base crème | « crème » imprimée dans la base ou la composition | Toutes les flamms sauf Carbo (« Base crème fraîche ») ; n° 12 Dame blanche ; n° 25 Kebab ; n° 34 et 35 (moitié crème) ; escalopes forestière et gorgonzola ; salade Vosgienne |
| Fromages | chèvre, raclette, mimolette, gorgonzola ou mozzarella fraîche dans la composition ; « 4 fromages » dans le nom | n° 4 Quatre fromages ; n° 13 Mozzarella ; n° 15 Chèvre miel ; flamms Provençale et Raclette ; escalope gorgonzola ; sauce 4 fromages |
| Mer | poisson ou fruits de mer | n° 3, 5, 6, 16, 19, 22, 28 ; flamms Saumon et Saint-Jacques ; salades Océane, Niçoise et Saumon ; raviolis au saumon ; sauces Saumon fumé et Scampi |
| Sucré-salé | miel ou fruit sur une pizza salée | n° 15 Chèvre miel ; n° 20 Palm Beach |
| Relevé | voir l’intention « relever le goût » | chapitre 4.4 |

Les sauces de pâtes sans composition imprimée (neuf sur onze) ne sont rangées que par leur nom.

### 3.2 Par ingrédient

- Le client choisit un ingrédient ; le site liste les recettes qui le contiennent, toutes maisons confondues.
- Ordre des ingrédients proposés : ceux qui distinguent d’abord (saumon, chèvre, chorizo, merguez, jambon de Parme, anchois, artichauts, poulet, viande hachée). Olives et champignons, présents sur 25 et 20 pizzas, viennent en dernier.
- Le parcours dit « avec », jamais « sans ». Seule exception : « sans viande ni poisson (d’après la composition) », pour la n° 4, la n° 9 et la salade fraîcheur.
- Mention fixe : « D’après la composition imprimée. Pour une allergie, demandez au restaurant. »

### 3.3 Par recommandation

Trois sources honnêtes, aucune ne parle de ventes :

- **« Dans le même esprit »** : les voisines les plus proches par composition. Exemple calculé : sous la Reine, la Romaine (+ anchois), la Sophia (+ œuf), la Dame blanche (+ crème fraîche).
- **« Pour changer »** : une recette de la même maison sans garniture commune, ou une Signature.
- **« Avec ça »** : une boisson ou un dessert réel, à son prix imprimé (`MENU_ENGINEERING.md`, § 2.6).

Un emplacement « À l’affiche » existe mais reste éteint tant que le propriétaire n’a pas choisi lui-même une recette.

### 3.4 Par personnalisation

- **n° 29 Spéciale** : taille, puis quatre ingrédients.
- **Options d’une pizza** : calzone, double pâte fromage, suppléments par catégorie, uniquement là où le dépliant du secteur les imprime.
- **Pâtes fraîches** : pâtes ou raviolis, forme ou farce, une sauce, un fromage.

Détail et limites : `CONCEPTS.md`, idée 8.

---

## 4. L’entrée par intentions

Cinq boutons, en haut de la carte. Chaque intention ouvre une liste courte de produits réels, puis un lien vers la maison correspondante. Les prix sont ceux des dépliants, à confirmer à la commande.

### 4.1 « J’ai envie d’un classique »

**Règle** : les deux pizzas du premier niveau de prix, la flamm de base, les lasagnes ; puis la porte « Les Classiques » (10 pizzas).

<!-- gen:intent-classique -->
| Produit | Maison | Composition imprimée | Prix | Dépliants |
|---|---|---|---|---|
| n° 2 Reine | Les Classiques | Jambon, Champignons frais, olives | 8,00 / 16,00 / 23,00 € (trois dépliants) | F, B, SA |
| n° 1 Napolitaine | Les Classiques | Pepperoni, Jambon, champignons frais, olives | 8,00 / 16,00 / 23,00 € (trois dépliants) | F, B, SA |
| Flamm | Les Flamms | Lardons, oignons | F 8,00 / 16,00 / 23,00 € · B 8,50 / 17,00 / 24,50 € · SA 8,50 / 17,00 / 24,50 € | F, B, SA |
| Lasagnes bolognaise | L’Atelier italien | (aucune composition imprimée) | 12,80 € (trois dépliants) | F, B, SA |
<!-- /gen:intent-classique -->

Suite : « Voir les 10 Classiques : la Reine et ses variations ».

### 4.2 « J’ai envie de découvrir »

**Règle** : les Signatures, puis, dans les autres maisons, des recettes dont un ingrédient ne sert à aucune autre recette de leur catégorie (miel, saumon, viande de kebab, noix de Saint-Jacques, riz). Les Gourmandes n’en ont pas.

<!-- gen:intent-decouvrir -->
| Produit | Maison | Composition imprimée | Prix | Dépliants |
|---|---|---|---|---|
| n° 30 O’Cadre | Les Signatures | Roquette, jambon de Parme, copeaux de parmesan, crème balsamique, tomates cerises | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 33 Poivre | Les Signatures | Viande hachée, base poivrée, beurre persillé, oignons | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 27 Carbo | Les Signatures | Base carbonara, parmesan, œuf | F 10,50 / 19,50 / 29,00 € · B absent · SA absent | F seulement |
| Carbo | Les Flamms | Base sauce carbonara, parmesan, œuf | F absent · B 10,50 / 21,00 / 29,50 € · SA 10,50 / 21,00 / 29,50 € | B, SA seulement |
| n° 15 Chèvre miel | Les Classiques | Fromage de chèvre, miel, champignons frais, jambon, olives | F 9,80 / 19,00 / 28,00 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | F, B, SA |
| n° 28 Saumon | Mer & Jardin | Saumon, artichauts | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 25 Kebab | Les Intenses | Viande de kebab, crème fraîche, tomates, poivrons, oignons, olives | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| Saint-Jacques | Les Flamms | Noix de Saint-Jacques, moules, persil, mozzarella | F 12,00 / 22,00 / 32,00 € · B 12,00 / 24,00 / 34,00 € · SA 12,00 / 24,00 / 34,00 € | F, B, SA |
| Arancina à la viande | L’Atelier italien | Boules de riz, petits pois, sauce tomate, mozzarella, viande hachée | 13,80 € (trois dépliants) | F, B, SA |
<!-- /gen:intent-decouvrir -->

- La Carbo est une pizza à Forbach et une flamm à Betting et Saint-Avold : le site n’affiche que celle du secteur choisi.
- Côté pâtes : la sauce Rustico (+ 5 €), l’une des deux seules sauces dont la composition est imprimée.

### 4.3 « J’ai envie de quelque chose de généreux »

**Règle** : double pâte imprimée, ou six garnitures imprimées (le maximum pour une pizza) ; la flamm aux pommes de terre et à la raclette ; les escalopes, servies « accompagnées de pâtes fraîches et de salade ». « Généreux » décrit la composition, pas un poids : aucun grammage n’est connu.

<!-- gen:intent-genereux -->
| Produit | Maison | Composition imprimée | Prix | Dépliants |
|---|---|---|---|---|
| n° 35 Kansas | Les Signatures | Viande de bœuf hachée, double pâte, double mozzarella, moitié crème, moitié sauce tomate, oignons, emmental, épices, tomates | 11,00 € (trois dépliants) | F, B, SA |
| n° 34 Bacon | Les Signatures | Bacon, double pâte, double mozzarella, moitié crème, moitié sauce tomate, oignons, tomates | 11,00 € (trois dépliants) | F, B, SA |
| n° 17 Dynamite | Les Gourmandes | Salami, jambon, chorizo, merguez, champignons frais, olives | F 9,80 / 19,00 / 28,00 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | F, B, SA |
| n° 31 Texane | Les Intenses | Viande de bœuf hachée, poivrons, oignons, champignons frais, sauce barbecue, olives | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 25 Kebab | Les Intenses | Viande de kebab, crème fraîche, tomates, poivrons, oignons, olives | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 11 Quatre saisons | Les Classiques | Jambon, cœurs d’artichauts, champignons frais, asperges, poivrons, olives | F 9,50 / 19,00 / 26,00 € · B 9,50 / 19,00 / 27,00 € · SA 9,50 / 19,00 / 28,00 € | F, B, SA |
| n° 22 Saint-Tropez | Mer & Jardin | Anchois, basilic, tomates fraîches, oignons, cœurs d’artichauts, olives | F 9,80 / 19,00 / 28,00 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | F, B, SA |
| n° 9 Végétarienne | Mer & Jardin | Asperges, maïs, champignons frais, cœurs d’artichauts, poivrons, olives | F 9,50 / 19,00 / 26,00 € · B 9,50 / 19,00 / 27,00 € · SA 9,50 / 19,00 / 28,00 € | F, B, SA |
| Raclette | Les Flamms | Jambon fumé, pommes de terre, raclette, oignons, mozzarella | F 10,50 / 19,00 / 26,00 € · B 10,50 / 21,00 / 29,50 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| Escalope panée | L’Atelier italien | Escalope de poulet panée | 12,90 € (trois dépliants) | F, B, SA |
<!-- /gen:intent-genereux -->

- Les quatre premières lignes sont montrées d’abord ; les autres derrière « voir la suite ».
- Un bouton « En 40x60 cm, à partager » filtre les recettes qui existent dans ce format. Les n° 34 et 35 en sortent : elles n’existent qu’en 29 cm.
- Aucun nombre de parts ni de personnes : rien n’est imprimé pour les pizzas.

### 4.4 « J’ai envie de relever le goût »

**Règle** : un assaisonnement nommé dans la composition (huile piquante, base poivrée, moutarde, épices, sauce barbecue, sauce andalouse), puis les charcuteries et viandes dont le nom annonce du caractère (chorizo, merguez, saucisse turque).

<!-- gen:intent-relever -->
| Produit | Maison | Composition imprimée | Prix | Dépliants |
|---|---|---|---|---|
| n° 3 Sicilienne | Mer & Jardin | Anchois, oignons, olives, huile piquante | F 9,50 / 19,00 / 26,00 € · B 9,50 / 19,00 / 27,00 € · SA 9,50 / 19,00 / 28,00 € | F, B, SA |
| n° 33 Poivre | Les Signatures | Viande hachée, base poivrée, beurre persillé, oignons | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 32 Dijonnaise | Les Intenses | Poulet, moutarde, oignons, tomates fraîches, basilic | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 35 Kansas | Les Signatures | Viande de bœuf hachée, double pâte, double mozzarella, moitié crème, moitié sauce tomate, oignons, emmental, épices, tomates | 11,00 € (trois dépliants) | F, B, SA |
| n° 31 Texane | Les Intenses | Viande de bœuf hachée, poivrons, oignons, champignons frais, sauce barbecue, olives | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 26 Poulet | Les Intenses | Blanc de poulet mariné, champignons frais, poivrons, olives, sauce andalouse | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
| n° 10 Chorizo | Les Gourmandes | Chorizo, champignons frais, olives | F 9,50 / 19,00 / 26,00 € · B 9,50 / 19,00 / 27,00 € · SA 9,50 / 19,00 / 28,00 € | F, B, SA |
| n° 17 Dynamite | Les Gourmandes | Salami, jambon, chorizo, merguez, champignons frais, olives | F 9,80 / 19,00 / 28,00 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | F, B, SA |
| n° 21 Orientale | Les Intenses | Merguez, poivrons, champignons frais, olives | F 9,80 / 19,00 / 28,00 € · B 9,80 / 19,50 / 28,50 € · SA 9,80 / 19,50 / 28,50 € | F, B, SA |
| n° 27 Sucuk | Les Intenses | Saucisse turque, poivrons, champignons frais, olives | F absent · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | B, SA seulement |
<!-- /gen:intent-relever -->

**Limites à respecter**

- Le mot « piquant » n’est utilisé que là où le dépliant imprime le pictogramme piment : la n° 3 Sicilienne à Forbach, et la sauce Arrabbiata des pâtes sur les trois dépliants.
- À Betting et Saint-Avold, la Sicilienne est imprimée sans huile piquante ni piment : elle sort de cette liste dans ces deux secteurs.
- Les « épices » de la Kansas ne sont imprimées qu’à Forbach : même traitement.
- Pour le chorizo, la merguez et la saucisse turque, le site écrit le nom de l’ingrédient et rien d’autre.
- Côté pâtes : la sauce Arrabbiata (+ 1 €).

### 4.5 « J’ai envie de composer mon carré »

**Règle** : les produits que le client compose réellement.

<!-- gen:intent-composer -->
| Produit | Maison | Composition imprimée | Prix | Dépliants |
|---|---|---|---|---|
| n° 29 Spéciale | Composer mon carré | 4 ingrédients au choix | F 10,50 / 19,50 / 29,00 € · B 10,50 / 21,00 / 30,00 € · SA 10,50 / 21,00 / 29,50 € | F, B, SA |
<!-- /gen:intent-composer -->

- Depuis cette intention : la n° 29 guidée, puis « Ajouter à une recette existante » (suppléments, calzone, double pâte) et « Composer des pâtes fraîches ».
- La liste des ingrédients admis pour la n° 29 n’est pas imprimée : question ouverte au propriétaire.

### 4.6 Ce que les intentions ne sont pas

- Ce ne sont pas des contraintes alimentaires. « Sans viande ni poisson (d’après la composition) » et l’étoile halal du dépliant sont des **filtres**, disponibles dans « Toute la carte » et dans chaque maison.
- L’étoile halal n’est affichée que là où elle est imprimée, secteur par secteur, jamais sur la salade O’Cadre, et seulement après la réponse du propriétaire sur les écarts entre dépliants.

---

## 5. Six personas, six parcours

**Convention de comptage**

- Le compte commence sur la page de la carte, secteur déjà choisi. Au premier passage, ajouter 1 tap pour le secteur.
- Il s’arrête quand le produit est dans le ticket.
- La fin du parcours (créneau, coordonnées, ticket, appel) est celle du site actuel. Elle s’ajoute à tous les parcours et n’est pas redessinée ici.
- Sur une fiche, la taille 29 cm est présélectionnée : la plus petite, pour ne pousser personne vers le haut.

| Persona | Besoin | Chemin le plus court | Taps |
|---|---|---|---|
| 1. L’habitué | « La 17 en 40, comme d’habitude » | N°, saisie, taille, ajouter | 3 + une saisie |
| 2. Le parent | Une grande pièce pour la table | Intention, filtre 40x60, recette, ajouter | 4 |
| 3. Le curieux | « Qu’est-ce qu’ils font de spécial ? » | Fiche d’une Signature, ajouter | 2 |
| 4. Le pressé | Un prix et une valeur sûre, vite | Intention, recette, ajouter | 3 |
| 5. La contrainte | Sans viande ni poisson | Toute la carte, filtre, recette, ajouter | 4 |
| 6. Le compositeur | Sa propre pizza | Intention, quatre ingrédients, ajouter | 6 |

### 5.1 L’habitué : il connaît son numéro

1. Tap sur **N°** dans la barre fixe.
2. Saisie « 17 » au clavier numérique. La fiche de la n° 17 Dynamite s’ouvre.
3. Tap sur **40 cm**.
4. Tap sur **Ajouter**.

- Sans le champ : **Toute la carte**, défilement jusqu’au 17, tap sur la ligne, **40 cm**, **Ajouter**, soit 4 taps.
- Ce qu’il ne doit jamais subir : une intention obligatoire, un numéro introuvable, une recette renommée.
- Point de vigilance : le n° 27 n’est pas la même pizza selon le secteur. La fiche l’écrit.

### 5.2 Le parent : une commande pour la table

1. Tap sur **« quelque chose de généreux »**.
2. Tap sur **En 40x60 cm, à partager**.
3. Tap sur une recette. La fiche s’ouvre avec 40x60 cm sélectionné.
4. Tap sur **Ajouter**.

- Une suggestion suit : « Maxi soda 1,25 L ? » Un tap pour accepter, un tap pour refuser.
- Deux goûts à table : il ajoute une deuxième pizza. La pizza deux saveurs est un concept, absente du site.
- Ce qu’il ne doit pas lire : « pour 6 personnes » ou « plus économique ».

### 5.3 Le curieux : il ne connaît pas la maison

1. Les Signatures sont sur le premier écran. Tap sur **n° 30 O’Cadre**.
2. Tap sur **Ajouter**.

- S’il hésite : tap sur **« découvrir »**, qui ajoute aux Signatures des recettes singulières des autres maisons.
- La fiche lui donne la composition imprimée et, sur B et SA, la mention « pizza tiède ».
- L’image d’ambiance porte « Image de synthèse » et ne prétend pas montrer la n° 30.

### 5.4 Le pressé : une main, peu de temps

1. Tap sur **« un classique »**. Quatre produits, prix visibles.
2. Tap sur **n° 2 Reine**.
3. Tap sur **Ajouter**.

- Il voit un prix sans aucun tap : les Signatures du premier écran portent les leurs.
- Les suggestions d’accompagnement ne bloquent rien : elles s’affichent sous la confirmation, sans fenêtre à fermer.

### 5.5 La contrainte : sans viande ni poisson

1. Tap sur **Toute la carte**.
2. Tap sur le filtre **Sans viande ni poisson (d’après la composition)**. Trois produits restent : n° 4, n° 9, salade fraîcheur.
3. Tap sur **n° 9 Végétarienne**.
4. Tap sur **Ajouter**.

- Le filtre est honnête sur sa portée : il ne dit rien des allergènes ni du mode de préparation.
- Les pâtes ne sont pas dans le filtre : neuf sauces sur onze n’ont pas de composition imprimée. Le site l’écrit et renvoie au restaurant.
- Même mécanique pour l’étoile halal, une fois les marques confirmées par le propriétaire.

### 5.6 Le compositeur : sa propre pizza

1. Tap sur **« composer mon carré »**. La fiche de la n° 29 s’ouvre, 29 cm sélectionné, prix affiché.
2. à 5. Quatre taps pour quatre ingrédients. Un compteur indique « 2 sur 4 ».
6. Tap sur **Ajouter**.

- Pour une autre taille : 1 tap de plus.
- Le prix ne bouge pas pendant le choix : c’est celui de la n° 29 pour la taille et le secteur.
- Le ticket écrit la commande en une ligne lisible à voix haute.
- Variante : partir d’une recette existante et ajouter un supplément, soit fiche, **Supplément**, catégorie, **Ajouter** : 4 taps.

---

## 6. Règles d’interface qui en découlent

- Cibles tactiles d’au moins 44 px ; focus visible ; rien qui ne s’obtienne qu’au survol.
- Pas de carrousel sans fin : les listes d’intention sont finies et comptées (« 4 sur 10 »).
- Les filtres actifs sont affichés en clair et s’annulent d’un tap.
- Une liste vide s’explique : « La Carbo n’est pas en pizza sur la carte de Betting : elle existe en flamm. »
- Avec `prefers-reduced-motion`, aucune transition n’est nécessaire pour lire ou commander.
- Sans JavaScript : la page affiche « Toute la carte », maison par maison, avec les prix des trois secteurs ou un lien par secteur. Les intentions deviennent des ancres vers les maisons.

## 7. À vérifier une fois construit

- Les nombres de taps de chaque parcours, au téléphone, de 320 px à 430 px de large.
- La lisibilité des trois prix par fiche à 320 px sans débordement.
- Le comportement du champ **N°** pour 27 (deux produits selon le secteur), 34 et 35 (une seule taille), et un numéro inexistant.
- Que chaque produit du catalogue est atteignable depuis « Toute la carte » dans chaque secteur où il existe.

### État de ces vérifications au 4 décembre 2026

Faites par script, dans Chromium seulement (`../tests/fumee-carte.js`, `../tests/fumee-retouches.js`) :

- Taps de chaque parcours : mesurés à 390 × 844 sur les trois cartes. Pas re-mesurés aux autres largeurs ; l’absence de débordement horizontal et de cible de moins de 44 px est contrôlée à 320, 360, 390, 768, 1024, 1440 et 1920 px.
- Champ N° : 27 (Carbo à Forbach, Sucuk à Betting et Saint-Avold), 35 (une seule taille), 0 et 36 (message) : contrôlés.
- Chaque produit disponible a sa ligne dans « Toute la carte » de son secteur, aucun produit indisponible n’est affiché, chaque prix affiché est celui de `menu.json` : contrôlés sur les trois cartes.
- Sans JavaScript et en mouvement réduit : la carte entière reste lisible avec ses prix : contrôlé.

Pas faites : aucun essai sur un vrai téléphone, dans Safari ou Firefox, ni avec un lecteur d’écran ; aucun essai avec des clients. Les six personas restent des hypothèses.

