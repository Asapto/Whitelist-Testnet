# O'Cadre : refonte du site ocadre.com

Site statique en HTML, CSS et JavaScript (aucune dépendance, aucun build) des restaurants pizzerias
**O'Cadre** : Forbach, Freyming-Merlebach (Betting), Saint-Avold.

## Direction artistique (v5 « Le Carré »)

Le propriétaire a demandé le même site, avec le langage visuel d'un site de référence qu'il aime. La v5 en est
une **adaptation**, pas une copie : aucun code, texte, image, police ni fichier n'en vient.

**Ce qui est repris, comme principes**

- un sol presque noir légèrement teinté et UN seul accent vif ;
- des titres en capitales grotesques serrées, dont les mots-clés passent en sérif de titrage dans l'accent ;
- des micro-légendes en capitales espacées ;
- un en-tête fixe réduit au logo et à un bouton, la navigation dans un menu plein écran et dans le pied ;
- un manifeste centré, puis une dispersion de petites photos légendées, à des profondeurs différentes ;
- des cartes à contour fin dont un coin est coupé par un onglet qui porte l'étiquette ;
- des coutures de section courbes ;
- un fond de lignes de contour ;
- un pied fait d'une grande carte à onglet posée dans un cadre de la couleur d'accent ;
- un court écran de chargement, des révélations au défilement, une rangée de mots qui défile.

**Ce qui est à O'Cadre**

- l'accent est **le rouge du logo** ; le sol est teinté brun-rouge, le texte est crème ;
- la géométrie est **le carré** : les contours sont des carrés concentriques, l'objet du site est la carrée vue de
  dessus (une vraie photo de 380 px, jamais agrandie), et la scène « +27 % » montre le rond inscrit dans le carré ;
- les polices : Mona Sans et Playfair Display (Google Fonts, une requête non bloquante) ;
- tous les textes, repris de la version précédente : rien n'a été ajouté sur l'histoire, les produits ou les prix ;
- la commande en ligne, inchangée dans son fonctionnement, et la barre de commande fixe sur téléphone.

**L'accueil, dans l'ordre** : le mot « carrée » et la carrée ; le manifeste ; la dispersion de photos ; « +27 % de
surface » (seul écran épinglé, sur ordinateur) ; la carte en huit cartes à encoche ; la commande par secteur ;
« Depuis 2008 », les restaurants et les avis ; le pied. Hauteur mesurée : 7 805 px à 1440 × 900 (8,7 écrans),
7 805 px à 390 × 844 (9,2 écrans).

**Les pages intérieures** s'ouvrent toutes de la même façon : micro-étiquette, un h1 à deux voix à la même taille
(`--fs-ouvre`), le même bord gauche, et un objet (la carrée, le choix du secteur, 4,8/5, les deux numéros).

Le détail (jetons, composants, règles) est dans [`docs/SYSTEME.md`](docs/SYSTEME.md).

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Accueil : ouverture, manifeste, photos, +27 %, carte, commande par secteur, depuis 2008 et restaurants, avis |
| `commander.html` | Commande sans inscription : secteur, carte avec options, panier, créneau, coordonnées, ticket à annoncer par téléphone |
| `carte.html` | La carte par famille, en lecture seule (mêmes données que la commande) |
| `avis.html` | Note moyenne, treize avis repris mot pour mot, formulaire d'avis |
| `contact.html` | Demande de devis, horaires, trois secteurs, deux plans |
| `mentions-legales.html` | Mentions légales, hébergeur, droits d'auteur, confidentialité |

## Structure

```
assets/
  css/ocadre.css   # LA feuille du site (une seule) : jetons, base, typographie, contrôles, mise en page, objets,
                   # structure, mouvement, accessibilité, puis accueil (10), commande et carte (11), pages (12)
  js/main.js       # menu, plaque du logo, bouton inversé sur le pied, statut ouvert/fermé (heure de Paris, jours
                   # fériés), choix du numéro à appeler, formulaires, note « données », année
  js/fx.js         # âge calculé et frise, révélations, parallaxe, contours carrés, manifeste, scène +27 %
                   # (facultatif : sans lui tout reste lisible et immobile)
  js/order.js      # commande (secteur, carte, options, panier, créneaux, ticket) et carte en lecture seule
  data/menu.json   # carte, prix, options, secteurs, horaires, réglages de commande
  img/logo.png     # le logo : jamais redessiné, recoloré ni déformé
  img/cadres/      # tirages à leur taille native (carrée vue de dessus, familles de la carte, lieux)
  img/hero.jpg (image de partage), favicon-32.png, apple-touch-icon.png
docs/SYSTEME.md    # le système de design
```

`carte.html` n'a pas sa propre liste de plats : chaque chapitre porte `data-carte-cats="pizzas,flamms"` et
`order.js` y écrit les lignes de `menu.json`, sans prix ni bouton. Dans `menu.json`, `image_largeur` donne la
largeur native de la photo d'une famille : elle n'est jamais affichée plus grande.

## Règles par appareil

- De 320 à 1920 px, aucun défilement horizontal. Le menu plein écran existe à toutes les largeurs ; la barre de
  commande fixe vit sous 900 px, où le bouton de l'en-tête devient une plaque sombre (un seul aplat rouge).
- Téléphone : cibles tactiles de 44 px au moins ; le bouton rouge est dans la barre fixe ; le bouton d'appel
  ouvre le choix entre les deux numéros ; le pied est compact (numéros, horaires, liens).
- La scène « +27 % » n'est épinglée que sur ordinateur ; son chiffre vaut toujours 27 à l'arrêt.
- Sans JavaScript, script bloqué ou mouvement réduit : chaque page est dans son état final. Sans JavaScript,
  la commande et les formulaires renvoient vers les deux numéros de téléphone ; sur téléphone, un lien
  « Menu » mène aux liens du pied.
- Contraste AA, focus visible partout (les champs ont un filet intérieur et un contour), couleurs forcées prises
  en charge (le logo garde une plaque sombre).
- Heures : le site raisonne à l'heure de Paris, quelle que soit l'horloge de l'appareil.

## Règle des photos

Une photo n'est jamais affichée plus large que sa source. Les photos du site d'origine sont petites : elles sont
donc montrées en petits tirages légendés, à leur taille native ou en dessous (quelques-uns en gris). Les textes
alternatifs décrivent ce qu'on voit, rien de plus.

## Commande en ligne

Tout est piloté par `assets/data/menu.json` :

- `secteurs` : restaurant, téléphone, horaires, et deux listes de travail (`codes_postaux`, `communes`) qui
  servent seulement à **proposer** un secteur quand le client tape son code postal ou sa commune. La page ne
  dit jamais qu'une adresse est livrée.
- `tarifs_valides` (`false`) : la carte et les prix sont **indicatifs**. La page l'écrit (« prix indicatifs,
  le restaurant confirme le total »). Mettre les vrais prix, puis passer à `true`.
- `livraison_validee` (`false`) : frais, minimum et seuil de gratuité sont des valeurs de travail. Tant que la
  clé vaut `false`, ils ne sont ni affichés ni appliqués : le panier dit « À confirmer ».
- `commande.sms_commande` (`false`) : les deux numéros sont des lignes fixes, rien ne prouve qu'elles lisent
  les SMS. La page propose donc l'appel (et la copie du ticket). Passer à `true` ajoute le bouton
  « Envoyer par SMS ».
- `commande.endpoint` : adresse d'un script serveur qui recevrait la commande en JSON (`POST`). Vide
  aujourd'hui : rien n'est envoyé par le site, le client annonce sa commande par téléphone et la page le dit
  (« elle n'est pas encore partie »).
- Saint-Avold a un champ `adresse` vide : aucune source ne donne d'adresse. La page écrit « secteur desservi »
  et, pour une commande à emporter, « lieu de retrait à confirmer ».
- Jours fériés : seul « ouvert le soir » est connu. Ces jours-là, la commande en ligne ne propose que le soir
  et renvoie au téléphone pour le midi.
- La carte de commande est une sélection (16 pizzas, 4 flamms) : la page le dit et rappelle que la carte
  complète compte 35 pizzas et 8 flamms.

Le panier et le secteur sont gardés dans le navigateur (`localStorage`) ; la dernière commande préparée reste
affichée si la page est rechargée (`sessionStorage`, trois heures au plus).

## Ce qui est affirmé, et d'où cela vient

Tout vient du site d'origine ou de l'arithmétique : implantés depuis 2008 (immatriculation du 14 février 2008,
âge calculé par `fx.js`, valeur de repli écrite dans le HTML) ; trois secteurs ; « Goûtez la différence » ;
pizzas carrées, exclusivité O'Cadre ; +27 % de surface à largeur égale ; élaboré sur place, fait maison,
produits frais ; 35 pizzas, 8 flamms, pâte fine ou épaisse ; pâtes fraîches, raviolis maison (lardons, saumon,
champignons), arancini, lasagnes, salades, desserts maison ; un cadre moderne et chaleureux ; sur place, à
emporter, livré ; horaires 11 h 30 – 14 h et 17 h 30 – 22 h, Forbach fermé le dimanche midi, Betting et
Saint-Avold fermés le samedi midi et le dimanche midi, ouvert les jours fériés le soir ; 42 avis, 4,8 sur 5,
35 notes maximales.

Les avis sont repris mot pour mot (seule la typographie est normalisée, les coupes sont marquées « … »).
Parmi les 42 avis du site d'origine, deux textes sont postés en double : la moyenne affichée est celle des 42.

Le site n'affirme rien sur le fondateur, l'origine du nom, la raison du carré, les fournisseurs, des prix ou
récompenses, des délais de préparation ou de livraison.

## Ce que les propriétaires doivent fournir

1. **Une photo nette d'une pizza carrée vue de dessus**, cadrée droit, de préférence une pizza au fromage bien
   lisible, d'au moins 1 200 px de côté. C'est l'image du premier écran : celle d'aujourd'hui ne fait que 380 px.
   Des photos nettes des plats et des salles seraient utiles au même titre.
2. **La vraie carte et les vrais prix** (les 35 pizzas, les 8 flamms, pâtes, raviolis, spécialités, salades,
   desserts, boissons, suppléments), puis `tarifs_valides: true`.
3. **Les conditions de livraison** : communes et codes postaux réellement livrés par chaque restaurant, frais,
   minimum, seuil de gratuité, puis `livraison_validee: true`.
4. **Les SMS** : l'un des numéros lit-il les SMS ? Sinon, un numéro de mobile ou une adresse de réception des
   commandes (`commande.endpoint`).
5. **Saint-Avold** : y a-t-il un point de retrait, à quelle adresse ? Ou la livraison seulement ?
6. **Les horaires à confirmer** : les midis des jours fériés ; les midis en semaine à Betting et Saint-Avold
   (le site d'origine ne donne que les fermetures du samedi midi et du dimanche midi).
7. **L'histoire** : qui a créé O'Cadre, pourquoi le carré, d'où vient le nom, ce qui a changé depuis 2008.
   Rien de cela n'est écrit aujourd'hui, faute de source.
8. **Les mentions légales** : le développeur et l'hébergeur cités sont ceux du site d'origine ; à mettre à jour
   si la nouvelle version est réalisée ou hébergée ailleurs. Confirmer aussi le texte de confidentialité
   (destinataires des données, durée de conservation).
9. **Un service d'envoi pour les deux formulaires** (voir ci-dessous).
10. **Une photo de flamm** : il n'en existe aucune, la carte « Flamms » de l'accueil porte donc un chiffre. Des
    photos nettes des plats et des lieux serviraient aussi la dispersion de l'accueil, faite de petits tirages.
11. **Le nom de la quatrième étape de la commande** : « Envoi » aujourd'hui, alors que le client appelle.

## À brancher côté serveur

Les formulaires d'`avis.html` et de `contact.html` portent `action="#"` : tant que c'est le cas, `main.js`
n'envoie rien et le dit au visiteur, avec les deux numéros. Renseigner l'adresse d'un script serveur dans
`action` : `main.js` enverra alors les champs en `POST` (`FormData`) et affichera la confirmation ou l'erreur.

## Chaque 14 février

Le HTML contient l'âge en dur (18, exact du 14 février 2026 au 13 février 2027) et dix-huit carrés dans la
frise. `fx.js` recalcule l'âge en années révolues depuis le 14 février 2008. Si le script est bloqué, le
visiteur voit la valeur écrite : la mettre à jour à la main une fois par an.

## Services tiers

Les polices viennent de Google Fonts et les deux plans de `contact.html` de Google Maps. Le site ne dépose
aucun cookie publicitaire ni de mesure d'audience ; la note en bas de page et les mentions légales le disent.

## Aperçu local

```
python3 -m http.server 8000
```

puis ouvrir <http://localhost:8000/>.

## Mise en ligne

Publier `index.html`, `carte.html`, `commander.html`, `avis.html`, `contact.html`, `mentions-legales.html` et le
dossier `assets/`. Ne pas publier les fichiers de travail du dépôt : `CLAUDE.md`, `README.md`, `docs/` et les
fichiers `.csv`, qui ne font pas partie du site.

## Limites connues

- Vérifié avec Chromium seulement : Safari, Firefox et un vrai téléphone restent à tester. Le rendu en couleurs
  forcées et à l'impression est écrit mais n'a pas été revu à l'œil.
- Les photos restent celles du site d'origine, petites : d'où les petits tirages. Il n'existe pas de photo de
  flamm : sa carte porte le chiffre 8 dans des cadres.
- Sur téléphone, le premier plat de la page Carte arrive vers 1 800 px (un peu plus de deux écrans).
- Les plans Google Maps et les formulaires (avis, devis) ne sont reliés à aucun service : le site le dit.
- Dans le fil de commande, la quatrième étape s'appelle encore « Envoi » alors que rien n'est envoyé (le client
  appelle) : libellé à trancher avec les propriétaires (« Appel » serait plus juste).
