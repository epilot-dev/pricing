import type { PriceTier } from '../shared/types';

/** Any ordered tiers with upper bounds: price tiers, or the bands of a tiered coupon. */
type TierWithBound = Pick<PriceTier, 'up_to'>;

/**
 * Returns a function that checks whether a price tier is eligible for a given quantity.
 *
 * @param tiers a set of ordered price tiers
 * @param quantity the quantity to check
 */
const byPriceTiersForQuantity = (tiers: TierWithBound[], quantity: number) => (_: TierWithBound, index: number) => {
  if (index === 0) {
    return quantity >= 0;
  }

  return quantity > (tiers[index - 1]?.up_to || 0);
};

/**
 * Gets the price tiers for a quantity given the pricing model and price tiers.
 * @param {string} pricingModel - The pricing model.
 * @param {PriceTier[]} tiers - The price tiers.
 * @param {number} quantity - The quantity.
 * @return {PriceTier[]} - The result price tiers.
 */
export const getPriceTiersForQuantity = <T extends TierWithBound>(tiers: T[], quantity: number): T[] =>
  tiers.filter(byPriceTiersForQuantity(tiers, quantity));

/**
 * Gets the last price tier for a quantity given the pricing model and price tiers.
 */
export const getPriceTierForQuantity = <T extends TierWithBound>(tiers: T[], quantity: number): T | null => {
  const selectedTiers = getPriceTiersForQuantity(tiers, quantity);

  return selectedTiers[selectedTiers.length - 1] ?? null;
};
