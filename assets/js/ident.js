/* O'Cadre — LE CADRE : ident.js (optionnel)
   Garde justes les deux chiffres qui dépendent de l'année : l'âge d'O'Cadre (depuis 2008) et la frise
   « un carré par année » (accueil). Rien d'autre ici : repères d'angle, anneau et tampon sont du SVG + CSS.

   Le HTML contient déjà la valeur 18 (18 carrés + 1 rond pour l'année en cours), exacte du 14 février 2026
   au 13 février 2027. Si ce script est bloqué, à reporter à la main chaque 14 février (voir README,
   section « Identité »). Le script ne descend jamais sous 18 (horloge fausse). */
(function () {
  "use strict";
  try {
    var SINCE = 2008;
    /* Années révolues depuis la date d'immatriculation (14 février 2008, mentions-legales.html) :
       l'âge ne passe à N+1 que le 14 février, jamais le 1er janvier. */
    var now = new Date();
    var age = now.getFullYear() - SINCE - ((now.getMonth() < 1 || (now.getMonth() === 1 && now.getDate() < 14)) ? 1 : 0);
    if (!(age >= 18 && age < 200)) return;

    var nodes = document.querySelectorAll("[data-age]");
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = String(age);

    var stamp = document.querySelector(".cadre-stamp");
    if (stamp) stamp.setAttribute("aria-label", "Depuis " + SINCE + " : " + age + " ans");

    /* frise : age carrés (années écoulées) puis le rond de l'année en cours */
    var rows = document.querySelectorAll("[data-years]");
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var now = row.querySelector(".is-now");
      var squares = row.querySelectorAll("span:not(.is-now)").length;
      for (var k = squares; k < age; k++) {
        var sq = document.createElement("span");
        row.insertBefore(sq, now);
      }
    }
  } catch (e) {
    /* le HTML statique reste valable */
  }
})();
