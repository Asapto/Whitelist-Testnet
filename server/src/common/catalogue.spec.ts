import { catalogueSettings, catalogueOptionId, choiceSlug, parseCatalogue, readCatalogue, readOtherCatalogue } from './catalogue';
import { priceSelectedOptions } from './product-options';
import { readFileSync } from 'fs';
import { join } from 'path';

describe('shared Whitelist catalogue', () => {
  const originalEnvironment = { ...process.env };
  afterEach(() => { process.env = { ...originalEnvironment }; });

  it('keeps unique product IDs and only the two active restaurants', () => {
    const catalogue = readCatalogue();
    const ids = catalogue.categories.flatMap((category) => category.items.map((item) => item.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(catalogue.secteurs.map((sector) => sector.id)).toEqual(['forbach', 'merlebach']);
    expect(catalogue.secteurs.find((sector) => sector.id === 'merlebach')?.nom).toBe('Freyming');
    expect(choiceSlug('Épaisse')).toBe('epaisse');
    expect(choiceSlug('4 fromages')).toBe('4-fromages');
  });

  it('keeps orders and payments closed until explicitly configured', () => {
    process.env.PRICES_VALIDATED = 'false';
    process.env.ORDERS_ENABLED = 'false';
    process.env.STRIPE_SECRET_KEY = '';
    expect(catalogueSettings()).toEqual({ tarifsValides: false, ordersEnabled: false, paymentsEnabled: false });
    process.env.PRICES_VALIDATED = 'true';
    process.env.ORDERS_ENABLED = 'true';
    expect(catalogueSettings()).toEqual({ tarifsValides: true, ordersEnabled: true, paymentsEnabled: false });
  });

  it('serves the Freyming leaflet with freyming-- IDs, distinct from every Forbach product', () => {
    const catalogue = readOtherCatalogue() as ReturnType<typeof readOtherCatalogue> & { restaurant_ids: string[] };
    const products = catalogue.categories.flatMap((category) => category.items);
    const forbach = new Set(readCatalogue().categories.flatMap((category) => category.items.map((item) => item.id)));
    // Every leaflet line available at Freyming, plus the two "à composer" articles (pâtes, raviolis), plus the
    // mousse au chocolat the owner added on 10 December 2026 (printed on the Forbach leaflet only).
    const leaflet = JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'docs', 'carte-2026-12', 'catalogue.json'), 'utf8'));
    expect(products.length).toBe(leaflet.produits.filter((product: any) => product.disponible.merlebach).length + 2 + 1);
    expect(products.length).toBe(75);
    expect(products.find((product) => product.id === 'freyming--mousse-chocolat')?.prix).toBe(leaflet.produits.find((product: any) => product.id === 'dessert-mousse-au-chocolat').prix_par_secteur.forbach.unique);
    expect(products.every((product) => /^freyming--[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.id) && !forbach.has(product.id))).toBe(true);
    expect(catalogue.categories.map((category) => category.id)).toEqual(readCatalogue().categories.map((category) => category.id));
    expect(catalogue.restaurant_ids).toEqual(['merlebach']);
    expect(catalogue.tarifs_valides).toBe(false);
  });

  // Owner's answer of 10 December 2026: same option amounts in both restaurants, calzone and thick dough also in 40x60 (+2 €).
  const SHARED = ['preparation', 'preparation-calzone', 'preparation-epaisse', 'double-pate', 'extra-legume-fromage', 'extra-viande', 'extra-saumon-saint-jacques-escargots'];
  const groupsOf = (catalogue: ReturnType<typeof readCatalogue>) => (id: string) => {
    const product = catalogue.categories.flatMap((category) => category.items).find((item) => item.id === id)!;
    return (product.options ?? []).map((key) => ({ id: key, name: catalogue.options[key].label, kind: catalogue.options[key].kind, isRequired: catalogue.options[key].isRequired,
      minChoices: catalogue.options[key].minChoices, maxChoices: catalogue.options[key].maxChoices,
      choices: catalogue.options[key].choix.map((choice) => ({ ...choice, id: `${key}--${choice.id}`, name: choice.nom })) }));
  };

  it.each([['Freyming', 'freyming--napolitaine'], ['Forbach', 'forbach--napolitaine']])('prices %s calzone and thick dough at +1 / +2 / +2 € and double dough at +2 / +4 / +6 €', (restaurant, id) => {
    const groups = groupsOf(restaurant === 'Forbach' ? readCatalogue() : readOtherCatalogue());
    const napolitaine = { name: 'Napolitaine', optionGroups: groups(id) };
    const format = napolitaine.optionGroups.find((group) => group.kind === 'format')!;
    const pick = (key: string) => format.choices.find((choice) => choice.formatKey === key)!;
    const extra = (key: string, ids: string[]) => priceSelectedOptions(napolitaine, [pick(key).id, ...ids]).delta - pick(key).priceDeltaCents;
    for (const choice of ['preparation--calzone', 'preparation--epaisse']) expect(['29', '40', '40x60'].map((key) => extra(key, [choice]))).toEqual([100, 200, 200]);
    expect(['29', '40', '40x60'].map((key) => extra(key, ['double-pate--double']))).toEqual([200, 400, 600]);
    expect(['29', '40', '40x60'].map((key) => extra(key, ['extra-legume-fromage--mozzarella']))).toEqual([100, 200, 300]);
    expect(['29', '40', '40x60'].map((key) => extra(key, ['extra-saumon-saint-jacques-escargots--noix-de-saint-jacques']))).toEqual([300, 600, 900]);
    expect(() => priceSelectedOptions(napolitaine, [pick('29').id, 'preparation--calzone', 'preparation--epaisse'])).toThrow();
  });

  it('offers calzone only where the Freyming leaflet prints a triangle, in both restaurants', () => {
    const freyming = groupsOf(readOtherCatalogue());
    const forbach = groupsOf(readCatalogue());
    const choices = (groups: ReturnType<typeof freyming>) => groups.flatMap((group) => group.choices.map((choice) => choice.id));
    expect(choices(freyming('freyming--fruits-de-mer'))).not.toContain('preparation--calzone');
    expect(freyming('freyming--flamm-carbo').some((group) => group.name === 'Préparation')).toBe(false);
    // Forbach follows the same triangles; since the owner's answer B5 its n° 27 is the Freyming Sucuk, triangle included.
    for (const id of ['forbach--bolognaise', 'forbach--orientale', 'forbach--texane', 'forbach--poivre', 'forbach--sucuk']) expect(choices(forbach(id))).toContain('preparation--calzone');
    expect(readCatalogue().categories.flatMap((category) => category.items).some((item) => item.id === 'forbach--carbo')).toBe(false);
    for (const id of ['forbach--fruits-de-mer', 'forbach--speciale']) {
      expect(choices(forbach(id)).filter((choice) => choice.startsWith('preparation'))).toEqual(['preparation-epaisse--epaisse']);
    }
    for (const id of ['forbach--bacon', 'forbach--kansas']) expect(forbach(id).some((group) => group.name === 'Préparation' || group.id === 'double-pate')).toBe(false);
    expect(choices(forbach('forbach--flamm-tradition')).filter((choice) => choice.startsWith('preparation'))).toEqual(['preparation-calzone--calzone']);
    expect(forbach('forbach--flamm-poulet').some((group) => group.name === 'Préparation')).toBe(false);
  });

  // Owner's answers A6, A7 and A10 of 10 December 2026, applied to both restaurants.
  it.each([['Forbach', 'forbach--speciale', [1050, 2100, 3000]], ['Freyming', 'freyming--speciale', [1050, 2100, 3000]]] as [string, string, number[]][])('prices %s n° 29 Spéciale: free base (tomato or cream), up to 3 included ingredients, paid supplements beyond', (restaurant, id, printed) => {
    const catalogue = restaurant === 'Forbach' ? readCatalogue() : readOtherCatalogue();
    const item = catalogue.categories.flatMap((category) => category.items).find((entry) => entry.id === id)!;
    const special = { name: item.nom, optionGroups: groupsOf(catalogue)(id) };
    expect(special.optionGroups.map((group) => group.id)).toEqual([`fmt-${printed.join('-')}`, 'speciale-base', 'speciale-inclus', 'preparation-epaisse', 'double-pate', ...SHARED.slice(4)]);
    expect(item.desc).toBe('Base sauce tomate ou crème, fromage. Jusqu’à 3 ingrédients au choix inclus ; au-delà, en supplément');
    const format = special.optionGroups[0];
    const total = (index: number, ids: string[]) => Math.round(item.prix * 100) + priceSelectedOptions(special, [format.choices[index].id, ...ids]).delta;
    const three = ['speciale-inclus--jambon', 'speciale-inclus--champignons-frais', 'speciale-inclus--saumon'];
    for (const base of ['speciale-base--sauce-tomate', 'speciale-base--creme']) {
      expect([0, 1, 2].map((index) => total(index, [base]))).toEqual(printed);
      expect([0, 1, 2].map((index) => total(index, [base, ...three]))).toEqual(printed);
    }
    // A fourth ingredient is a paid supplement: 1 / 2 / 3 €, 2 / 4 / 6 € or 3 / 6 / 9 € by format.
    const paid = ['extra-legume-fromage--olives', 'extra-viande--merguez', 'extra-saumon-saint-jacques-escargots--saumon'];
    expect([0, 1, 2].map((index) => total(index, ['speciale-base--creme', ...three, paid[0]]) - printed[index])).toEqual([100, 200, 300]);
    expect([0, 1, 2].map((index) => total(index, ['speciale-base--creme', ...three, ...paid]) - printed[index])).toEqual([600, 1200, 1800]);
    expect(() => total(0, ['speciale-base--creme', ...three, 'speciale-inclus--olives'])).toThrow();
    // While an included slot is free, the same ingredient may not be charged; escargots exist only as a supplement.
    for (const ids of [[paid[0]], [three[0], paid[1]], [three[0], three[1], paid[0]]]) expect(() => total(0, ['speciale-base--creme', ...ids])).toThrow(/ingrédients inclus encore disponibles/);
    expect(total(0, ['speciale-base--creme', 'extra-saumon-saint-jacques-escargots--escargots']) - printed[0]).toBe(300);
    expect(total(0, ['speciale-base--creme', 'speciale-inclus--olives', paid[0]]) - printed[0]).toBe(100);
    expect(item.image_exemple).toBe('Photo d’illustration : jambon, champignons, poivrons et olives, soit 3 ingrédients inclus et 1 en supplément.');
    expect(() => total(0, three)).toThrow();
    expect(() => total(0, ['speciale-base--sauce-tomate', 'speciale-base--creme'])).toThrow();
    expect(() => total(0, ['speciale-base--creme', 'preparation--calzone'])).toThrow();
    expect(catalogue.options['speciale-quatre']).toBeUndefined();
    expect(item.prix_min_cents).toBe(printed[0]);
  });

  it('carries the same halal mark and the same three names in both catalogues, and no allergen', () => {
    const forbach = readCatalogue().categories.flatMap((category) => category.items) as any[];
    const freyming = readOtherCatalogue().categories.flatMap((category) => category.items) as any[];
    const find = (items: any[], id: string) => items.find((item) => item.id === id);
    for (const [forbachId, freymingId, halal] of [['forbach--poivre', 'freyming--poivre', true], ['forbach--salade-poulet-marine-chaud', 'freyming--salade-poulet-marine', true], ['forbach--salade-ocadre', 'freyming--salade-ocadre', false]] as [string, string, boolean][]) {
      for (const item of [find(forbach, forbachId), find(freyming, freymingId)]) {
        expect(item.halal_carte).toBe(halal);
        expect(item.halal_mention).toBe(halal ? 'Viande halal' : undefined);
      }
    }
    expect([...forbach, ...freyming].filter((item) => item.halal_carte).every((item) => item.halal_mention === 'Viande halal')).toBe(true);
    for (const [forbachId, freymingId, name] of [['forbach--pizza-nutella', 'freyming--pizza-dessert', 'Pizza Nutella'], ['forbach--arancina-viande', 'freyming--arancini-viande', 'Arancini'], ['forbach--salade-poulet-marine-chaud', 'freyming--salade-poulet-marine', 'Poulet mariné']]) {
      expect([find(forbach, forbachId).nom, find(freyming, freymingId).nom]).toEqual([name, name]);
    }
    expect([...forbach, ...freyming].every((item) => item.allergens === undefined)).toBe(true);
    expect([readCatalogue().commande.delai_preparation_min, readOtherCatalogue().commande.delai_preparation_min]).toEqual([30, 30]);
  });

  it('sells the Pizza Nutella in the same three sizes in both restaurants (owner answer b20, 10 December 2026)', () => {
    const KEY = 'fmt-parts-1100-2000-3000';
    const forbach = readCatalogue();
    const freyming = readOtherCatalogue();
    const mine = forbach.categories.flatMap((category) => category.items).find((item) => item.id === 'forbach--pizza-nutella') as any;
    const theirs = freyming.categories.flatMap((category) => category.items).find((item) => item.id === 'freyming--pizza-dessert') as any;
    expect(forbach.options[KEY]).toEqual(freyming.options[KEY]);
    expect((forbach.options as any)['fmt-1100-2000']).toBeUndefined();
    expect(mine.options).toEqual([KEY, 'fruits-nutella']);
    expect(theirs.options).toEqual([KEY, 'fruit-pizza-dessert']);
    for (const item of [mine, theirs]) expect(item.prix_formats).toEqual([{ nom: '2-4 personnes', prix: 11 }, { nom: '4-8 personnes', prix: 20 }, { nom: '8-12 personnes', prix: 30 }]);
    expect([mine.nom, mine.desc, mine.image]).toEqual(['Pizza Nutella', 'Nutella, crème dessert, banane et/ou poire et/ou ananas', 'assets/img/plats/forbach/pizza-nutella.jpg']);
    // Priced as the server prices an order line: three sizes, one to three included fruits, old choices refused.
    const optionGroups = mine.options.map((key: string) => ({ id: key, name: forbach.options[key].label, kind: forbach.options[key].kind, isRequired: forbach.options[key].isRequired, minChoices: forbach.options[key].minChoices, maxChoices: forbach.options[key].maxChoices,
      choices: forbach.options[key].choix.map((choice) => ({ ...choice, id: catalogueOptionId(mine.id, key, choice.id), name: choice.nom })) }));
    const id = (key: string, choice: string) => catalogueOptionId(mine.id, key, choice);
    const total = (ids: string[]) => Math.round(mine.prix * 100) + priceSelectedOptions({ name: mine.nom, optionGroups }, ids).delta;
    for (const [size, cents] of [['2-4-personnes', 1100], ['4-8-personnes', 2000], ['8-12-personnes', 3000]] as [string, number][]) {
      expect(total([id(KEY, size), id('fruits-nutella', 'ananas')])).toBe(cents);
      expect(total([id(KEY, size), ...['banane', 'poire', 'ananas'].map((fruit) => id('fruits-nutella', fruit))])).toBe(cents);
      expect(() => total([id(KEY, size)])).toThrow();
    }
    for (const old of ['normale', 'maxi']) expect(() => total([id('fmt-1100-2000', old), id('fruits-nutella', 'banane')])).toThrow();
    expect(forbach.tarifs_valides).toBe(false);
  });

  it('keeps the shared option groups identical in both catalogues', () => {
    for (const key of ['speciale-base', 'speciale-inclus']) expect(readCatalogue().options[key]).toEqual(readOtherCatalogue().options[key]);
    const forbach = readCatalogue().options;
    const freyming = readOtherCatalogue().options;
    for (const key of SHARED) expect(forbach[key]).toEqual(freyming[key]);
    for (const options of [forbach, freyming]) expect(Object.keys(options).filter((key) => /^(preparation|double-pate|extra-|calzone)/.test(key))).toEqual(SHARED);
  });
});

describe('catalogue import validation', () => {
  const option = (extra: object = {}) => ({ label: 'Format', kind: 'format', isRequired: true, minChoices: 1, maxChoices: 1, defaut: 'f29', choix: [{ id: 'f29', nom: '29 cm', priceDeltaCents: 0, formatKey: '29' }, { id: 'f40', nom: '40 cm', priceDeltaCents: 800, formatKey: '40' }], ...extra });
  const fixture = () => ({ tarifs_valides: false, commande: readCatalogue().commande, secteurs: readCatalogue().secteurs, options: { format: option(), extra: { label: 'Suppléments', kind: 'standard', isRequired: false, minChoices: 0, maxChoices: 1, defaut: null, choix: [{ id: 'viande', nom: 'Viande', priceDeltaCents: 200, priceDeltaByFormat: { '29': 200, '40': 400 } }] } }, categories: [{ id: 'pizzas', nom: 'Pizzas', sous_titre: '', image: 'pizza.jpg', options: ['format', 'extra'], items: [{ id: 'pizza-test', nom: 'Test', desc: 'Tomate', prix: 8 }] }] });

  it('normalizes old choices while preserving their slug IDs and defaults', () => {
    const data: any = fixture();
    data.options = { pate: { label: 'Pâte', choix: ['Fine', 'Épaisse'], defaut: 'Fine' } };
    data.categories[0].options = ['pate'];
    const result = parseCatalogue(data).options.pate;
    expect(result).toMatchObject({ kind: 'standard', isRequired: true, minChoices: 1, maxChoices: 1 });
    expect(result.choix).toEqual([{ id: 'fine', nom: 'Fine', priceDeltaCents: 0, isDefault: true }, { id: 'epaisse', nom: 'Épaisse', priceDeltaCents: 0, isDefault: false }]);
  });

  it('validates rich formats and lets explicit product options replace category options', () => {
    const data: any = fixture();
    expect(parseCatalogue(data).options.format.choix[1].priceDeltaCents).toBe(800);
    data.categories[0].items[0].options = [];
    expect(parseCatalogue(data).categories[0].items[0].options).toEqual([]);
  });

  it('accepts a supplement not offered in one format only when the catalogue declares it', () => {
    const data: any = fixture();
    delete data.options.extra.choix[0].priceDeltaByFormat['40'];
    data.options.extra.choix[0].unavailableFormats = ['40'];
    expect(parseCatalogue(data).options.extra.choix[0].priceDeltaByFormat).toEqual({ '29': 200 });
  });

  it('keeps both published price tables complete: neither catalogue declares a format unavailable any more', () => {
    for (const catalogue of [readCatalogue(), readOtherCatalogue()]) {
      const choices = Object.values(catalogue.options).flatMap((option) => option.choix);
      expect(choices.some((choice) => choice.priceDeltaByFormat)).toBe(true);
      expect(choices.every((choice) => choice.unavailableFormats === undefined)).toBe(true);
    }
  });

  it('still refuses, at order time, a choice the catalogue declares unavailable in the chosen format', () => {
    const data: any = fixture();
    delete data.options.extra.choix[0].priceDeltaByFormat['40'];
    data.options.extra.choix[0].unavailableFormats = ['40'];
    const parsed = parseCatalogue(data).options;
    const optionGroups = ['format', 'extra'].map((key) => ({ id: key, name: parsed[key].label, kind: parsed[key].kind, isRequired: parsed[key].isRequired, minChoices: parsed[key].minChoices, maxChoices: parsed[key].maxChoices,
      choices: parsed[key].choix.map((choice) => ({ ...choice, id: `${key}--${choice.id}`, name: choice.nom })) }));
    expect(priceSelectedOptions({ name: 'Test', optionGroups }, ['format--f29', 'extra--viande']).delta).toBe(200);
    expect(() => priceSelectedOptions({ name: 'Test', optionGroups }, ['format--f40', 'extra--viande'])).toThrow();
  });

  it.each(['unknown-reference', 'missing-map-key', 'mistyped-map-key', 'unavailable-format-also-priced', 'unavailable-format-without-map', 'unavailable-format-unknown', 'map-without-product-format', 'required-choice-missing-in-a-format', 'duplicate-id', 'format-limits', 'bad-price', 'bad-default', 'unsafe-id', 'unknown-product-format',
    'delivery-former-single-fee', 'delivery-without-tiers', 'delivery-not-starting-at-zero', 'delivery-unsorted-bounds', 'delivery-fraction-of-a-cent', 'delivery-unknown-key'])('fails closed before seed for %s', (scenario) => {
    const data: any = fixture();
    if (scenario === 'unknown-reference') data.categories[0].items[0].options = ['absent'];
    if (scenario === 'missing-map-key') delete data.options.extra.choix[0].priceDeltaByFormat['40'];
    if (scenario === 'mistyped-map-key') data.options.extra.choix[0].priceDeltaByFormat['4o'] = 400;
    if (scenario === 'unavailable-format-also-priced') data.options.extra.choix[0].unavailableFormats = ['40'];
    if (scenario === 'unavailable-format-without-map') { delete data.options.extra.choix[0].priceDeltaByFormat; data.options.extra.choix[0].unavailableFormats = ['40']; }
    if (scenario === 'unavailable-format-unknown') data.options.extra.choix[0].unavailableFormats = ['60'];
    if (scenario === 'map-without-product-format') data.options.extra.choix[0].priceDeltaByFormat = { '40x60': 600 };
    if (scenario === 'required-choice-missing-in-a-format') { data.options.extra.isRequired = true; data.options.extra.minChoices = 1; delete data.options.extra.choix[0].priceDeltaByFormat['40']; data.options.extra.choix[0].unavailableFormats = ['40']; }
    if (scenario === 'duplicate-id') data.categories[0].items.push({ ...data.categories[0].items[0] });
    if (scenario === 'format-limits') data.options.format.maxChoices = 2;
    if (scenario === 'bad-price') data.options.extra.choix[0].priceDeltaCents = -100;
    if (scenario === 'bad-default') data.options.format.defaut = 'absent';
    if (scenario === 'unsafe-id') data.options.format.choix[0].id = '../bad';
    if (scenario === 'unknown-product-format') data.categories[0].items[0].options = ['extra'];
    data.secteurs = structuredClone(data.secteurs);
    const delivery = data.secteurs[1].livraison;
    if (scenario === 'delivery-former-single-fee') data.secteurs[1].livraison = { frais: 2.5, minimum: 15, gratuite_des: 30 };
    if (scenario === 'delivery-without-tiers') delivery.paliers = [];
    if (scenario === 'delivery-not-starting-at-zero') delivery.paliers = delivery.paliers.slice(1);
    if (scenario === 'delivery-unsorted-bounds') delivery.paliers = [delivery.paliers[0], delivery.paliers[2], delivery.paliers[1]];
    if (scenario === 'delivery-fraction-of-a-cent') delivery.paliers[1].frais = 4.005;
    if (scenario === 'delivery-unknown-key') delivery.paliers[1].jusqua = 30;
    expect(() => parseCatalogue(data)).toThrow('Catalogue invalide');
  });

  it('keeps stable explicit IDs within the transport limit', () => {
    expect(catalogueOptionId('pizza-test', 'format', 'f29')).toBe('pizza-test--format--f29');
    const long = catalogueOptionId('p'.repeat(90), 'format', 'f29');
    expect(long).toHaveLength(100);
    expect(catalogueOptionId('p'.repeat(90), 'format', 'f29')).toBe(long);
    expect(catalogueOptionId('p'.repeat(90), 'format', 'f40')).not.toBe(long);
  });
});
