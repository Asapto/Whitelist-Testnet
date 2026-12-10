# Prompts pour les cinq visuels à générer (ChatGPT)

> **Images reçues le 10 décembre 2026.** Le propriétaire a envoyé cinq images (`reponses-proprietaire.json`,
> message-c2, un fichier sans texte) ; d'après son message précédent, il les a générées avec ces prompts
> (lecture : l'envoi ne le dit pas). Reçues en 1254 × 1254 pixels, elles sont publiées réduites à
> 768 × 768 pixels, sans recadrage : `sucuk.jpg` et `pizza-nutella.jpg`
> dans `web/assets/img/plats/forbach/` (copiées à l'identique à Freyming), `flamm-carbo.jpg`,
> `salade-parisienne.jpg` et `lambrusco.jpg` dans `web/assets/img/plats/freyming/`. Les prompts
> ci-dessous sont conservés tels qu'ils ont été donnés.

Demandés par le propriétaire le 10 décembre 2026 (« donne moi le prompt pour chatgpt je vais les
générer »). Les compositions sont celles de la carte (`web/assets/data/menu.json` et
`menu-autres.json`) ; rien n'est ajouté. Les images restent légendées « visuel d'illustration ».

Format attendu : image carrée (1024 × 1024 ou plus), sans texte, sans logo, sans mains, sans couverts.

Conseil : joindre à ChatGPT une image existante de la même famille comme modèle de style
(`web/assets/img/plats/freyming/orientale.jpg` pour les pizzas, `flamm-forestiere.jpg` pour la flamm,
`salade-vosgienne.jpg` pour la salade, `vin-rouge.jpg` pour la bouteille).

## 1. Pizza n° 27 Sucuk (Forbach et Freyming) → `sucuk.jpg`

> Photo culinaire photoréaliste, vue du dessus à la verticale, image carrée. Une pizza carrée à pâte
> fine, bords légèrement dorés et irréguliers, posée sur une ardoise noire carrée, elle-même sur un
> plan de travail en ardoise gris anthracite. Garniture : sauce tomate, fromage fondu doré, rondelles
> de sucuk (saucisse turque de bœuf, rouge sombre, épicée), lanières de poivrons rouges et verts,
> champignons de Paris frais émincés, olives noires entières. Garniture répartie jusqu'aux bords.
> Lumière de studio douce venant du haut à gauche, ombres légères, couleurs naturelles et
> appétissantes. La pizza remplit presque tout le cadre. Aucun texte, aucun logo, aucune main, aucun
> couvert, aucun autre objet.

## 2. Flamm Carbo (Freyming) → `flamm-carbo.jpg`

> Photo culinaire photoréaliste, vue du dessus à la verticale, image carrée. Une tarte flambée
> (flammekueche) carrée à pâte très fine et croustillante, bords dorés irréguliers, posée sur une
> ardoise noire carrée, sur un plan de travail en ardoise gris anthracite. Garniture : sauce carbonara
> crémeuse de couleur ivoire avec petits lardons, parmesan fondu et copeaux de parmesan, un œuf au
> centre au jaune encore coulant. Pas de sauce tomate. Lumière de studio douce venant du haut à
> gauche, ombres légères, couleurs naturelles. La tarte remplit presque tout le cadre. Aucun texte,
> aucun logo, aucune main, aucun couvert, aucun autre objet.

À vérifier avant de générer : la carte imprime seulement « Base sauce carbonara, parmesan, œuf ».
Les lardons font partie d'une sauce carbonara habituelle ; si la vôtre n'en a pas, retirez
« avec petits lardons » du prompt.

## 3. Salade Parisienne (Freyming) → `salade-parisienne.jpg`

> Photo culinaire photoréaliste, vue du dessus à la verticale, image carrée. Une salade composée
> servie dans un bol rond noir mat, posé sur un plan de travail en ardoise gris anthracite.
> Ingrédients bien visibles : salade verte fraîche, quartiers de tomate, lanières de jambon blanc,
> œuf dur coupé en quartiers, dés d'emmental, olives noires. Pas de sauce visible, pas de croûtons.
> Lumière de studio douce venant du haut à gauche, ombres légères, couleurs fraîches et naturelles.
> Le bol est centré et remplit presque tout le cadre. Aucun texte, aucun logo, aucune main, aucun
> couvert, aucun autre objet.

## 4. Lambrusco 75 cl (Freyming) → `lambrusco.jpg`

> Photo produit photoréaliste, image carrée, vue de face à hauteur de bouteille. Une bouteille de
> vin rouge pétillant de 75 cl en verre sombre, bouchon de type mousseux avec coiffe en aluminium
> rouge foncé, étiquette entièrement blanche et vierge, sans aucune inscription. La bouteille est
> debout, centrée, sur un plan de travail en ardoise gris anthracite, devant un mur en ardoise
> sombre. Rayon de lumière doux en diagonale sur le mur, venant du haut à gauche, léger reflet sur
> le verre. Aucun texte, aucune marque, aucun logo, aucun verre, aucun autre objet.

## 5. Pizza Nutella, carrée (Forbach et Freyming) → `pizza-nutella.jpg`

Remplace le visuel actuel, qui montre une pizza ronde. Le site légende l'image « Exemple : Nutella,
crème dessert et banane ».

> Photo culinaire photoréaliste, vue du dessus à la verticale, image carrée. Une pizza dessert
> carrée à pâte fine, bords dorés et légèrement irréguliers, posée sur une ardoise noire carrée, sur
> un plan de travail en ardoise gris anthracite. Garniture : couche de crème dessert claire, pâte à
> tartiner chocolat-noisette étalée en larges filets brillants, rondelles de banane fraîche
> réparties régulièrement jusqu'aux bords. Pas de fromage, pas de sauce tomate, pas de sucre glace,
> pas de noisettes. Lumière de studio douce venant du haut à gauche, ombres légères, couleurs
> chaudes et naturelles. La pizza remplit presque tout le cadre. Aucun texte, aucun logo, aucun pot,
> aucune main, aucun couvert, aucun autre objet.

## Après génération

Envoyez les cinq images dans la conversation, nommées comme ci-dessus. Elles seront recadrées en
carré, converties en JPEG et branchées sur la carte par les outils (`tools/`), pas à la main.
