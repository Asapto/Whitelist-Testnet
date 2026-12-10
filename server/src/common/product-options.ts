import { BadRequestException } from '@nestjs/common';

export type PricedChoice = {
  id: string;
  name: string;
  priceDeltaCents: number;
  formatKey?: string | null;
  priceDeltaByFormat?: unknown;
};
export type PricedGroup = {
  id: string;
  name: string;
  kind?: string;
  isRequired: boolean;
  minChoices: number;
  maxChoices: number;
  choices: PricedChoice[];
};

export const isPriceCents = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 10000000;

export function isFormatPriceMap(value: unknown): value is Record<string, number> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length > 0 && Object.keys(value).length <= 20
    && Object.entries(value).every(([key, price]) => /^[a-z0-9][a-z0-9_-]{0,29}$/.test(key) && isPriceCents(price));
}

/** A multi-choice group, capped below its list, whose choices are all free: « jusqu'à N ingrédients inclus ». */
export const isIncludedGroup = (group: PricedGroup) => (group.kind ?? 'standard') === 'standard'
  && group.maxChoices > 1 && group.maxChoices < group.choices.length
  && group.choices.every((choice) => choice.priceDeltaCents === 0 && choice.priceDeltaByFormat == null);

/** Use only the persisted catalogue. A format map replaces, never adds to, the flat delta. */
export function priceSelectedOptions(product: { name: string; optionGroups: PricedGroup[] }, choiceIds: string[]) {
  const invalid = () => new BadRequestException(`${product.name} : options ou tarifs invalides, veuillez vérifier votre sélection.`);
  const groups = product.optionGroups;
  if (!Array.isArray(groups) || new Set(choiceIds).size !== choiceIds.length) throw invalid();
  const allChoices = groups.flatMap((group) => group.choices);
  if (new Set(allChoices.map((choice) => choice.id)).size !== allChoices.length) throw invalid();
  if (choiceIds.some((id) => !allChoices.some((choice) => choice.id === id))) throw invalid();
  const formatGroups = groups.filter((group) => group.kind === 'format');
  if (formatGroups.length > 1) throw invalid();
  for (const group of groups) {
    if (!['standard', 'format'].includes(group.kind ?? 'standard')
      || !Number.isInteger(group.minChoices) || !Number.isInteger(group.maxChoices)
      || group.minChoices < 0 || group.maxChoices < group.minChoices || group.maxChoices > group.choices.length) throw invalid();
    const count = group.choices.filter((choice) => choiceIds.includes(choice.id)).length;
    if ((group.isRequired && count < Math.max(1, group.minChoices)) || count < group.minChoices || count > group.maxChoices) {
      throw new BadRequestException(`${product.name} : choix « ${group.name} » incomplet ou trop nombreux.`);
    }
    if (group.kind === 'format' && (!group.isRequired || group.minChoices !== 1 || group.maxChoices !== 1
      || group.choices.some((choice) => !choice.formatKey || choice.priceDeltaByFormat != null)
      || new Set(group.choices.map((choice) => choice.formatKey)).size !== group.choices.length)) throw invalid();
  }
  const selectedFormat = formatGroups[0]?.choices.find((choice) => choiceIds.includes(choice.id))?.formatKey;
  const chosen = groups.flatMap((group) => group.choices.filter((choice) => choiceIds.includes(choice.id)).map((choice) => {
    let price = choice.priceDeltaCents;
    if (choice.priceDeltaByFormat != null) {
      if (!selectedFormat || !isFormatPriceMap(choice.priceDeltaByFormat)
        || !Object.prototype.hasOwnProperty.call(choice.priceDeltaByFormat, selectedFormat)) throw invalid();
      price = choice.priceDeltaByFormat[selectedFormat];
    }
    if (!isPriceCents(price)) throw invalid();
    return { groupName: group.name, choiceName: choice.name, priceDeltaCents: price };
  }));
  // « Jusqu'à N inclus, au-delà en supplément » : a capped group of free choices must be used before the same
  // ingredient is charged in another group. Derived from the persisted groups only (no extra column).
  const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');
  for (const included of groups.filter(isIncludedGroup)) {
    const taken = included.choices.filter((choice) => choiceIds.includes(choice.id));
    if (taken.length >= included.maxChoices) continue;
    const free = included.choices.filter((choice) => !taken.includes(choice));
    const charged = chosen.find((choice) => choice.groupName !== included.name && choice.priceDeltaCents > 0
      && free.some((candidate) => sameName(candidate.name, choice.choiceName)));
    if (charged) {
      throw new BadRequestException(`${product.name} : « ${charged.choiceName} » fait partie des ingrédients inclus encore disponibles ; choisissez-le dans « ${included.name} » avant de prendre un supplément.`);
    }
  }
  const delta = chosen.reduce((sum, choice) => sum + choice.priceDeltaCents, 0);
  if (!Number.isSafeInteger(delta)) throw invalid();
  return { chosen, delta };
}
