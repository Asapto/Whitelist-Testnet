# O'Cadre : refonte du site ocadre.com

Site statique en HTML, CSS et JavaScript (aucune dépendance, aucun build) des restaurants pizzerias
**O'Cadre** : Forbach, Freyming-Merlebach (Betting), Saint-Avold.

## Direction artistique

Une idée : **la pizza est carrée**. Le rond du O rencontre le carré de la pizza, et les quatre coins que le
rond n'a pas, c'est « +27 % de surface, à largeur égale » (un cercle occupe 78,5 % du carré qui l'entoure).

- **Accueil en sept écrans**, une idée chacun : le mot « carrée » et sa preuve, le fait maison, la carte,
  la commande, « Depuis 2008 » et les restaurants, les avis, la signature du pied.
  Hauteur : 5 770 px à 1440 de large, 6 390 px à 390.
- **Hero « typo + preuve »** : le mot en grand, à côté d'une vraie carrée vue de dessus, affichée à sa taille
  native (380 px). Sur ordinateur, l'écran reste épinglé le temps d'un geste : le rond s'assombrit, les quatre
  coins s'allument, « +27 % » remplace le mot. Sur tablette et téléphone, ce geste se joue une fois au
  chargement. « +27 % » n'apparaît que deux fois sur l'accueil, « 18 ans » une fois.
- **Deux polices** : Inter pour tout ; Unbounded pour le mot-signature et les grands chiffres seulement,
  une fois par écran, jamais sous 28 px.
- **Retenue** : les rouges du logo, quatre rayons (4, 10, 16, 28), aucune pilule, le cercle réservé au O,
  trois hauteurs de bouton, un seul bouton rouge par écran, les repères d'angle comme état (une photo qui
  arrive, un objet choisi) et non comme décor.
- **Relief** : papier grainé, feuille qui recouvre le hero, bouton laqué, bandes rouges éclairées par le haut,
  halo et ombre de contact sous la photo. Rien n'est aplati.
- **Mouvement « Le Cadrage »** : cadrer (les repères se verrouillent), tracer (l'anneau), poser (un bloc
  arrive). Rien d'autre, et rien du tout si l'appareil demande moins de mouvement.
- **Pages intérieures** : chacune s'ouvre sur du texte, sur fond nuit, avec un fait (4,8 sur 5 ; 35 pizzas ;
  les deux numéros ; la date d'immatriculation).

Le détail (jetons, composants, règles, exceptions) est dans [`docs/SYSTEME.md`](docs/SYSTEME.md).

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Accueil : hero et preuve, maison, carte, commande par secteur, depuis 2008 et restaurants, avis |
| `commander.html` | Commande sans inscription : secteur, carte avec options, panier, créneau, coordonnées, ticket à annoncer par téléphone |
| `carte.html` | La carte par famille, en lecture seule (mêmes données que la commande) |
| `avis.html` | Note moyenne, treize avis repris mot pour mot, formulaire d'avis |
| `contact.html` | Demande de devis, horaires, trois secteurs, deux plans |
| `mentions-legales.html` | Mentions légales, hébergeur, droits d'auteur, confidentialité |

## Structure

```
assets/
  css/ocadre.css   # LA feuille du site : jetons, base, composants, structure, pages, mouvement, accessibilité,
                   # puis la commande et la carte (partie 10)
  js/main.js       # menu mobile, lien actif, statut ouvert/fermé (heure de Paris, jours fériés), choix du numéro
                   # à appeler, formulaires, note cookies
  js/fx.js         # âge calculé et frise, entrées à l'écran, preuve du hero (facultatif : sans lui tout reste lisible)
  js/order.js      # commande (secteur, carte, options, panier, créneaux, ticket) et carte en lecture seule
  data/menu.json   # carte, prix, options, secteurs, horaires, réglages de commande
  img/logo.png     # le logo : jamais redessiné, recoloré ni déformé
  img/cadres/      # tirages carrés à leur taille native (carrée vue de dessus, familles de la carte, lieux)
  img/storefront.jpg, hero.jpg (image de partage), favicon-32.png, apple-touch-icon.png
docs/SYSTEME.md    # le système de design
```

`carte.html` n'a pas sa propre liste de plats : chaque chapitre porte `data-carte-cats="pizzas,flamms"` et
`order.js` y écrit les lignes de `menu.json`, sans prix ni bouton. Dans `menu.json`, `image_largeur` donne la
largeur native de la photo d'une famille : elle n'est jamais affichée plus grande.

## Règles par appareil

- De 320 à 1920 px, aucun défilement horizontal. Trois paliers : téléphone (moins de 640), tablette
  (640 à 1023), ordinateur (1024 et plus). Le menu plein écran et la barre de commande fixe vivent sous 900 px.
- Téléphone : cibles tactiles de 44 px au moins ; le bouton rouge est dans la barre fixe ; le bouton d'appel
  ouvre le choix entre les deux numéros ; le pied est compact (numéros, horaires, liens).
- Le hero n'est épinglé que sur un écran d'au moins 1024 × 600.
- Sans JavaScript, script bloqué ou mouvement réduit : chaque page est dans son état final. Sans JavaScript,
  la commande et les formulaires renvoient vers les deux numéros de téléphone ; sur téléphone, un lien
  « Menu » mène aux liens du pied.
- Contraste AA, focus visible partout (les champs ont un filet intérieur et un contour), couleurs forcées prises
  en charge (le logo garde une plaque sombre).
- Heures : le site raisonne à l'heure de Paris, quelle que soit l'horloge de l'appareil.

## Règle des photos

Une photo n'est jamais affichée plus large que sa source, et jamais filtrée. Les photos du site d'origine sont
petites : elles sont donc montrées en tirages carrés encadrés, à leur taille native ou en dessous. Les textes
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

## Limites connues

- Vérifié avec Chromium seulement : Safari, Firefox et un vrai téléphone restent à tester.
- Hors hero, les photos restent celles du site d'origine, petites : d'où les tirages encadrés.
- Tout en bas de l'accueil, sur ordinateur, la note « 4,8 » et la signature du pied (toutes deux en Unbounded)
  peuvent partager un écran : exception assumée à la règle « une fois par écran ».
