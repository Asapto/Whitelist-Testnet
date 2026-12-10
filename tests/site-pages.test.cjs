/* Les pages publiques et le retrait des avis (réponse du propriétaire du 10 décembre 2026 : « Retirer tous les avis »).
   Sept pages, plus de avis.html, plus aucune note ni témoignage, menu et pied de page à sept liens. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../web');
const PAGES = ['carte.html', 'commander.html', 'compte.html', 'contact.html', 'index.html', 'livraison.html', 'mentions-legales.html'];
const html = name => fs.readFileSync(path.join(root, name), 'utf8');
/* Texte lu par un visiteur ou un moteur : sans commentaires HTML, balises conservées (attributs alt, content, aria-label compris). */
const published = name => html(name).replace(/<!--[\s\S]*?-->/g, '');
const REVIEW = /\bavis\b|t[ée]moignage|\b4[,.]8\b|\bsur 5\b|>\s*\/\s*5\s*<|note moyenne|aggregateRating|ratingValue|reviewCount|"review"|\b42 avis\b|Aïcha|Samir|goûté la différence/i;

test('Le site compte sept pages et avis.html n’existe plus', () => {
  assert.deepEqual(fs.readdirSync(root).filter(name => name.endsWith('.html')).sort(), PAGES);
  assert.equal(fs.existsSync(path.join(root, 'avis.html')), false);
});

test('Aucune page ne montre de note, de témoignage ni de lien vers les avis', () => {
  for (const page of PAGES) {
    const text = published(page);
    assert.doesNotMatch(text, /avis\.html/i, page);
    assert.doesNotMatch(text, /href="[^"]*#(?:avis|donner-avis)"/i, page);
    assert.doesNotMatch(text, REVIEW, page);
    assert.doesNotMatch(text, /temoin|epar__avis|page-avis|data-attente-(?:doublon|texte)|class="[^"]*\b(?:avo|mur|noter|carres)\b/, page);
  }
  // L'accueil : ni section d'avis, ni citation de client ; les données structurées ne portent que nom, adresse et téléphone.
  const home = published('index.html');
  assert.doesNotMatch(home, /<blockquote\b/i);
  assert.doesNotMatch(home, /id="avis"/);
  const ld = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1])).flat();
  assert.equal(ld.length, 2);
  for (const entry of ld) assert.deepEqual(Object.keys(entry).sort(), ['@context', '@type', 'address', 'name', 'servesCuisine', 'telephone']);
});

test('Menu et pied de page : sept liens, sans trou dans les indices, tous vers une page qui existe', () => {
  const menu = [['index.html', 'Accueil'], ['carte.html', 'La carte'], ['commander.html', 'Ma commande'], ['index.html#restaurants', 'Nos restaurants'], ['contact.html', 'Événements &amp; contact'], ['livraison.html', 'Livraison'], ['compte.html', 'Mon compte']];
  const foot = [['index.html', 'Accueil'], ['carte.html', 'La carte'], ['index.html#restaurants', 'Nos restaurants'], ['contact.html', 'Événements &amp; contact'], ['commander.html', 'Préparer ma commande'], ['livraison.html', 'Zones de livraison'], ['compte.html', 'Mon compte']];
  for (const page of PAGES) {
    const text = html(page);
    const nav = text.match(/<ul class="menu__liens">([\s\S]*?)<\/ul>/)[1];
    const links = [...nav.matchAll(/<li><a href="([^"]+)" style="--i:(\d+)"(?: aria-current="page")?>([^<]+)<\/a><\/li>/g)];
    assert.equal((nav.match(/<li>/g) || []).length, 7, page);
    assert.deepEqual(links.map(link => [link[1], link[3]]), menu, page);
    assert.deepEqual(links.map(link => Number(link[2])), [0, 1, 2, 3, 4, 5, 6], page);
    const pied = text.match(/<nav class="pied__col pied__col--pages"[^>]*>[\s\S]*?<ul class="pied__liens">([\s\S]*?)<\/ul>/)[1];
    assert.deepEqual([...pied.matchAll(/<li><a (?:class="pied__fort" )?href="([^"]+)"(?: aria-current="page")?>([^<]+)<\/a><\/li>/g)].map(link => [link[1], link[2]]), foot, page);
    // Tout lien local mène à un fichier publié.
    for (const [, href] of text.matchAll(/\shref="([^"#?:]+\.html)(?:[#?][^"]*)?"/g)) assert.ok(PAGES.includes(href), `${page} : ${href}`);
  }
});

test('Le plan du site ne liste que des pages qui existent, sans la page des avis', () => {
  const locs = [...html('sitemap.xml').matchAll(/<loc>https:\/\/ocadre\.fr\/([^<]*)<\/loc>/g)].map(match => match[1] || 'index.html');
  assert.deepEqual(locs, ['index.html', 'carte.html', 'commander.html', 'livraison.html', 'contact.html', 'mentions-legales.html']);
  for (const loc of locs) assert.ok(PAGES.includes(loc), loc);
});

test('Feuilles de style et scripts : plus rien ne sert les blocs d’avis retirés', () => {
  for (const name of fs.readdirSync(path.join(root, 'assets/css'))) {
    assert.doesNotMatch(html(`assets/css/${name}`), /\.temoin|\.epar__avis|\.page-avis|\.avo\b|\.mur\b|\.mur__|\.avis\b|\.avis-|\.noter|\.carres\b|\bavis\b/i, name);
  }
  for (const name of fs.readdirSync(path.join(root, 'assets/js'))) {
    assert.doesNotMatch(html(`assets/js/${name}`), /avis\.html|data-attente-(?:doublon|texte)|\bavis\b/i, name);
  }
  // Le seul formulaire que main.js remplace par les numéros de téléphone est la demande de devis.
  const forms = PAGES.filter(page => /<form\b[^>]*\bdata-form\b/.test(html(page)));
  assert.deepEqual(forms, ['contact.html']);
  assert.match(html('contact.html'), /<form\b[^>]*\bdata-form action="#"[^>]*>[\s\S]*?data-form-attente hidden/);
  assert.match(html('mentions-legales.html'), /Le formulaire de demande de devis n’est pas encore en service&nbsp;: aucune information n’y est recueillie pour l’instant\./);
});

test('La réponse du propriétaire sur les avis est consignée, mots et lecture séparés', () => {
  const answers = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../docs/carte-2026-12/reponses-proprietaire.json'), 'utf8'));
  const message = id => answers.messages.find(entry => entry.id === id);
  assert.equal(message('message-c3').texte, "retire l'avis google, formulaires a la fin, mention legale a la fin , idem questions de carte je dois voir avec le gerant");
  assert.equal(message('message-c3').date, '2026-12-10');
  assert.equal(message('choix-avis').texte, 'Retirer tous les avis');
  assert.ok(message('choix-avis').question);
  const { avis, formulaires, mentions_legales: legal, questions_de_carte: carte } = answers.decisions;
  assert.deepEqual(avis.sources, ['message-c1', 'message-c3', 'choix-avis']);
  assert.equal(avis.affiches_sur_le_site, false);
  assert.match(avis.lecture, /Retirer tous les avis/);
  assert.ok(avis.points_ouverts.some(point => /chiffres à jour/.test(point)));
  for (const decision of [formulaires, legal]) { assert.ok(decision.sources.includes('message-c3')); assert.equal(decision.a_la_fin, true); assert.match(decision.lecture, /a la fin/); }
  assert.equal(carte.en_attente_du_gerant, true);
  assert.match(carte.lecture, /je dois voir avec le gerant/);
  for (const source of [avis, formulaires, legal, carte].flatMap(decision => decision.sources)) assert.ok(message(source), source);
});
