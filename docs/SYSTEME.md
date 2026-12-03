# O'Cadre v6 « Le Fil » : le système

Référence de travail pour qui reprend le site. Tout vit dans **une feuille**, `assets/css/ocadre.css`
(treize sections numérotées, sommaire en tête de fichier), et trois scripts : `main.js` (structure),
`fx.js` (mouvement, facultatif), `order.js` (commande). Aucun build, aucune bibliothèque.

Ce dossier `docs/` n'est pas à publier (voir `README.md`).

## 1. Parti pris

- Un sol **vert-noir « basilic »** (`#06241d`) et des pages blanches ; **un seul accent**, la tomate, de la
  famille du rouge du logo.
- Texte en bas de casse, graisse 400 à 500, approche serrée. Les capitales sont réservées à Geist Mono
  11 px, espacées : étiquettes numérotées, boutons, puces.
- La technique comme image : chaque rendu 3D chaud existe aussi en **fil de fer** ; au défilement, l'un
  se fond dans l'autre. Des étiquettes à trait de rappel nomment ce qu'on voit.
- Des découpes : coutures de section à encoche, cartes vertes à onglet, images à cran.
- Petits boutons rectangulaires (rayon 6 px). Aucune pilule.

## 2. Jetons (section 1 de la feuille)

### Couleurs

| Jeton | Valeur | Emploi | Contraste mesuré (WCAG 2.1) |
|---|---|---|---|
| `--basilic-950` | `#041a15` | barre du bas, ombres | |
| `--basilic-900` | `#06241d` | encre sur clair, sol sombre | 16,4 sur blanc ; 14,2 sur `--gris-100` |
| `--basilic-800` | `#0e3329` | carte posée sur le sol sombre | blanc 13,8 |
| `--basilic-700` | `#1f4a3f` | bouton sombre | blanc 9,9 |
| `--nuit` | `#020d0b` | champ de la grande phrase, scènes filaires | |
| `--sauge-600` | `#566863` | texte secondaire sur clair | 5,9 sur blanc ; 5,1 sur `--gris-100` |
| `--sauge-400` | `#8fa39c` | tertiaire sur sombre | 6,2 sur 900 ; 5,2 sur 800 |
| `--sauge-300` | `#a9bab4` | secondaire sur sombre | 8,1 sur 900 ; 6,8 sur 800 |
| `--gris-050` / `-100` / `-200` | `#f4f4f4` / `#eee` / `#ddd` | section grise, carte grise, bouton gris | encre 14,9 / 14,2 / 12,1 |
| `--gris-300` | `#c2c2c2` | mots pas encore allumés (état transitoire, jamais un texte au repos) | |
| `--tomate-400` | `#ff6a5c` | accent sur sombre | 5,8 sur 900 ; 4,9 sur 800 |
| `--tomate-500` | `#d91f17` | aplat du bouton, accent sur blanc | 5,05 dans les deux sens |
| `--tomate-600` | `#c41a13` | survol de l'aplat, accent sur gris | blanc 6,0 ; 5,2 sur `--gris-100` |
| `--ouvert` / `--ouvert-clair` | `#3fd07f` / `#0f7140` | état « ouvert » sur sombre / sur clair | 8,2 / 5,2 sur `--gris-100` |

Les contrastes sont calculés sur les aplats. Sur les rendus (texte posé sur une image), ils sont calculés
sur le pire pixel estimé après assombrissement, pas échantillonnés image par image.

### Contextes

Un composant ne lit jamais une couleur brute : il lit dix jetons de contexte, posés par son conteneur.

`--c-fond` `--c-texte` `--c-texte-2` `--c-filet` `--c-plus` `--c-accent` `--c-pale` `--c-focus`
`--c-ouvert` `--c-champ`

- clair : `body.v6`, `.bloc--gris`, `.casier` ;
- sombre : `.bloc--sombre`, `.bloc--nuit`, `.verte`, `.parole`, `.note`, `.capsule`, `.menu`, `.pied`,
  `.barre`, `.ctx-sombre`.

Poser un composant dans un autre contexte suffit à le recolorer.

### Typographie

Geist et Geist Mono (Google Fonts, une requête non bloquante ; polices de repli calées par `size-adjust`
pour que le texte ne saute pas à l'arrivée de la police).

| Jeton | Taille | Emploi |
|---|---|---|
| `--ts-phrase` | 34 px à 320, 84 px dès 1125 | la grande phrase de l'ouverture |
| `--ts-titre` | 30 px à 320, 69 px à 1440, 84 px à 1920 | h1, h2 |
| `--ts-sous` | 26 à 46 px | titre de second rang |
| `--ts-trait` | 22 à 34 px | paragraphe d'un trait, citation |
| `--ts-carte` | 20 à 23 px | titre de carte |
| `--ts-corps` / `--ts-petit` | 16 / 14 px | texte |
| `--ts-micro` | 12 px | mentions |
| `--ts-mono` | 11 px | étiquettes, boutons, puces (Geist Mono, capitales espacées) |

Titres : graisse 450, interligne 1,04, approche -0,035 em, `text-wrap: balance`. Un `<em>` dans un titre
prend la couleur d'accent, sans italique.

### Espace, rayons, mouvement

`--bord` (marge d'écran, 16 à 64 px), `--large` (largeur utile, 1360 à 1560 px), `--bloc` (haut et bas de
section, 72 à 160 px), `--cap-haut` / `--cap-h` (capsule), `--enc-h` / `--enc-l` (encoche des coutures),
`--cran` (cran des cartes) ; `--ray-btn` 6 px, `--ray-image` 10 px, `--ray-carte` 14 px ;
`--courbe` `cubic-bezier(0.16, 1, 0.3, 1)`, `--d-etat` 280 ms, `--d-pose` 900 ms.
`--entete-h` et `--barre-h` réservent la place de la capsule et de la barre du bas.

## 3. Composants

Chaque composant a son exemple de balisage en commentaire, au-dessus de ses règles.

| Section | Classes | Rôle |
|---|---|---|
| 0. Socle | `@layer socle` | remise à zéro ; seul calque, tout le reste passe devant |
| 3. Typographie | `.ts-phrase .ts-titre .ts-sous .ts-trait .ts-carte .mono .sur .doux6` | échelle et étiquettes |
| 4. Boutons, liens | `.btn` + `--accent --blanc --gris --sombre --bloc --lg --sm`, `.lien`, `.etat` | `.btn--primary` est l'alias qu'écrit `order.js` |
| 5. Mise en page | `.bloc` (+ contextes), `.boite`, `.tete`, `.enc-haut` / `.enc-bas`, `.quadri`, `.trame` | sections, coutures à encoche, grille |
| 6. Cartes | `.casier`, `.verte`, `.volet` (+ `.volet__etiq`), `.synthese`, `.parole` | carte grise, carte verte à onglet, image à cran et ses étiquettes, légende des rendus, citation |
| 7. Outils | `.puces` / `.puce`, `.champ`, `.curseur`, `.acc`, `.points` | filtres, formulaires, glissière, questions |
| 8. Structure | `.note`, `.capsule`, `.menu`, `.pied`, `.barre`, `.appels` | identiques sur les six pages |
| 9. Mouvement | `[data-rv]`, `[data-frappe]`, `[data-allume]`, `.paire` / `[data-fondu]`, `.scene`, `[data-poussiere]`, `.fumee` | voir plus bas |
| 10. Accessibilité | focus, mouvement réduit, couleurs forcées, impression | |
| 11. Accueil | préfixe `.acc-` | ouverture épinglée, traits, calcul carré / rond, planche, parole |
| 12. Commander, carte | `.item`, `.secteur`, `.stepper`, `.panier`, `.modal`, `.checkout`, `.ticket`, `.chap` | |
| 13. Avis, contact, mentions | préfixe `.pg-` | |

**Étiquette de rendu** (`.volet__etiq`) : `--x` et `--y` en pourcentage de l'image placent le point
exactement sur le détail ; `--haut` ou `--bas` choisit le côté du trait de rappel ; le texte est dans un
`<b>` (plaque sombre), décalable par `--dx`.

**Section 12** : dans `<main>` de `commander.html` et `carte.html`, une règle de spécificité nulle rend
à chaque élément sa valeur de navigateur, puis les défauts sont reposés. Ces deux pages partent donc
d'une page blanche ; c'est voulu, ne pas la retirer sans recontrôler chaque état de la commande
(essayé : la fiche d'un plat, le ticket et plusieurs coupes de ligne bougent).

## 4. Mouvement (`fx.js`)

Rien de ce qui suit n'est nécessaire pour lire le site : HTML et CSS donnent une page entière et
immobile. `fx.js` pose `html.fx` **après** une initialisation réussie ; le CSS ne masque et n'épingle
rien avant.

| Attribut | Effet |
|---|---|
| `[data-rv]` | reçoit `.is-in` en entrant à l'écran |
| `.scene[data-scene]` | scène épinglée ; `--p` va de 0 à 1 pendant sa traversée (hauteur : `--scene-h`) |
| `[data-fondu]` | paire d'images : `--fondu` 0 = rendu chaud, 1 = fil de fer |
| `[data-frappe]` | la grande phrase, lettre à lettre |
| `[data-allume]` | un paragraphe dont les mots s'allument |
| `[data-derive="0.1"]` | `--dy`, léger décalage vertical des découpes |
| `[data-poussiere]` | points lumineux sur `<canvas>`, suspendus hors écran, 30 images par seconde au plus |
| `[data-calcul]` | la glissière du carré et du rond (ce n'est pas du mouvement : elle tourne toujours) |

`data-de` et `data-a` bornent la part de progression qu'un élément utilise.

- **Mouvement réduit** : pas de scène épinglée, pas d'animation de lettres, tout est visible ; seul le
  calcul tourne.
- **Sans JavaScript** : page entière ; la glissière est remplacée par un exemple fixe, la commande par
  un renvoi vers la carte et le téléphone.
- **Écran très bas** (moins de 520 px de haut) : les scènes ne sont pas épinglées.

## 5. Règles

1. Un accent, la tomate. Aplat `--tomate-500` avec texte blanc ; texte d'accent par `--c-accent`.
2. Une photo du restaurant n'est **jamais affichée plus large que sa source** ; chaque `<img>` porte
   `width` et `height`.
3. Un rendu 3D en image principale porte la légende mono **« Image de synthèse »** (`.synthese`), et les
   mentions légales créditent les rendus. Les cartes de plats gardent les vraies photos.
4. `logo.png` n'est ni redessiné, ni recoloré, ni étiré.
5. Prix « indicatifs », frais de livraison « à confirmer », tant que `tarifs_valides` et
   `livraison_validee` sont à `false` dans `assets/data/menu.json` ; `sms_commande` reste à `false`.
6. Le site ne dit jamais qu'une commande est envoyée ou reçue : le client téléphone au restaurant avec
   son ticket.
7. Les avis clients sont cités mot pour mot.
8. Cibles tactiles de 44 px au téléphone, focus visible, aucun défilement horizontal de 320 à 1920 px,
   un seul `h1` par page.
9. `order.js` : ne pas renommer les `id`, les clés de stockage ni les champs de `menu.json`.

## 6. Les rendus 3D

Illustrations de synthèse faites pour le site avec Blender 5.3 (Cycles, processeur), entièrement
procédurales : aucun modèle, texture ni HDRI téléchargé. Inventaire, alignement des paires et limites
connues : `docs/RENDUS.md`.

### Scripts (`docs/blender/`)

| Fichier | Rôle |
|---|---|
| `lib.py` | modèles et matériaux : pizza carrée, pelle, tomate, basilic, olive, champignon, poivron, mozzarella, oignon, piment |
| `render.py` | scènes, caméras, lumière, passes ; écrit des PNG bruts dans `docs/blender/renders/` |
| `post.py` | vignette, halo du fil de fer, détourage et ombre des découpes, export WebP dans `docs/blender/sortie/` |
| `batch1.sh`, `batch2.sh`, `batch3.sh` | les lots tels qu'ils ont été lancés |

### Refaire un rendu

Il faut Python 3 avec le module `bpy` (Blender 5.x), `numpy` et `Pillow`.

```
cd docs/blender
python3 render.py <plan> <beauty|wire> <pourcentage> <échantillons> [suffixe]
```

- plans : `hero` (1920 × 1080), `hero-m` (1080 × 1620, portrait, rendu à part), `dessus` (1400 × 1400),
  `ing:<nom>` (découpe sur fond transparent : tomate, basilic, olive, champignon, poivron, mozzarella,
  oignon, piment) ;
- `beauty` = rendu chaud, `wire` = fil de fer, même caméra : les deux passes se superposent ;
- réglages employés : scènes `beauty 100 160` et `wire 100 48` ; découpes `beauty 100 96`, plus une
  passe `_matte` à 12 échantillons (`NOCATCH=1`) qui sert au détourage, et `wire 100 32` ;
- `SAVE_BLEND=1` enregistre aussi le fichier `.blend` de la passe.

Puis `python3 post.py` produit les WebP dans `docs/blender/sortie/`. Comparer avec `assets/img/3d/`,
puis copier à la main les fichiers voulus (mêmes noms, mêmes dimensions : les pages portent
`width` / `height`).

Compter plusieurs minutes par passe de scène sur quatre cœurs. Les scripts ont été copiés ici depuis le
dossier de travail avec leurs chemins de sortie adaptés ; ils n'ont **pas été relancés depuis cet
emplacement**.

### Images en service

`hero-jour`, `hero-fil` (et `-m` pour les écrans plus hauts que 4:5), `dessus-jour`, `dessus-fil`,
`tomate`, `tomate-fil`, `basilic`, `basilic-fil`, `olive`, `champignon`, `oignon`. Les découpes
`poivron`, `mozzarella`, `piment` et `champignon-fil` ont été rendues puis retirées du site (aucune page
ne les emploie) ; les scripts savent les refaire.

## 7. Contrôles

- Aperçu : `python3 -m http.server 8831 --bind 127.0.0.1` depuis la racine du site.
- Avant de livrer une modification : les six pages à 320, 390, 768, 1440 et 1920 px ; console sans
  erreur ; parcours de commande complet (secteur, carte, fiche, panier, coordonnées, erreur, ticket,
  retour) ; mouvement réduit ; JavaScript coupé.
