import { isPriceCents } from './product-options';

/** One step of the delivery-fee schedule: from `fromCents` of order (inclusive lower bound), the fee is `feeCents`. */
export type DeliveryFeeTier = { fromCents: number; feeCents: number };

/**
 * A stored or imported schedule is valid when it is a non-empty list that starts at 0 and whose bounds strictly
 * increase. Anything else is refused: no fee is ever guessed.
 */
export function parseDeliveryFeeTiers(value: unknown): DeliveryFeeTier[] {
  if (!Array.isArray(value) || !value.length || value.length > 20) throw new Error('Barème de livraison invalide.');
  const tiers = value.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('Barème de livraison invalide.');
    const { fromCents, feeCents } = entry as Record<string, unknown>;
    if (!isPriceCents(fromCents) || !isPriceCents(feeCents) || (fromCents as number) < 0 || (feeCents as number) < 0) throw new Error('Barème de livraison invalide.');
    return { fromCents: fromCents as number, feeCents: feeCents as number };
  });
  if (tiers[0].fromCents !== 0 || tiers.some((tier, index) => index > 0 && tier.fromCents <= tiers[index - 1].fromCents)) throw new Error('Barème de livraison invalide.');
  return tiers;
}

/**
 * Fee for an order. `amountCents` is the subtotal of the dishes, options and supplements included, before any fee:
 * the same amount and the same inclusive lower bounds as web/assets/js/order.js (tierFor).
 */
export function deliveryFeeCents(tiers: DeliveryFeeTier[], amountCents: number): number {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) throw new Error('Montant de commande invalide.');
  let fee = tiers[0].feeCents;
  for (const tier of tiers) if (amountCents >= tier.fromCents) fee = tier.feeCents;
  return fee;
}

/** Catalogue JSON (`secteurs[].livraison.paliers`, euros) to stored tiers (cents). */
export function tiersFromCatalogue(paliers: { des: number; frais: number }[]): DeliveryFeeTier[] {
  return parseDeliveryFeeTiers(paliers.map((palier) => ({ fromCents: Math.round(palier.des * 100), feeCents: Math.round(palier.frais * 100) })));
}
