# Images de synthèse O'Cadre v6 — manifeste

> **Mise à jour.** Les images en service dans `assets/img/3d/` ne sont plus les rendus Blender décrits plus bas.
> Le propriétaire a fourni des images photoréalistes générées avec ChatGPT : `hero-jour` et `hero-fil`
> (1536x1024, paire alignée), `hero-jour-m` (1024x1536), `dessus-jour` (1254x1254) et les découpes `tomate`,
> `basilic`, `olive`, `champignon`, `oignon` (ramenées à 900x900). Il a ensuite fourni les fils de fer `hero-fil-m` (ramené à l'échelle de la
> photo portrait : hauteur x 0,84, décalage de 254 px) et `dessus-fil` (garnitures différentes de la photo, contour
> aligné). Deux fichiers restent dérivés des photos par détection de contours (script hors dépôt, OpenCV) :
> `tomate-fil` et `basilic-fil`. La légende « Image de synthèse » reste obligatoire.
> Le tableau ci-dessous décrit les anciens rendus Blender, que `docs/blender/` sait refaire.


Illustrations de synthèse faites pour le site avec Blender 5.3 (Cycles, CPU), entièrement procédurales : aucun modèle, texture ou HDRI téléchargé. Ce ne sont pas des photographies des plats du restaurant : légende « Image de synthèse » obligatoire quand l'une d'elles est une image principale.

Sources : `docs/blender/` (lib.py = modèles et matériaux, render.py = scènes et passes, post.py = export). Marche à suivre : `docs/SYSTEME.md`, section 6.

Sur les 17 fichiers rendus, 13 sont en service dans `assets/img/3d/`. Quatre découpes ont été retirées du site parce qu'aucune page ne les emploie : champignon-fil, poivron, mozzarella, piment (marquées « retirée » ci-dessous ; les scripts savent les refaire).

## Fichiers rendus

| Fichier | Pixels | Poids | Alpha | Contenu |
|---|---|---|---|---|
| hero-jour.webp | 1920x1080 | 119 Ko | non | Scène principale, vue 3/4 basse : pizza carrée (sauce tomate, mozzarella fondue, basilic, rondelles d'olive, lamelles de champignon) sur une pelle en bois, table sombre, soleil rasant chaud venant de l'arrière-gauche, faible profondeur de champ. Autour : tomates, champignons, olives, basilic, piment, mozzarella, poivron jaune, oignon rouge. Haut de l'image sombre (place pour la navigation). |
| hero-fil.webp | 1920x1080 | 272 Ko | non | Même scène, même caméra, en fil de fer émissif : lignes pâles (pizza atténuée), lignes rouges pour tomates, piment et feuilles de basilic de la pizza, petits points lumineux, grille de sol très discrète, léger halo ajouté en post. |
| hero-jour-m.webp | 1080x1620 | 102 Ko | non | Même scène pour téléphone, portrait, caméra plus haute et plus reculée (rendu à part, pas un recadrage). |
| hero-fil-m.webp | 1080x1620 | 172 Ko | non | Passe fil de fer de la version portrait, même caméra que hero-jour-m. |
| dessus-jour.webp | 1400x1400 | 150 Ko | non | Pizza carrée vue du dessus, bien d'aplomb, sur la pelle ; ingrédients aux bords du cadre (certains coupés par le cadre, voulu). |
| dessus-fil.webp | 1400x1400 | 248 Ko | non | Même cadrage en fil de fer. |
| tomate.webp | 900x900 | 51 Ko | oui | Deux tomates avec calice. |
| tomate-fil.webp | 900x900 | 88 Ko | oui | Fil de fer rouge des deux tomates, fond transparent, halo inclus dans l'alpha. |
| basilic.webp | 900x900 | 48 Ko | oui | Tête de basilic, six feuilles. |
| basilic-fil.webp | 900x900 | 80 Ko | oui | Fil de fer rouge du basilic, fond transparent. |
| olive.webp | 900x900 | 51 Ko | oui | Deux olives noires, une verte, une feuille d'olivier. |
| champignon.webp | 900x900 | 46 Ko | oui | Deux champignons de Paris, un debout, un couché. |
| champignon-fil.webp (retirée) | 900x900 | 81 Ko | oui | Fil de fer rouge des champignons, fond transparent. |
| poivron.webp (retirée) | 900x900 | 51 Ko | oui | Un poivron jaune debout, un rouge couché. |
| mozzarella.webp (retirée) | 900x900 | 43 Ko | oui | Une boule de mozzarella, deux tranches, une feuille de basilic. |
| oignon.webp | 900x900 | 60 Ko | oui | Un oignon rouge et deux rondelles. |
| piment.webp (retirée) | 900x900 | 30 Ko | oui | Deux piments rouges. |

## Alignement des paires

- hero-jour / hero-fil, hero-jour-m / hero-fil-m, dessus-jour / dessus-fil : même scène, même caméra, même résolution ; les deux passes se superposent (vérifié à l'œil par fusion des deux images du héros ; par construction pour les autres). La passe jour a une profondeur de champ, la passe fil est nette partout : les objets flous du jour ont donc un contour plus large que leur fil.
- Écarts connus de silhouette, de l'ordre de 1 à 3 px : le fil montre la cage à un niveau de subdivision inférieur au rendu jour (cage quads propre), et les feuilles / le fond de pizza y sont sans épaisseur.
- tomate, basilic, champignon et leur -fil : même caméra, même recadrage et même échelle (transformation enregistrée par post.py dans renders/ing_*_fit.json). Superposition vérifiée à l'œil sur tomate.

## Couleurs utiles au site

- Fond des passes fil de scène : aplat sRGB #03120e (rgb 3,18,14), sans vignette ; seul le halo des lignes le dépasse. Plus sombre que le fond « basilic-noir » du site (#06241d) : prévoir un fondu ou un masque aux bords si l'image n'est pas en pleine page.
- Lignes pâles : environ #cdf2e0 ; lignes d'accent : rouge-orangé vif, environ #ff4a2a à l'écran (émission linéaire 1.0, 0.07, 0.03). Ce n'est pas le rouge exact du logo (famille #a00000 à #f01010) ; il est plus clair pour rester lisible en trait fin sur fond sombre.
- Passes jour : haut de cadre et bords sombres (vignette en post), dominante brun chaud.

## Découpes d'ingrédients

- 900x900, fond transparent, ombre de contact douce incluse dans l'alpha (noir, opacité réduite à 55 %) : visible sur fond clair, presque invisible sur fond sombre.
- Lumière identique pour toutes : principale en haut à gauche et en arrière, appoint froid de face. Vue plongeante à 38°.
- Taille de l'objet dans le cadre (hors ombre) : 78 à 80 % ; poivron 70 % (l'ombre devait tenir dans le cadre).
- Aucune image n'a été agrandie : rendus à 1200 px puis réduits (facteur 0,67 à 0,89).

## Stylisation assumée

- Les découpes d'ingrédients sont volontairement des illustrations 3D nettes et brillantes (peau lisse, reflets francs), pas du photoréalisme. Tomates, poivrons et piments ont un aspect « verni » ; le poivron a une forme simplifiée (lobes peu marqués), le rouge couché peut évoquer une grosse tomate allongée.
- Olives, champignons, oignon et vue de dessus de la pizza sont les plus crédibles. La scène du héros est crédible à taille web ; en zoom, les flaques de mozzarella restent lisses et les lamelles de champignon de la pizza sont simplifiées.
- Les lamelles de champignon de la pizza sont plus claires dans dessus-jour que dans hero-jour (matériau assombri entre les deux rendus ; dessus-jour n'a pas été relancé).
