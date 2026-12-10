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
    // Every leaflet line available at Freyming, plus the two "à composer" articles (pâtes, raviolis).
    const leaflet = JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'docs', 'carte-2026-12', 'catalogue.json'), 'utf8'));
    expect(products.length).toBe(leaflet.produits.filter((product: any) => product.disponible.merlebach).length + 2);
    expect(products.length).toBe(74);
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
    // Forbach follows the same triangles; its n° 27 Carbo is not on the Freyming leaflet and keeps no calzone.
    for (const id of ['forbach--bolognaise', 'forbach--orientale', 'forbach--texane', 'forbach--poivre']) expect(choices(forbach(id))).toContain('preparation--calzone');
    for (const id of ['forbach--fruits-de-mer', 'forbach--carbo', 'forbach--speciale']) {
      expect(choices(forbach(id)).filter((choice) => choice.startsWith('preparation'))).toEqual(['preparation-epaisse--epaisse']);
    }
    for (const id of ['forbach--bacon', 'forbach--kansas']) expect(forbach(id).some((group) => group.name === 'Préparation' || group.id === 'double-pate')).toBe(false);
    expect(choices(forbach('forbach--flamm-tradition')).filter((choice) => choice.startsWith('preparation'))).toEqual(['preparation-calzone--calzone']);
    expect(forbach('forbach--flamm-poulet').some((group) => group.name === 'Préparation')).toBe(false);
  });

  it('keeps the shared option groups identical in both catalogues', () => {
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

  it.each(['unknown-reference', 'missing-map-key', 'mistyped-map-key', 'unavailable-format-also-priced', 'unavailable-format-without-map', 'unavailable-format-unknown', 'map-without-product-format', 'required-choice-missing-in-a-format', 'duplicate-id', 'format-limits', 'bad-price', 'bad-default', 'unsafe-id', 'unknown-product-format'])('fails closed before seed for %s', (scenario) => {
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
