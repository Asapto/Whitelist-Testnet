import { priceSelectedOptions, PricedChoice, PricedGroup } from './product-options';

const choice = (id: string, priceDeltaCents = 0, extra: Partial<PricedChoice> = {}): PricedChoice => ({ id, name: id, priceDeltaCents, ...extra });
const group = (id: string, choices: PricedChoice[], extra: Partial<PricedGroup> = {}): PricedGroup => ({ id, name: id, isRequired: false, minChoices: 0, maxChoices: choices.length, choices, ...extra });
const format = () => group('Format', [choice('29', 0, { formatKey: '29' }), choice('40', 800, { formatKey: '40' }), choice('40x60', 1500, { formatKey: '40x60' })], { kind: 'format', isRequired: true, minChoices: 1, maxChoices: 1 });
const price = (optionGroups: PricedGroup[], ids: string[]) => priceSelectedOptions({ name: 'Pizza', optionGroups }, ids);

describe('persisted option pricing', () => {
  it.each([['29', 200], ['40', 1200], ['40x60', 2100]])('replaces the flat supplement with the %s format amount', (key, delta) => {
    const result = price([format(), group('Supplements', [choice('viande', 999, { priceDeltaByFormat: { '29': 200, '40': 400, '40x60': 600 } })])], [key as string, 'viande']);
    expect(result.delta).toBe(delta);
    expect(result.chosen.find((entry) => entry.choiceName === 'viande')?.priceDeltaCents).toBe((delta as number) - ({ '29': 0, '40': 800, '40x60': 1500 }[key] ?? 0));
  });

  it('refuses missing, duplicate and foreign format selections', () => {
    for (const ids of [[], ['29', '40'], ['unknown']]) expect(() => price([format()], ids)).toThrow();
    expect(() => price([format(), group('Extra', [choice('meat', 200, { priceDeltaByFormat: { '29': 200 } })])], ['40', 'meat'])).toThrow();
    expect(() => price([group('Extra', [choice('meat', 200, { priceDeltaByFormat: { '29': 200 } })])], ['meat'])).toThrow();
  });

  it('restricts Bacon/Kansas to their persisted format and rejects an absent Calzone', () => {
    const bacon = group('Format', [choice('29', 0, { formatKey: '29' })], { kind: 'format', isRequired: true, minChoices: 1, maxChoices: 1 });
    expect(price([bacon], ['29']).delta).toBe(0);
    for (const ids of [['40'], ['29', 'calzone'], ['29', 'double-pate']]) expect(() => price([bacon], ids)).toThrow();
  });

  it('requires exactly four ingredients and sums optional fixed supplements once', () => {
    const ingredients = group('Quatre ingrédients', ['jambon', 'champignons', 'poivrons', 'olives', 'anchois'].map((id) => choice(id)), { isRequired: true, minChoices: 4, maxChoices: 4 });
    const extras = group('Extra', [choice('calzone', 100), choice('double', 200)]);
    expect(price([ingredients, extras], ['jambon', 'champignons', 'poivrons', 'olives', 'calzone', 'double']).delta).toBe(300);
    for (const ids of [['jambon'], ['jambon', 'champignons', 'poivrons', 'olives', 'anchois']]) expect(() => price([ingredients], ids)).toThrow();
  });

  it('prices the Spéciale rule: one required free base, zero to three free ingredients, paid supplements beyond', () => {
    const base = group('Base', [choice('sauce-tomate'), choice('creme')], { isRequired: true, minChoices: 1, maxChoices: 1 });
    const included = group('Inclus', ['jambon', 'champignons', 'poivrons', 'olives'].map((id) => choice(id)), { minChoices: 0, maxChoices: 3 });
    const paid = group('Suppléments', [choice('olives-en-plus', 100, { priceDeltaByFormat: { '29': 100, '40': 200, '40x60': 300 } }), choice('merguez-en-plus', 200, { priceDeltaByFormat: { '29': 200, '40': 400, '40x60': 600 } })]);
    const groups = [format(), base, included, paid];
    // Base only, in each format: nothing but the format delta.
    expect(['29', '40', '40x60'].map((key) => price(groups, [key, 'creme']).delta)).toEqual([0, 800, 1500]);
    // One, two or three included ingredients stay free.
    expect(price(groups, ['29', 'sauce-tomate', 'jambon']).delta).toBe(0);
    expect(price(groups, ['40', 'sauce-tomate', 'jambon', 'champignons', 'poivrons']).delta).toBe(800);
    // The fourth ingredient is a paid supplement at the format's amount.
    expect(['29', '40', '40x60'].map((key) => price(groups, [key, 'creme', 'jambon', 'champignons', 'poivrons', 'olives-en-plus', 'merguez-en-plus']).delta)).toEqual([300, 1400, 2400]);
    // Refused: a fourth included ingredient, no base, both bases.
    for (const ids of [['29', 'creme', 'jambon', 'champignons', 'poivrons', 'olives'], ['29', 'jambon'], ['29', 'sauce-tomate', 'creme']]) expect(() => price(groups, ids)).toThrow();
  });

  it('refuses a paid supplement for an ingredient that still fits in a free included slot', () => {
    const included = group('Inclus', ['Jambon', 'Olives', 'Merguez', 'Œuf'].map((name) => choice(`inclus-${name}`, 0, { name })), { minChoices: 0, maxChoices: 3 });
    const paid = group('Suppléments', [choice('extra-olives', 100, { name: 'Olives', priceDeltaByFormat: { '29': 100, '40': 200, '40x60': 300 } }), choice('extra-merguez', 200, { name: ' merguez ' }), choice('extra-escargots', 300, { name: 'Escargots' })]);
    const groups = [format(), included, paid];
    // Free slots left: the same ingredient may not be charged, whatever the format and however many slots are used.
    for (const ids of [['29', 'extra-olives'], ['40x60', 'extra-olives'], ['29', 'inclus-Jambon', 'extra-merguez'], ['29', 'inclus-Jambon', 'inclus-Œuf', 'extra-olives']]) {
      expect(() => price(groups, ids)).toThrow(/ingrédients inclus encore disponibles/);
    }
    // Accepted: three slots used; an ingredient that is not on the included list; a second, paid portion.
    expect(price(groups, ['29', 'inclus-Jambon', 'inclus-Merguez', 'inclus-Œuf', 'extra-olives']).delta).toBe(100);
    expect(price(groups, ['29', 'extra-escargots']).delta).toBe(300);
    expect(price(groups, ['29', 'inclus-Olives', 'extra-olives']).delta).toBe(100);
    // Not an included group: every choice ticked allowed, or a paid choice inside.
    const open = group('Garnitures', ['Jambon', 'Olives'].map((name) => choice(`g-${name}`, 0, { name })));
    expect(price([format(), open, paid], ['29', 'extra-olives']).delta).toBe(100);
  });

  it('requires sauce and a free first cheese, then charges 50 for the optional second cheese', () => {
    const groups = [
      group('Sauce', [choice('tomate', 100), choice('scampi', 500)], { isRequired: true, minChoices: 1, maxChoices: 1 }),
      group('Fromage inclus', [choice('mozzarella')], { isRequired: true, minChoices: 1, maxChoices: 1 }),
      group('Deuxième fromage', [choice('mozzarella-2', 50)], { maxChoices: 1 }),
    ];
    expect(price(groups, ['tomate', 'mozzarella']).delta).toBe(100);
    expect(price(groups, ['scampi', 'mozzarella', 'mozzarella-2']).delta).toBe(550);
    expect(() => price(groups, ['mozzarella'])).toThrow();
    expect(() => price(groups, ['tomate', 'mozzarella-2'])).toThrow();
  });

  it('supports the three Nutella sizes and one to three included fruits', () => {
    const groups = [group('Format', [choice('2-4-personnes', 0, { formatKey: '2-4' }), choice('4-8-personnes', 900, { formatKey: '4-8' }), choice('8-12-personnes', 1900, { formatKey: '8-12' })], { kind: 'format', isRequired: true, minChoices: 1, maxChoices: 1 }), group('Fruits', ['banane', 'poire', 'ananas'].map((id) => choice(id)), { isRequired: true, minChoices: 1, maxChoices: 3 })];
    expect(price(groups, ['2-4-personnes', 'ananas']).delta).toBe(0);
    expect(price(groups, ['4-8-personnes', 'banane', 'poire', 'ananas']).delta).toBe(900);
    expect(price(groups, ['8-12-personnes', 'banane']).delta).toBe(1900);
    expect(price(groups, ['8-12-personnes', 'banane', 'poire', 'ananas']).delta).toBe(1900);
    expect(() => price(groups, ['8-12-personnes'])).toThrow();
    expect(() => price(groups, ['2-4-personnes', '8-12-personnes', 'banane'])).toThrow();
    // Old cart lines (owner's answer b20, 10 December 2026): the former two-size choices no longer exist.
    expect(() => price(groups, ['maxi', 'banane'])).toThrow();
    expect(() => price(groups, ['normale', 'banane'])).toThrow();
  });

  it.each([-1, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER])('rejects invalid persisted flat prices %s', (value) => {
    expect(() => price([group('Extra', [choice('x', value)])], ['x'])).toThrow();
  });

  it.each([[], { '40': -1 }, { '40': 1.5 }, { '40': null }, { '__proto__': 100 }])('rejects malformed or unavailable format maps %j', (map) => {
    expect(() => price([format(), group('Extra', [choice('x', 100, { priceDeltaByFormat: map })])], ['40', 'x'])).toThrow();
  });

  it('rejects duplicate choice IDs and malformed format configuration', () => {
    expect(() => price([group('Extra', [choice('x')])], ['x', 'x'])).toThrow();
    expect(() => price([group('Extra', [choice('x'), choice('x')])], ['x'])).toThrow();
    expect(() => price([format(), format()], ['29'])).toThrow();
    const broken = format(); broken.minChoices = 0;
    expect(() => price([broken], ['29'])).toThrow();
  });
});
