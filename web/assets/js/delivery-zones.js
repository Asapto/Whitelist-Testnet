/* O’Cadre — repères géographiques locaux. Aucun appel réseau, aucune géolocalisation.
   Ces rayons sont indicatifs : ce module ne valide et ne refuse aucune commande.
   Réglage : radiusKm par restaurant. Vérifier les coordonnées avant de les remplacer.
   Sources et méthode : work/delivery-zone-report.md. */
(function () {
  "use strict";

  var CONFIG = {
    status: "indicative",
    updated: "2026-12-09",
    restaurants: [
      { id: "forbach", name: "Forbach", address: "40 rue Nationale, 57600 Forbach", phone: "03 87 87 54 32", tel: "+33387875432", radiusKm: 15, coordinates: [6.904703, 49.188457], sourceLabel: "40 Rue Nationale 57600 Forbach", sourceScore: 0.98 },
      { id: "merlebach", name: "Freyming", address: "34 rue Nationale, 57800 Betting", phone: "03 87 00 66 62", tel: "+33387006662", radiusKm: 15, coordinates: [6.797495, 49.138631], sourceLabel: "34 Route Nationale 57800 Betting", sourceScore: 0.71 }
    ],
    // Centres communaux de l’API officielle geo.api.gouv.fr, ordre [longitude, latitude].
    // Les codes postaux servent à trouver une commune, jamais à mesurer une adresse.
    places: [
      {
        "name": "Barst",
        "code": "57052",
        "postcodes": [
          "57450"
        ],
        "coordinates": [
          6.8253,
          49.0723
        ]
      },
      {
        "name": "Behren-lès-Forbach",
        "code": "57058",
        "postcodes": [
          "57460"
        ],
        "coordinates": [
          6.9451,
          49.1671
        ]
      },
      {
        "name": "Betting",
        "code": "57073",
        "postcodes": [
          "57800"
        ],
        "coordinates": [
          6.8119,
          49.1296
        ]
      },
      {
        "name": "Cappel",
        "code": "57122",
        "postcodes": [
          "57450"
        ],
        "coordinates": [
          6.8472,
          49.0755
        ]
      },
      {
        "name": "Cocheren",
        "code": "57144",
        "postcodes": [
          "57800"
        ],
        "coordinates": [
          6.8491,
          49.1412
        ]
      },
      {
        "name": "Farébersviller",
        "code": "57207",
        "postcodes": [
          "57450"
        ],
        "coordinates": [
          6.8677,
          49.1164
        ]
      },
      {
        "name": "Folkling",
        "code": "57222",
        "postcodes": [
          "57600"
        ],
        "coordinates": [
          6.9012,
          49.151
        ]
      },
      {
        "name": "Forbach",
        "code": "57227",
        "postcodes": [
          "57600"
        ],
        "coordinates": [
          6.8985,
          49.1916
        ]
      },
      {
        "name": "Freyming-Merlebach",
        "code": "57240",
        "postcodes": [
          "57800"
        ],
        "coordinates": [
          6.7997,
          49.1537
        ]
      },
      {
        "name": "Guenviller",
        "code": "57271",
        "postcodes": [
          "57470"
        ],
        "coordinates": [
          6.8081,
          49.1071
        ]
      },
      {
        "name": "Henriville",
        "code": "57316",
        "postcodes": [
          "57450"
        ],
        "coordinates": [
          6.8564,
          49.0985
        ]
      },
      {
        "name": "Hombourg-Haut",
        "code": "57332",
        "postcodes": [
          "57470"
        ],
        "coordinates": [
          6.7703,
          49.1262
        ]
      },
      {
        "name": "Hoste",
        "code": "57337",
        "postcodes": [
          "57510"
        ],
        "coordinates": [
          6.8667,
          49.0579
        ]
      },
      {
        "name": "Morsbach",
        "code": "57484",
        "postcodes": [
          "57600"
        ],
        "coordinates": [
          6.8675,
          49.1657
        ]
      },
      {
        "name": "Œting",
        "code": "57521",
        "postcodes": [
          "57600"
        ],
        "coordinates": [
          6.908,
          49.1735
        ]
      },
      {
        "name": "Petite-Rosselle",
        "code": "57537",
        "postcodes": [
          "57540"
        ],
        "coordinates": [
          6.8606,
          49.2079
        ]
      },
      {
        "name": "Rosbruck",
        "code": "57596",
        "postcodes": [
          "57800"
        ],
        "coordinates": [
          6.8548,
          49.1601
        ]
      },
      {
        "name": "Schœneck",
        "code": "57638",
        "postcodes": [
          "57350"
        ],
        "coordinates": [
          6.9192,
          49.2128
        ]
      },
      {
        "name": "Seingbouse",
        "code": "57644",
        "postcodes": [
          "57455"
        ],
        "coordinates": [
          6.8319,
          49.1078
        ]
      },
      {
        "name": "Spicheren",
        "code": "57659",
        "postcodes": [
          "57350"
        ],
        "coordinates": [
          6.9706,
          49.1947
        ]
      },
      {
        "name": "Stiring-Wendel",
        "code": "57660",
        "postcodes": [
          "57350"
        ],
        "coordinates": [
          6.9321,
          49.2016
        ]
      }
    ]
  };

  var EARTH_KM = 6371.0088;
  var RAD = Math.PI / 180;
  var SVG_NS = "http://www.w3.org/2000/svg";
  function validPoint(point) { return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90; }
  function normalize(value) { return String(value || "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); }
  function distanceKm(a, b) {
    if (!validPoint(a) || !validPoint(b)) return NaN;
    var lat = (b[1] - a[1]) * RAD, lon = (b[0] - a[0]) * RAD;
    var hav = Math.sin(lat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(lon / 2) ** 2;
    return 2 * EARTH_KM * Math.asin(Math.sqrt(Math.min(1, hav)));
  }
  function destination(point, km, bearing) {
    var angular = km / EARTH_KM, theta = bearing * RAD, lat = point[1] * RAD, lon = point[0] * RAD;
    var latitude = Math.asin(Math.sin(lat) * Math.cos(angular) + Math.cos(lat) * Math.sin(angular) * Math.cos(theta));
    return [(lon + Math.atan2(Math.sin(theta) * Math.sin(angular) * Math.cos(lat), Math.cos(angular) - Math.sin(lat) * Math.sin(latitude))) / RAD, latitude / RAD];
  }
  function findPlaces(value) {
    var query = normalize(value);
    if (!query) return [];
    return CONFIG.places.filter(function (place) { return normalize(place.name) === query || place.postcodes.indexOf(query) !== -1; });
  }
  function estimate(place) {
    if (!place || !validPoint(place.coordinates)) return [];
    return CONFIG.restaurants.filter(function (restaurant) { return validPoint(restaurant.coordinates); }).map(function (restaurant) {
      var distance = distanceKm(restaurant.coordinates, place.coordinates);
      return { id: restaurant.id, name: restaurant.name, distanceKm: distance, withinIndicativeRadius: distance <= restaurant.radiusKm, radiusKm: restaurant.radiusKm };
    }).sort(function (a, b) { return a.distanceKm - b.distanceKm; });
  }
  function node(name, attributes, text) {
    var element = document.createElementNS(SVG_NS, name);
    Object.keys(attributes || {}).forEach(function (key) { element.setAttribute(key, attributes[key]); });
    if (text) element.textContent = text;
    return element;
  }
  function formatKm(value) { return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value); }
  function freeze(value) { Object.keys(value).forEach(function (key) { if (value[key] && typeof value[key] === "object") freeze(value[key]); }); return Object.freeze(value); }

  class DeliveryZoneView {
    constructor(element) {
      this.element = element;
      this.state = { restaurant: "all", place: null, status: "idle" };
      this.map = element.querySelector("[data-zone-map]");
      this.result = element.querySelector("[data-zone-result]");
      this.choice = element.querySelector("[data-zone-matches]");
      this.form = element.querySelector("[data-zone-form]");
      this.input = element.querySelector("[data-zone-query]");
      this.ready = CONFIG.restaurants.every(function (restaurant) { return validPoint(restaurant.coordinates) && Number.isFinite(restaurant.radiusKm) && restaurant.radiusKm > 0; });
      if (!this.ready) {
        element.setAttribute("data-state", "unavailable");
        element.querySelector("[data-zone-fallback]").hidden = false;
        if (this.form) this.form.hidden = true;
        return;
      }
      element.querySelector("[data-zone-fallback]").hidden = true;
      element.querySelector("[data-zone-controls]").hidden = false;
      var sameRadius = CONFIG.restaurants.every(function (restaurant) { return restaurant.radiusKm === CONFIG.restaurants[0].radiusKm; });
      var radiusText = sameRadius ? formatKm(CONFIG.restaurants[0].radiusKm) + " km autour de chaque restaurant" : CONFIG.restaurants.map(function (restaurant) { return formatKm(restaurant.radiusKm) + " km autour de " + restaurant.name; }).join(" ; ");
      document.querySelectorAll("[data-zone-radius-summary]").forEach(function (summary) { summary.textContent = "Repères indicatifs : " + radiusText + ", à confirmer."; });
      if (this.form) this.form.hidden = !CONFIG.places.length;
      element.querySelector("[data-zone-reset]").hidden = false;
      this.addSuggestions();
      this.bind();
      var requested = new URLSearchParams(location.search).get("secteur");
      if (requested === "betting" || requested === "freyming") requested = "merlebach";
      if (CONFIG.restaurants.some(function (restaurant) { return restaurant.id === requested; })) this.state.restaurant = requested;
      this.render();
    }
    addSuggestions() {
      var list = this.element.querySelector("[data-zone-suggestions]");
      if (!list) return;
      CONFIG.places.forEach(function (place) { var option = document.createElement("option"); option.value = place.name; option.label = place.postcodes.join(", "); list.appendChild(option); });
    }
    bind() {
      var self = this;
      this.element.querySelectorAll("[name='zone-restaurant']").forEach(function (radio) {
        radio.addEventListener("change", function () { if (radio.checked) { self.state.restaurant = radio.value; self.render(); if (self.state.place) self.showPlace(self.state.place); } });
      });
      if (this.form) this.form.addEventListener("submit", function (event) { event.preventDefault(); self.search(); });
      if (this.choice) this.choice.addEventListener("change", function () { var place = CONFIG.places.find(function (item) { return item.code === self.choice.value; }); if (place) self.showPlace(place); });
      var reset = this.element.querySelector("[data-zone-reset]");
      if (reset) reset.addEventListener("click", function () { self.state = { restaurant: "all", place: null, status: "idle" }; if (self.input) self.input.value = ""; self.clearMatches(); if (self.result) self.result.hidden = true; self.render(); });
    }
    clearMatches() {
      if (this.choice) { this.choice.replaceChildren(); this.choice.closest("[data-zone-ambiguity]").hidden = true; }
    }
    search() {
      this.clearMatches();
      var matches = findPlaces(this.input.value);
      this.state.place = null;
      if (!matches.length) {
        this.state.status = "unknown";
        this.render();
        this.result.hidden = false;
        this.result.textContent = "Commune non répertoriée dans cet outil. Saisissez son nom exact ou appelez un restaurant pour vérifier votre adresse. Ce résultat ne signifie pas que la livraison est impossible.";
        return;
      }
      if (matches.length > 1) {
        this.state.status = "choose";
        this.render();
        var placeholder = document.createElement("option"); placeholder.value = ""; placeholder.textContent = "Choisir la commune"; this.choice.appendChild(placeholder);
        matches.forEach((place) => { var option = document.createElement("option"); option.value = place.code; option.textContent = place.name; this.choice.appendChild(option); });
        this.choice.closest("[data-zone-ambiguity]").hidden = false;
        this.result.hidden = false;
        this.result.textContent = "Ce code postal correspond à plusieurs communes de notre répertoire. Choisissez la vôtre pour situer son centre.";
        this.choice.focus();
        return;
      }
      this.showPlace(matches[0]);
    }
    showPlace(place) {
      this.state.place = place;
      this.state.status = "located";
      this.clearMatches();
      var distances = estimate(place);
      var relevant = this.state.restaurant === "all" ? distances : distances.filter((item) => item.id === this.state.restaurant);
      this.result.replaceChildren();
      var title = document.createElement("strong"); title.textContent = "Centre de " + place.name; this.result.appendChild(title);
      var detail = document.createElement("p"); detail.textContent = relevant.map(function (item) { return "Environ " + formatKm(item.distanceKm) + " km de " + item.name + " à vol d’oiseau"; }).join(". ") + "."; this.result.appendChild(detail);
      var note = document.createElement("p");
      note.textContent = relevant.some(function (item) { return item.withinIndicativeRadius; })
        ? "Le centre communal se situe dans au moins un rayon indicatif. Votre adresse et la possibilité de livraison restent à confirmer par téléphone."
        : "Le centre communal se situe au-delà du rayon indicatif affiché. Appelez le restaurant pour connaître les possibilités à votre adresse.";
      this.result.appendChild(note);
      var caveat = document.createElement("small"); caveat.textContent = "Repère au centre de la commune : ce calcul ne mesure ni votre adresse, ni le trajet routier. Il ne valide aucune commande."; this.result.appendChild(caveat);
      this.result.hidden = false;
      this.render();
    }
    render() {
      this.element.setAttribute("data-state", this.state.status);
      this.element.querySelectorAll("[name='zone-restaurant']").forEach((radio) => { radio.checked = radio.value === this.state.restaurant; });
      this.element.querySelectorAll("[data-zone-restaurant-card]").forEach((card) => { card.classList.toggle("is-selected", card.dataset.zoneRestaurantCard === this.state.restaurant); });
      this.drawMap();
    }
    drawMap() {
      if (!this.map) return;
      this.map.replaceChildren();
      // Projection équirectangulaire locale, km dans les deux axes. Cercles construits
      // par destination géodésique ; échelle légèrement approchée à cette latitude.
      var origin = [CONFIG.restaurants.reduce(function (sum, r) { return sum + r.coordinates[0]; }, 0) / 2, CONFIG.restaurants.reduce(function (sum, r) { return sum + r.coordinates[1]; }, 0) / 2];
      function project(point) { return [EARTH_KM * Math.cos(origin[1] * RAD) * (point[0] - origin[0]) * RAD, -EARTH_KM * (point[1] - origin[1]) * RAD]; }
      var boundaries = CONFIG.restaurants.map(function (restaurant) { return Array.from({ length: 97 }, function (_, index) { return project(destination(restaurant.coordinates, restaurant.radiusKm, index * 360 / 96)); }); });
      var points = boundaries.flat();
      if (this.state.place) points.push(project(this.state.place.coordinates));
      var minX = Math.min.apply(null, points.map(function (p) { return p[0]; })) - 3, maxX = Math.max.apply(null, points.map(function (p) { return p[0]; })) + 3;
      var minY = Math.min.apply(null, points.map(function (p) { return p[1]; })) - 3, maxY = Math.max.apply(null, points.map(function (p) { return p[1]; })) + 3;
      var width = 960, height = 720, scale = Math.min((width - 100) / (maxX - minX), (height - 110) / (maxY - minY));
      var offsetX = width / 2 - (maxX + minX) * scale / 2, offsetY = height / 2 - (maxY + minY) * scale / 2;
      function xy(point) { var p = project(point); return [p[0] * scale + offsetX, p[1] * scale + offsetY]; }
      var svg = node("svg", { viewBox: "0 0 " + width + " " + height, role: "img", "aria-labelledby": "zone-svg-title zone-svg-desc", preserveAspectRatio: "xMidYMid meet" });
      svg.appendChild(node("title", { id: "zone-svg-title" }, "Repères indicatifs de livraison autour de Forbach et Freyming"));
      svg.appendChild(node("desc", { id: "zone-svg-desc" }, "Deux restaurants localisés à leur adresse, avec des rayons indicatifs de " + CONFIG.restaurants.map(function (restaurant) { return formatKm(restaurant.radiusKm) + " kilomètres pour " + restaurant.name; }).join(" et ") + ". Le nord est en haut. Ce schéma géographique ne représente ni les routes, ni une zone de livraison validée."));
      var grid = node("g", { class: "delivery-map__grid", "aria-hidden": "true" });
      for (var x = Math.ceil(minX / 5) * 5; x <= maxX; x += 5) grid.appendChild(node("line", { x1: x * scale + offsetX, y1: 25, x2: x * scale + offsetX, y2: height - 45 }));
      for (var y = Math.ceil(minY / 5) * 5; y <= maxY; y += 5) grid.appendChild(node("line", { x1: 25, y1: y * scale + offsetY, x2: width - 25, y2: y * scale + offsetY }));
      svg.appendChild(grid);
      boundaries.forEach((boundary, index) => {
        var restaurant = CONFIG.restaurants[index], active = this.state.restaurant === "all" || this.state.restaurant === restaurant.id;
        var path = "M" + boundary.map(function (p) { return (p[0] * scale + offsetX).toFixed(2) + "," + (p[1] * scale + offsetY).toFixed(2); }).join(" L") + " Z";
        svg.appendChild(node("path", { d: path, class: "delivery-map__radius delivery-map__radius--" + index + (active ? " is-active" : ""), "aria-hidden": "true" }));
      });
      // Boîtes estimées (largeur d'après le nombre de lettres) : elles servent à écarter les textes les uns des autres.
      // Ordre de priorité quand une commune est cherchée : son repère, puis son nom tout près du repère, puis les noms
      // des restaurants ; une commune de simple repérage (Spicheren, Hoste…) s'efface si l'un d'eux passe dessus.
      var hits = function (box, boxes) { return boxes.some(function (t) { return box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]; }); };
      var inside = function (candidate) { return candidate.box[0] > 10 && candidate.box[2] < width - 10; };
      var position = this.state.place ? xy(this.state.place.coordinates) : null;
      var cross = position ? [[position[0] - 17, position[1] - 17, position[0] + 17, position[1] + 17]] : [];
      var anchors = CONFIG.restaurants.map(function (restaurant) { return xy(restaurant.coordinates); });
      var marks = anchors.map(function (point) { return [point[0] - 10, point[1] - 10, point[0] + 10, point[1] + 10]; });
      // Nom et trait de rappel gardent les deux adresses lisibles, proches sur la carte.
      // Forbach en haut à droite, Freyming en bas à droite : ni l'un ni l'autre ne recouvre Spicheren (placée dessous) ou Hombourg-Haut.
      // Si le repère de la commune cherchée tombe sur un nom (Betting, où se trouve le restaurant de Freyming), ce nom
      // passe dessous ou dessus, puis seulement à gauche.
      var spots = [];
      CONFIG.restaurants.forEach(function (restaurant, index) {
        var point = anchors[index], up = [-30, 6], down = [36, -16], length = restaurant.name.length * 16.5;
        var options = (index === 0 ? [[14, up], [14, down], [-14, up], [-14, down]] : [[14, down], [14, up], [-14, down], [-14, up]]).map(function (option) {
          var x = point[0] + option[0], y = point[1] + option[1][0];
          return { x: x, y: y, lineY: y + option[1][1], anchor: option[0] > 0 ? "start" : "end", box: option[0] > 0 ? [x - 3, y - 20, x + length, y + 3] : [x - length, y - 20, x + 3, y + 3] };
        });
        var others = cross.concat(marks.filter(function (mark, at) { return at !== index; }), spots.map(function (spot) { return spot.box; }));
        spots.push(options.filter(function (option) { return inside(option) && !hits(option.box, others); })[0] || options[0]);
      });
      var caption = null;
      if (position) {
        // Le nom de la commune se pose hors de la croix du repère, à la première place qui ne recouvre ni un restaurant
        // ni son nom : dessous, dessus, à droite, à gauche (tout près du repère), puis seulement plus bas ou plus haut.
        var text = "Centre de " + this.state.place.name, half = text.length * 7, cx = Math.min(width - 30, Math.max(30, position[0]));
        var taken = marks.concat(spots.map(function (spot) { return spot.box; }));
        var places = [[0, 46], [0, -26], [1, 7], [-1, 7], [0, 84], [0, -72], [0, 122], [0, -110]].map(function (place) {
          var y = position[1] + place[1];
          if (place[0] === 0) return { text: text, x: cx, y: y, anchor: "middle", box: [cx - half, y - 18, cx + half, y + 5] };
          var x = position[0] + place[0] * 24;
          return { text: text, x: x, y: y, anchor: place[0] > 0 ? "start" : "end", box: place[0] > 0 ? [x, y - 18, x + 2 * half, y + 5] : [x - 2 * half, y - 18, x, y + 5] };
        });
        caption = places.filter(function (place) { return inside(place) && !hits(place.box, taken); })[0] || places[0];
      }
      var labelOffsets = { "Petite-Rosselle": [-14, -14, "end"], "Spicheren": [14, 30, "start"], "Hombourg-Haut": [-14, -18, "end"], "Hoste": [0, 30, "middle"] };
      var namedPlaces = CONFIG.places.filter((place) => Object.hasOwn(labelOffsets, place.name) && (!this.state.place || this.state.place.code !== place.code));
      // Sans commune cherchée, rien ne bouge : les quatre repères sont dessinés comme avant.
      var front = position ? cross.concat([caption.box], spots.map(function (spot) { return spot.box; })) : [];
      namedPlaces.forEach(function (place) {
        var point = xy(place.coordinates); if (point[0] < 35 || point[0] > width - 100 || point[1] < 35 || point[1] > height - 50) return;
        var labelOffset = labelOffsets[place.name], tx = point[0] + labelOffset[0], ty = point[1] + labelOffset[1], long = place.name.length * 11.5;
        var left = labelOffset[2] === "end" ? tx - long : labelOffset[2] === "middle" ? tx - long / 2 : tx;
        if (hits([left, ty - 18, left + long, ty + 5], front) || hits([point[0] - 5, point[1] - 5, point[0] + 5, point[1] + 5], front)) return;
        var group = node("g", { class: "delivery-map__town", "aria-hidden": "true" });
        group.appendChild(node("circle", { cx: point[0], cy: point[1], r: 3 }));
        group.appendChild(node("text", { x: tx, y: ty, "text-anchor": labelOffset[2] }, place.name)); svg.appendChild(group);
      });
      CONFIG.restaurants.forEach(function (restaurant, index) {
        var point = anchors[index], spot = spots[index], group = node("g", { class: "delivery-map__restaurant delivery-map__restaurant--" + index });
        group.appendChild(node("rect", { x: point[0] - 7, y: point[1] - 7, width: 14, height: 14, rx: 2 }));
        group.appendChild(node("line", { x1: point[0], y1: point[1], x2: spot.x, y2: spot.lineY }));
        group.appendChild(node("text", { x: spot.x, y: spot.y, "text-anchor": spot.anchor }, restaurant.name)); svg.appendChild(group);
      });
      if (position) {
        var selected = node("g", { class: "delivery-map__selection", "aria-hidden": "true" });
        selected.appendChild(node("circle", { cx: position[0], cy: position[1], r: 10 }));
        selected.appendChild(node("path", { d: "M" + (position[0] - 15) + " " + position[1] + "h30 M" + position[0] + " " + (position[1] - 15) + "v30" }));
        selected.appendChild(node("text", { x: caption.x, y: caption.y, "text-anchor": caption.anchor }, caption.text)); svg.appendChild(selected);
      }
      var guide = node("g", { class: "delivery-map__guide", "aria-hidden": "true" });
      guide.appendChild(node("path", { d: "M" + 48 + " 70 V35 l-6 10 M48 35 l6 10" })); guide.appendChild(node("text", { x: 48, y: 25, "text-anchor": "middle" }, "N"));
      guide.appendChild(node("path", { d: "M40 " + (height - 45) + " v8 h" + (5 * scale).toFixed(2) + " v-8" }));
      guide.appendChild(node("text", { x: 40, y: height - 16 }, "5 km environ"));
      guide.appendChild(node("text", { x: width - 30, y: height - 16, "text-anchor": "end" }, "Repère géographique · pas un plan routier")); svg.appendChild(guide);
      this.map.appendChild(svg);
    }
  }

  window.OCadreDelivery = Object.freeze({ config: freeze(CONFIG), distanceKm: distanceKm, findPlaces: findPlaces, estimate: estimate, DeliveryZoneView: DeliveryZoneView });
  function init() { document.querySelectorAll("[data-delivery-zones]").forEach(function (element) { new DeliveryZoneView(element); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
}());
