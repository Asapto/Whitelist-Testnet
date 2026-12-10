import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { createHash } from 'crypto';
import { isFormatPriceMap, isPriceCents } from './product-options';
import { tiersFromCatalogue } from './delivery-fee';

export type CatalogueChoice = {
  id: string; nom: string; priceDeltaCents: number; isDefault: boolean;
  formatKey?: string; priceDeltaByFormat?: Record<string, number>;
  /** Import-time declaration only: formats in which the printed menu gives no amount, so the choice is not offered there. */
  unavailableFormats?: string[];
};
export type CatalogueOption = {
  label: string; kind: 'standard' | 'format'; isRequired: boolean; minChoices: number;
  maxChoices: number; defaut: string | string[] | null; choix: CatalogueChoice[];
};
export type CatalogueProduct = {
  id: string; nom: string; desc: string; prix: number; image?: string; image_alt?: string;
  populaire?: boolean; allergens?: string[]; options?: string[];
  prix_formats?: { nom: string; prix: number }[]; prix_min_cents?: number;
  numero?: number | null; halal_carte?: boolean;
};

export type WhitelistMenu = {
  tarifs_valides: boolean;
  commande: { delai_preparation_min: number; pas_creneau_min: number; jours_a_l_avance: number };
  secteurs: { id: string; nom: string; restaurant: string; adresse: string; telephone: string; codes_postaux: string[]; modes: string[]; /** Delivery-fee schedule: `paliers[].des` is an inclusive lower bound of the order amount, in euros. */
  livraison: { minimum: number; paliers: { des: number; frais: number }[] }; horaires: { midi: string[]; soir: string[]; ferme_midi: number[] } }[];
  options: Record<string, CatalogueOption>;
  categories: { id: string; nom: string; sous_titre: string; image: string; options?: string[]; items: CatalogueProduct[] }[];
};

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const identifier = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(value);
const text = (value: unknown, maximum = 3000): value is string => typeof value === 'string' && value.length <= maximum;
const fail = (path: string): never => { throw new Error(`Catalogue invalide : ${path}.`); };

/** Validate before any seed write; legacy string choices are normalized without changing their IDs. */
export function parseCatalogue(value: unknown): WhitelistMenu {
  if (!object(value) || typeof value.tarifs_valides !== 'boolean' || !object(value.commande)
    || !Array.isArray(value.secteurs) || !value.secteurs.length || !object(value.options)
    || !Array.isArray(value.categories) || !value.categories.length) fail('structure');
  const raw = value as Record<string, any>;
  const options: Record<string, CatalogueOption> = Object.create(null);
  for (const [key, option] of Object.entries(raw.options) as [string, any][]) {
    if (!identifier(key) || !object(option) || !text(option.label, 150)
      || !Array.isArray(option.choix) || !option.choix.length || option.choix.length > 100) fail(`options.${key}`);
    const legacy = option.choix.every((choice: unknown) => typeof choice === 'string');
    if (!legacy && option.choix.some((choice: unknown) => !object(choice))) fail(`options.${key}.choix`);
    const kind = option.kind ?? 'standard';
    const isRequired = option.isRequired ?? true;
    const minChoices = option.minChoices ?? (isRequired ? 1 : 0);
    const maxChoices = option.maxChoices ?? 1;
    if (!['standard', 'format'].includes(kind) || typeof isRequired !== 'boolean'
      || !Number.isInteger(minChoices) || !Number.isInteger(maxChoices) || minChoices < 0
      || maxChoices < Math.max(minChoices, isRequired ? 1 : 0) || maxChoices > option.choix.length
      || (kind === 'format' && (!isRequired || minChoices !== 1 || maxChoices !== 1))) fail(`options.${key}.limites`);
    const defaults: unknown[] = option.defaut == null ? [] : Array.isArray(option.defaut) ? option.defaut : [option.defaut];
    if (defaults.some((entry) => typeof entry !== 'string') || new Set(defaults).size !== defaults.length) fail(`options.${key}.defaut`);
    const choix: CatalogueChoice[] = option.choix.map((entry: unknown) => {
      const choice: any = legacy ? { id: choiceSlug(entry as string), nom: entry, priceDeltaCents: 0 } : entry;
      if (!object(choice) || !identifier(choice.id) || !text(choice.nom, 150) || !isPriceCents(choice.priceDeltaCents)
        || (choice.isDefault !== undefined && typeof choice.isDefault !== 'boolean')
        || (choice.formatKey != null && (!text(choice.formatKey, 30) || !/^[a-z0-9][a-z0-9_-]*$/.test(choice.formatKey)))
        || (choice.priceDeltaByFormat != null && !isFormatPriceMap(choice.priceDeltaByFormat))
        || (choice.unavailableFormats !== undefined && (!Array.isArray(choice.unavailableFormats) || !choice.unavailableFormats.length
          || choice.priceDeltaByFormat == null || new Set(choice.unavailableFormats).size !== choice.unavailableFormats.length
          || choice.unavailableFormats.some((format: unknown) => typeof format !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,29}$/.test(format) || Object.hasOwn(choice.priceDeltaByFormat as object, format))))
        || (kind === 'format' && (!choice.formatKey || choice.priceDeltaByFormat != null))
        || (kind !== 'format' && choice.formatKey != null)) fail(`options.${key}.choix`);
      return { ...choice, isDefault: choice.isDefault ?? defaults.includes(legacy ? choice.nom : choice.id) } as CatalogueChoice;
    });
    if (new Set(choix.map((choice) => choice.id)).size !== choix.length
      || (kind === 'format' && new Set(choix.map((choice) => choice.formatKey)).size !== choix.length)
      || defaults.some((entry) => !choix.some((choice) => (legacy ? choice.nom : choice.id) === entry))) fail(`options.${key}.doublons-ou-defaut`);
    const defaultCount = choix.filter((choice) => choice.isDefault).length;
    if (defaultCount > maxChoices || (defaultCount > 0 && defaultCount < minChoices)) fail(`options.${key}.defaut`);
    const defaut = legacy && option.defaut != null ? (Array.isArray(option.defaut) ? option.defaut.map(choiceSlug) : choiceSlug(option.defaut)) : option.defaut ?? null;
    options[key] = { label: option.label, kind, isRequired, minChoices, maxChoices, defaut, choix };
  }
  // A mistyped format key would silently drop a supplement: every key must be a format that exists in this catalogue.
  const knownFormats = new Set(Object.values(options).filter((option) => option.kind === 'format').flatMap((option) => option.choix.map((choice) => choice.formatKey!)));
  for (const [key, option] of Object.entries(options)) for (const choice of option.choix) {
    if ([...Object.keys(choice.priceDeltaByFormat ?? {}), ...(choice.unavailableFormats ?? [])].some((format) => !knownFormats.has(format))) fail(`options.${key}.format-inconnu`);
  }
  const references = (keys: unknown, path: string): string[] => {
    if (!Array.isArray(keys) || keys.some((key) => !identifier(key) || !Object.hasOwn(options, key))
      || new Set(keys).size !== keys.length) fail(path);
    return keys as string[];
  };
  const categoryIds = new Set<string>();
  const productIds = new Set<string>();
  for (const category of raw.categories) {
    if (!object(category) || !identifier(category.id) || categoryIds.has(category.id) || !text(category.nom, 150)
      || !text(category.sous_titre) || !text(category.image, 500) || !Array.isArray(category.items)) fail('categories');
    categoryIds.add(category.id);
    const categoryOptions = category.options === undefined ? [] : references(category.options, `${category.id}.options`);
    for (const product of category.items as any[]) {
      if (!object(product) || !identifier(product.id) || productIds.has(product.id) || !text(product.nom, 150)
        || !text(product.desc) || typeof product.prix !== 'number' || !Number.isFinite(product.prix)
        || product.prix <= 0 || !isPriceCents(Math.round(product.prix * 100))
        || (product.prix_min_cents !== undefined && !isPriceCents(product.prix_min_cents))
        || (product.prix_min_cents !== undefined && (product.prix_min_cents as number) < Math.round(product.prix * 100))
        || (product.numero != null && (!Number.isInteger(product.numero) || (product.numero as number) < 1))
        || (product.halal_carte !== undefined && typeof product.halal_carte !== 'boolean')
        || (product.prix_formats !== undefined && (!Array.isArray(product.prix_formats) || product.prix_formats.some((format) => !object(format) || !text(format.nom, 100) || typeof format.prix !== 'number' || format.prix <= 0 || !isPriceCents(Math.round(format.prix * 100)))))
        || (product.image !== undefined && !text(product.image, 500))
        || (product.allergens !== undefined && (!Array.isArray(product.allergens) || product.allergens.some((a) => !text(a, 100))))) fail(`${category.id}.produit`);
      productIds.add(product.id);
      const keys = product.options === undefined ? categoryOptions : references(product.options, `${product.id}.options`);
      const groups = keys.map((key) => options[key]);
      const formats = groups.filter((group) => group.kind === 'format');
      if (formats.length > 1) fail(`${product.id}.formats`);
      // Strict by default: a price map covers every format of the product. The only exception is a format the
      // catalogue declares in unavailableFormats ("not offered there"); no amount is ever guessed for it.
      const offered = (choice: CatalogueChoice, formatKey: string) => !choice.priceDeltaByFormat || Object.hasOwn(choice.priceDeltaByFormat, formatKey);
      for (const group of groups) {
        if (group.kind === 'format') continue;
        for (const choice of group.choix) {
          if (choice.priceDeltaByFormat && (!formats.length || !formats[0].choix.some((format) => offered(choice, format.formatKey!))
            || formats[0].choix.some((format) => !offered(choice, format.formatKey!) && !(choice.unavailableFormats ?? []).includes(format.formatKey!)))) fail(`${product.id}.prix-par-format`);
        }
        const required = Math.max(group.minChoices, group.isRequired ? 1 : 0);
        if (required && formats.length && formats[0].choix.some((format) => group.choix.filter((choice) => offered(choice, format.formatKey!)).length < required)) fail(`${product.id}.prix-par-format`);
      }
    }
  }
  // These existing operational settings remain untouched, but malformed values never reach the seed.
  const sectorIds = new Set<string>();
  for (const sector of raw.secteurs) {
    if (!object(sector) || !identifier(sector.id) || sectorIds.has(sector.id) || !text(sector.nom, 150)
      || !text(sector.restaurant, 150) || !text(sector.adresse, 500) || !text(sector.telephone, 50)
      || !Array.isArray(sector.codes_postaux) || !sector.codes_postaux.length || sector.codes_postaux.some((code) => typeof code !== 'string' || !/^\d{5}$/.test(code))
      || !Array.isArray(sector.modes) || sector.modes.some((mode) => !['emporter', 'livraison'].includes(mode))
      || !object(sector.livraison) || typeof sector.livraison.minimum !== 'number' || !isPriceCents(Math.round(sector.livraison.minimum * 100))
      || !object(sector.horaires)) fail('secteurs');
    // Fee schedule by order amount: starts at 0, strictly increasing bounds, amounts in whole cents. The former
    // single-fee keys are refused so an old catalogue cannot be imported half-understood.
    const delivery = sector.livraison as Record<string, any>;
    const exactCents = (amount: unknown) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6 && isPriceCents(Math.round(amount * 100));
    if (Object.keys(delivery).some((key) => !['minimum', 'paliers'].includes(key)) || !Array.isArray(delivery.paliers)
      || delivery.paliers.some((tier: unknown) => !object(tier) || Object.keys(tier).some((key) => !['des', 'frais'].includes(key)) || !exactCents(tier.des) || !exactCents(tier.frais))) fail(`${sector.id}.livraison`);
    try { tiersFromCatalogue(delivery.paliers); } catch { fail(`${sector.id}.livraison`); }
    sectorIds.add(sector.id);
    for (const key of ['midi', 'soir']) {
      const period = sector.horaires[key];
      if (!Array.isArray(period) || period.length !== 2 || period.some((time) => typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) || period[0] >= period[1]) fail(`${sector.id}.horaires`);
    }
    if (!Array.isArray(sector.horaires.ferme_midi) || sector.horaires.ferme_midi.some((day: number) => !Number.isInteger(day) || day < 0 || day > 6)) fail(`${sector.id}.horaires`);
  }
  return { ...raw, options } as WhitelistMenu;
}

/** The original Whitelist catalogue is shared by the website, seed and API. */
function cataloguePath(): string {
  const file = [
    process.env.CATALOGUE_PATH,
    join(process.cwd(), '..', 'web', 'assets', 'data', 'menu.json'),
    join(__dirname, '..', '..', '..', '..', 'web', 'assets', 'data', 'menu.json'),
  ].find((candidate): candidate is string => !!candidate && existsSync(candidate));
  if (!file) throw new Error('Catalogue Whitelist introuvable : conservez server/ et web/ côte à côte.');
  return file;
}

export function readCatalogue(): WhitelistMenu {
  return parseCatalogue(JSON.parse(readFileSync(cataloguePath(), 'utf8')));
}

export function readOtherCatalogue(): WhitelistMenu {
  const file = process.env.OTHER_CATALOGUE_PATH || join(dirname(cataloguePath()), 'menu-autres.json');
  if (!existsSync(file)) throw new Error('Catalogue des autres restaurants introuvable : menu-autres.json.');
  return parseCatalogue(JSON.parse(readFileSync(file, 'utf8')));
}

export const choiceSlug = (value: string): string => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

/** Preserve readable explicit IDs, with a deterministic hash suffix for the API's 100-character limit. */
export function catalogueOptionId(...parts: string[]): string {
  const id = parts.join('--');
  return id.length <= 100 ? id : `${id.slice(0, 79)}--${createHash('sha256').update(id).digest('hex').slice(0, 19)}`;
}

export function catalogueSettings() {
  const tarifsValides = readCatalogue().tarifs_valides === true || process.env.PRICES_VALIDATED === 'true';
  return {
    tarifsValides,
    ordersEnabled: tarifsValides && process.env.ORDERS_ENABLED === 'true',
    paymentsEnabled: tarifsValides && process.env.ORDERS_ENABLED === 'true'
      && /^(sk|rk)[a-z]{0,2}_(test|live)_[A-Za-z0-9]{20,}$/.test((process.env.STRIPE_SECRET_KEY || '').trim())
      && (/^whsec_[A-Za-z0-9]{20,}$/.test((process.env.STRIPE_WEBHOOK_SECRET || '').trim()) || process.env.STRIPE_AUTO_REGISTER === 'true'),
  };
}
