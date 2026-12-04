# Préférences du propriétaire

## Références de design (coups de cœur)

Le 3 décembre 2026, le propriétaire a donné ces quatre sites comme ses coups de cœur
et a demandé des designs « comme cela » pour ses futurs sites :

- https://terminal-industries.com/
- https://microsoft.ai/
- https://landonorris.com/
- https://ribbit.dk/

Portée, selon ses mots : « dans le futur pour d'autres sites ». Le même jour, il a
ensuite demandé pour O'Cadre deux adaptations successives :

- « maintenant je veux qu'on adapte le site actuelle de la pizzeria mais avec le
  design: https://landonorris.com/ » → version du commit 71972c1 (jugée « pas mal »).
- « maintenant une version comme: https://terminal-industries.com/ si il te manque
  des images ou des ressources utilisent blender et genere des aliments legumes
  fruit etc » → version du commit 9afb37c, base du site actuel (principes repris, rien de copié ; voir
  `docs/SYSTEME.md` et `docs/RENDUS.md`).

Il autorise donc des images 3D faites avec Blender quand les photos manquent. Elles
sont légendées « Image de synthèse » et ne remplacent pas les photos des plats.

Toujours le 3 décembre 2026 : « parfait utlise chatgpt pour un rendu photorealist ».
L'assistant n'a pas accès à ChatGPT ; le propriétaire a refusé de fournir une clé
OpenAI, a demandé les prompts (« genere les prompt alors »), puis a généré lui-même
les images dans ChatGPT et les a envoyées. Elles sont dans `assets/img/3d/` et
restent légendées « Image de synthèse ».

## Refonte de la carte (brief du 4 décembre 2026)

Brief « Refonte stratégique, commerciale et visuelle de la carte ». Règles qu'il a
écrites et qui restent valables pour toute suite :

- « N'invente aucune donnée commerciale, aucun prix, aucun ingrédient ni aucune
  statistique de vente. Distingue clairement les informations vérifiées des
  hypothèses. »
- « Ne modifie pas les tarifs commerciaux ni les recettes réellement vendues sans
  validation. Présente les innovations culinaires comme des concepts tant qu'elles
  ne sont pas approuvées. »
- « Moins de choix apparents. Plus de désir. Une identité plus forte. »

Les prix et compositions du site viennent des dépliants scannés publiés sur
ocadre.com (`docs/donnees/catalogue.json`). Les questions en attente de sa réponse
sont dans `docs/carte/QUESTIONS_PROPRIETAIRE.md`.

Le projet « de la commande à la livraison, en 1 clic » (vraie commande en ligne) a
été remis à plus tard par lui (« pour plus tard ») : ne pas le commencer sans demande.

Avant de s'en inspirer, ouvrir réellement ces sites (ou demander des captures).
landonorris.com et terminal-industries.com ont pu être consultés (hôtes autorisés
dans l'environnement cloud) ; microsoft.ai et ribbit.dk étaient bloqués par le
réseau, donc rien n'est consigné ici à leur sujet. Ne pas les décrire de mémoire.

## Remarques de design faites sur ce projet (O'Cadre)

Citations du propriétaire, dans l'ordre, pendant la refonte de 2026 :

- « Reinforce the Artist Vision and make it like apple of the pizza in red »
- « je trouve le design plat »
- « il faut un truc plus identitaire apres autant d'annees »
- « tu peux encore mieux faire sur le design »

Lecture de l'assistant, non confirmée par lui : il attend du relief, une identité
forte et un niveau de finition élevé ; un design sobre mais plat ne lui convient pas.
