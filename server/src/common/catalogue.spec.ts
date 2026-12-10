import { catalogueSettings, catalogueOptionId, choiceSlug, parseCatalogue, readCatalogue, readOtherCatalogue } from './catalogue';
import { createHash } from 'crypto';

describe('shared Whitelist catalogue', () => {
  const originalEnvironment = { ...process.env };
  afterEach(() => { process.env = { ...originalEnvironment }; });

  it('keeps unique product IDs and only the two active restaurants', () => {
    const catalogue = readCatalogue();
    const ids = catalogue.categories.flatMap((category) => category.items.map((item) => item.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(catalogue.secteurs.map((sector) => sector.id)).toEqual(['forbach', 'merlebach']);
    expect(catalogue.secteurs.find((sector) => sector.id === 'merlebach')?.nom).toBe('Betting');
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

  it('keeps all 44 Betting products, prices, options and IDs unchanged', () => {
    const catalogue = readOtherCatalogue() as ReturnType<typeof readOtherCatalogue> & { restaurant_ids: string[] };
    const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
    // Product data is byte-for-byte equivalent after parsing, including photo paths.
    expect(catalogue.categories.reduce((total, category) => total + category.items.length, 0)).toBe(44);
    expect(digest(catalogue.categories)).toBe('3034fabf4a9b0205293adf76d8d45b47d778ba164018c0d10cb32b819dec0473');
    expect(catalogue.restaurant_ids).toEqual(['merlebach']);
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

  it.each(['unknown-reference', 'missing-map-key', 'duplicate-id', 'format-limits', 'bad-price', 'bad-default', 'unsafe-id', 'unknown-product-format'])('fails closed before seed for %s', (scenario) => {
    const data: any = fixture();
    if (scenario === 'unknown-reference') data.categories[0].items[0].options = ['absent'];
    if (scenario === 'missing-map-key') delete data.options.extra.choix[0].priceDeltaByFormat['40'];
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
