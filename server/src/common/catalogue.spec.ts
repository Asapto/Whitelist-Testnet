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

  it('prices Freyming calzone and thick dough in 29 and 40 cm only, never in 40x60', () => {
    const catalogue = readOtherCatalogue();
    const groups = (id: string) => {
      const product = catalogue.categories.flatMap((category) => category.items).find((item) => item.id === id)!;
      return (product.options ?? []).map((key) => ({ id: key, name: catalogue.options[key].label, kind: catalogue.options[key].kind, isRequired: catalogue.options[key].isRequired,
        minChoices: catalogue.options[key].minChoices, maxChoices: catalogue.options[key].maxChoices,
        choices: catalogue.options[key].choix.map((choice) => ({ ...choice, id: `${key}--${choice.id}`, name: choice.nom })) }));
    };
    const napolitaine = { name: 'Napolitaine', optionGroups: groups('freyming--napolitaine') };
    const format = napolitaine.optionGroups.find((group) => group.kind === 'format')!;
    const pick = (key: string) => format.choices.find((choice) => choice.formatKey === key)!;
    expect(priceSelectedOptions(napolitaine, [pick('29').id, 'preparation--calzone']).delta).toBe(100);
    expect(priceSelectedOptions(napolitaine, [pick('40').id, 'preparation--epaisse']).delta).toBe(pick('40').priceDeltaCents + 200);
    for (const choice of ['preparation--calzone', 'preparation--epaisse']) expect(() => priceSelectedOptions(napolitaine, [pick('40x60').id, choice])).toThrow();
    expect(() => priceSelectedOptions(napolitaine, [pick('29').id, 'preparation--calzone', 'preparation--epaisse'])).toThrow();
    expect(priceSelectedOptions(napolitaine, [pick('40x60').id, 'double-pate--double']).delta).toBe(pick('40x60').priceDeltaCents + 600);
    // No triangle on the leaflet: calzone is not a choice at all.
    expect(groups('freyming--fruits-de-mer').flatMap((group) => group.choices.map((choice) => choice.id))).not.toContain('preparation--calzone');
    expect(groups('freyming--flamm-carbo').some((group) => group.name === 'Préparation')).toBe(false);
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

  it('keeps Forbach price tables complete: no format is declared unavailable there', () => {
    const choices = Object.values(readCatalogue().options).flatMap((option) => option.choix);
    expect(choices.some((choice) => choice.priceDeltaByFormat)).toBe(true);
    expect(choices.every((choice) => choice.unavailableFormats === undefined)).toBe(true);
  });

  it('declares 40x60 unavailable at Freyming for calzone and thick dough only', () => {
    const declared = Object.entries(readOtherCatalogue().options).flatMap(([key, option]) => option.choix.filter((choice) => choice.unavailableFormats).map((choice) => `${key}/${choice.id}:${choice.unavailableFormats}`));
    expect(declared).toEqual(['preparation/calzone:40x60', 'preparation/epaisse:40x60', 'preparation-calzone/calzone:40x60', 'preparation-epaisse/epaisse:40x60']);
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
