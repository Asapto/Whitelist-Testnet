# O'Cadre — refonte du site ocadre.com

Refonte complète, en HTML / CSS / JavaScript statiques (aucune dépendance, aucun build), du site
des restaurants pizzerias **O'Cadre** (Forbach, Freyming-Merlebach / Betting, Saint-Avold).

## Direction artistique

Minimalisme inspiré des pages produit Apple, avec le rouge O'Cadre en signature : une idée par
écran, titres géants serrés (Inter), alternance noir / blanc / rouge plein, tuiles plates aux
grands arrondis, navigation fine et translucide, texte court. La page d'accueil se lit comme une
keynote : le produit, la pizza carrée (+27 % de surface), le fait maison, la commande en trois
minutes, la carte, les restaurants, la note 4,8 / 5.

### Relief et profondeur

Le design « keynote » seul paraissait plat. `assets/css/depth.css` (chargé après `style.css`, avec
la liste de ses surcharges en tête de fichier) ajoute de la matière sans changer la structure :

- **Lumière et ombres** : trois niveaux d'élévation, liseré de lumière sur les bords, papier
  grainé, boutons rouge laqué, panneaux d'horaires en creux.
- **Feuilles qui s'empilent** : les sections se recouvrent comme des feuilles ; sur la page
  d'accueil elles se superposent en défilant (écran ≥ 768 px).
- **Photos en paquet** : le haut de page montre la photo en grand, en cartes inclinées avec une
  lueur rouge au sol.
- **Scène « +27 % »** : une scène épinglée (carré, cercle, compteur jusqu'à 27) pilotée par le
  défilement, qui passe du papier à la nuit.
- **Mouvement** : barre de progression rouge fine, inclinaison et aimant sur les boutons,
  lumière qui suit le pointeur sur les cartes sombres (souris uniquement).
- **Secours** : `assets/js/fx.js` n'active ses effets qu'après une initialisation réussie. Sans
  JavaScript, si le script est bloqué ou avec `prefers-reduced-motion`, la scène et les cartes
  restent lisibles dans leur état final. Contraste du texte blanc sur le rouge : 4,75:1 minimum.

## Pages

| Fichier                 | Contenu                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `index.html`            | Accueil : hero, commande par secteur, catégories de la carte, la différence O'Cadre, restaurants & horaires, avis, commande en ligne, événements |
| `commander.html`        | Commande en ligne sans inscription : secteur par code postal, livraison / à emporter, carte avec prix et options, panier, créneau, coordonnées, confirmation (SMS / appel / envoi serveur) |
| `carte.html`            | La carte par catégorie (pizzas & flamms, pâtes, raviolis, spécialités, salades, desserts) et choix du secteur pour commander |
| `avis.html`             | Note moyenne, avis clients et formulaire d'avis                                            |
| `contact.html`          | Demande de devis événements, coordonnées, horaires, plans d'accès                          |
| `mentions-legales.html` | Mentions légales, hébergeur, droits d'auteur, confidentialité & cookies                    |

## Structure

```
assets/
  css/style.css   # design system « keynote » : noir / blanc / rouge signature, Inter, responsive
  css/depth.css   # relief : élévation, grain, feuilles empilées, scène épinglée, lumière (chargé après style.css)
  js/fx.js        # scène au défilement, pile de feuilles, barre de progression, inclinaison, lumière du pointeur
  js/main.js      # menu mobile, apparition au défilement, statut ouvert/fermé, formulaires, bandeau cookies
  js/order.js     # moteur de commande (carte, options, panier, créneaux, confirmation)
  data/menu.json  # carte, prix, options, secteurs, horaires, frais de livraison, réglages de commande
  img/            # photos du site existant, optimisées
  img/fx/         # textures et visuels du relief (webp, 1,3 Mo au total)
```

## Commande en ligne

Tout est piloté par `assets/data/menu.json` :

- `secteurs` : restaurants, codes postaux et communes desservis, horaires, frais et minimum de livraison, lien de l'espace client historique.
- `categories` / `items` : la carte et les prix. **Les tarifs fournis sont indicatifs** : tant que `tarifs_valides` vaut `false`, un bandeau le signale sur la page de commande. Mettre les vrais prix puis passer la valeur à `true`.
- `options` : choix proposés (pâte, pâtes, sauce, fromage) ; chaque catégorie liste les options qui s'appliquent à ses plats.
- `commande.endpoint` : URL d'un script serveur qui recevra la commande en JSON (`POST`). Vide, la commande est confirmée par SMS pré-rempli ou appel au restaurant, avec un récapitulatif copiable.
- `commande.delai_preparation_min`, `pas_creneau_min`, `jours_a_l_avance` : génération des créneaux.

Le panier et le secteur choisi sont conservés dans le navigateur (`localStorage`).

## Mise en ligne

Copier les fichiers HTML et le dossier `assets/` à la racine de l'hébergement. Les liens
« Commander » pointent vers les espaces de commande existants
(`/pizzeria-forbach-ocadre/`, `/pizzeria-merlebach-ocadre/`, `/pizzeria-saint-avold-ocadre/`).

## À brancher côté serveur

Les deux formulaires (`avis.html`, `contact.html`) portent `action="#"`. Renseigner l'URL du
script serveur dans l'attribut `action` : `main.js` enverra alors les champs en `POST`
(`FormData`) et affichera la confirmation ou l'erreur.

## Aperçu local

```
python3 -m http.server 8000
```

puis ouvrir <http://localhost:8000/>.
