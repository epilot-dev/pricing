import { isVariablePrice } from '../prices/is-variable-price';
import type { CompositePrice, Price, PriceInputMapping } from '../shared/types';
import { getPriceTierForQuantity } from '../tiers/get-price-tiers-for-quantity';
import { normalizeTimeFrequencyToDinero } from '../time-frequency/normalizers';
import type { TimeFrequency } from '../time-frequency/types';
import type { CouponInputMappings, Coupon, CouponTier } from './tiers-sdk-types';

/**
 * Coupons with a cashback per consumption band (`tier_model: 'tiered_flatfee'`).
 *
 * Bands are picked like price tiers (`getPriceTierForQuantity`): a band is (previous `up_to`, `up_to`],
 * the first starts at 0, the last has `up_to: null`. Like price tiers, the bounds aren't validated here. One band is picked by the yearly consumption. The consumption only picks the band:
 * the band's amount is then applied like the `fixed_value` of a fixed cashback coupon.
 */

/**
 * The band that applies to a tiered coupon: one of the coupon's own `tiers`, with an amount. A coupon
 * that can't be applied has none and drops out silently, like an invalid coupon (`isValidCoupon`).
 */
export type AppliedCouponTier = CouponTier & { fixed_value_decimal: string };

/**
 * Whether a coupon pays a cashback per consumption band.
 *
 * `tier_model` keeps its value when the coupon's type or category change, so all three are checked:
 * a leftover `tier_model` on another kind of coupon is inactive and the coupon works as before.
 */
export const isTieredCoupon = (coupon: Coupon): boolean =>
  coupon.category === 'cashback' && coupon.type === 'fixed' && coupon.tier_model === 'tiered_flatfee';

const DECIMAL_PATTERN = /^\d+(\.\d+)?$/;

const getCouponUnit = (coupon: Coupon): string | undefined =>
  typeof coupon.unit === 'string' && coupon.unit ? coupon.unit : undefined;

const hasDecimalAmount = (tier: CouponTier | undefined): tier is AppliedCouponTier =>
  typeof tier?.fixed_value_decimal === 'string' && DECIMAL_PATTERN.test(tier.fixed_value_decimal.trim());

/**
 * Returns the tiers if each band has an amount that can be paid: a non-negative decimal (leading zeros like
 * "050" are accepted). The bounds aren't checked, as for price tiers; the editor only saves ascending ones.
 */
const getValidTiers = (coupon: Coupon): AppliedCouponTier[] | undefined => {
  const { tiers } = coupon;

  return Array.isArray(tiers) && tiers.length > 0 && tiers.every(hasDecimalAmount) ? tiers : undefined;
};

/**
 * Converts a mapped consumption to per year. No `frequency_unit` counts as yearly.
 * Returns undefined when no consumption was given.
 */
const toYearlyConsumption = (
  mapping: Pick<PriceInputMapping, 'value' | 'frequency_unit'> | undefined,
): number | undefined => {
  if (!mapping || typeof mapping.value !== 'number' || Number.isNaN(mapping.value)) {
    return undefined;
  }

  if (!mapping.frequency_unit) {
    return mapping.value;
  }

  return normalizeTimeFrequencyToDinero(mapping.value, mapping.frequency_unit as TimeFrequency, 'yearly').toUnit();
};

/** A missing consumption counts as quantity 1, as for price tiers (`computeQuantities`); an entered 0 stays 0. */
const MISSING_CONSUMPTION_QUANTITY = 1;

const isVariablePriceInUnit = (price: Price | undefined, unit: string): boolean =>
  price !== undefined && isVariablePrice(price) && price.unit === unit;

/** Picks the band for a yearly consumption, like a price tier. No consumption counts as quantity 1; a negative one picks none. */
const applyBand = (tiers: AppliedCouponTier[], quantity: number | undefined): AppliedCouponTier | undefined =>
  getPriceTierForQuantity(tiers, quantity ?? MISSING_CONSUMPTION_QUANTITY) ?? undefined;

/**
 * Resolves a tiered coupon on a simple price or a price component: the consumption comes from the
 * price's own mapping. Not applied when a band has no amount, or when the price isn't a variable price
 * (`isVariablePrice`) in the coupon's unit.
 */
export const resolveTieredCouponForPrice = (
  coupon: Coupon,
  price: Price | undefined,
  priceMapping: PriceInputMapping | undefined,
): AppliedCouponTier | undefined => {
  const tiers = getValidTiers(coupon);
  const unit = getCouponUnit(coupon);

  if (!tiers || !unit || !isVariablePriceInUnit(price, unit)) {
    return undefined;
  }

  return applyBand(tiers, toYearlyConsumption(priceMapping));
};

/**
 * Resolves a tiered coupon in a composite price's own coupon slot.
 *
 * The consumption comes from the coupon's own entry in `coupon_mappings`, which the journey sends for
 * an explicit coupon mapping. No entry → not applied; an entry without a value → quantity 1, as for
 * prices. Also not applied when a band has no amount. The composite's components aren't read: the
 * explicit mapping already says which consumption counts.
 */
export const resolveTieredCouponForCompositePrice = (
  coupon: Coupon,
  compositePriceItem: { coupon_mappings?: CouponInputMappings },
): AppliedCouponTier | undefined => {
  const tiers = getValidTiers(coupon);
  const couponMapping = compositePriceItem.coupon_mappings?.find(({ coupon_id }) => coupon_id === coupon._id);

  if (!tiers || !couponMapping) {
    return undefined;
  }

  return applyBand(tiers, toYearlyConsumption(couponMapping));
};

/** The line item fields the band lookup reads, so an item being edited (not computed yet) works too. */
type LineItemWithMappings = {
  price_id?: string;
  is_composite_price?: boolean;
  _price?: Price | CompositePrice;
  price_mappings?: PriceInputMapping[];
  coupon_mappings?: CouponInputMappings;
};

/**
 * The band a tiered coupon pays on a line item, for display, e.g. to highlight it in a list of the bands.
 * Same lookup as the computation, and the band is one of `coupon.tiers`:
 * - on a composite price (its own coupon slot): the coupon's entry in `coupon_mappings`;
 * - on a simple price: the item's `price_mappings` entry for its price;
 * - on a component: pass the composite as `parentItem`, whose `price_mappings` hold the consumption.
 *
 * `coupon_mappings` exist only for the composite slot, which sits above several components and so has
 * no single input. A coupon on a simple price or a component reuses that price's own input, so its band
 * follows the same consumption as the price.
 *
 * Undefined when the coupon isn't tiered or can't apply. It doesn't check whether the coupon applies at
 * all, e.g. a promo code that isn't redeemed, or a coupon behind the first on a price.
 */
export const getAppliedCouponTier = (
  coupon: Coupon,
  item: LineItemWithMappings,
  parentItem?: LineItemWithMappings,
): AppliedCouponTier | undefined => {
  if (!isTieredCoupon(coupon)) {
    return undefined;
  }

  /* Same check as `isCompositePriceItemDto`, which `computeAggregatedAndPriceTotals` branches on */
  if (!parentItem && (item.is_composite_price || item._price?.is_composite_price)) {
    return resolveTieredCouponForCompositePrice(coupon, item);
  }

  const price = item._price as Price | undefined;
  /* Same mapping lookups as the computation, including an undefined `price_id` matching an undefined id */
  const priceMapping = parentItem
    ? /* component: `computePriceComponent` */
      parentItem.price_mappings?.find(({ price_id }) => item.price_id === price_id || price?._id === price_id)
    : /* simple price: `computeAggregatedAndPriceTotals` */
      price && item.price_mappings?.find(({ price_id }) => price._id === price_id);

  return resolveTieredCouponForPrice(coupon, price, priceMapping);
};
