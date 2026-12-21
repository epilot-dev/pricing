import type { CompositePriceItem, Coupon, RedeemedPromo } from '@epilot/sdk/pricing';
import { toDinero } from '../money/to-dinero';
import { isCashbackCoupon, isPercentageCoupon, isFixedValueCoupon, isValidCoupon } from './guards';
import { isTieredCoupon, resolveTieredCouponForCompositePrice } from './tiers';
import type { AppliedCouponTier } from './tiers';
import type { FixedValueCoupon, PercentageCoupon } from './types';

const getTimestamp = (dateString?: string): number => {
  const date = new Date(dateString ?? '');

  const timestamp = date.getTime();

  return isNaN(timestamp) ? 0 : timestamp;
};

/**
 * Get sorting order of coupons by category, type, and value.
 */
export const getCouponOrder = <C extends Coupon>(a: C, b: C): number => {
  /* Cashback coupons should come first, discounts later */
  if (a.category !== b.category) {
    return isCashbackCoupon(a) ? -1 : 1;
  }

  /* Within each category, a coupon with type percentage should come first and then the fixed coupons */
  if (a.type !== b.type) {
    return isPercentageCoupon(a) ? -1 : 1;
  }

  let difference = 0;

  if (isPercentageCoupon(a)) {
    /* If category is percentage, the higher the percentage, the higher the coupon */
    difference = Number(b.percentage_value ?? 0) - Number(a.percentage_value ?? 0);
  } else if (isFixedValueCoupon(a)) {
    /* If category is fixed, the higher the value, the higher the coupon */
    difference = (b.fixed_value ?? 0) - (a.fixed_value ?? 0);
  }

  if (difference !== 0) {
    return difference;
  }

  /* If they're the same in every way described above, the one with a lowest _created_at comes first */
  return getTimestamp(a._created_at) - getTimestamp(b._created_at);
};

/**
 * Get all coupon ids from redeemed promos.
 */
export const getRedeemedPromoCouponIds = (redeemedPromos: Array<RedeemedPromo>): Array<string> => {
  return redeemedPromos.flatMap(({ coupons }) => coupons?.map(({ _id }) => _id) ?? []);
};

/** Picks the band of a tiered coupon from the consumption of the price item it sits on. */
export type ResolveCouponTier = (coupon: Coupon) => AppliedCouponTier | undefined;

const toTieredBandCoupon = (source: Coupon, appliedTier: AppliedCouponTier): Coupon => ({
  ...source,
  fixed_value: toDinero(appliedTier.fixed_value_decimal.trim()).convertPrecision(2).getAmount(),
  fixed_value_decimal: appliedTier.fixed_value_decimal.trim(),
});

/** The coupon the calculation applies; a tiered coupon becomes the fixed cashback of its band. */
const resolveCoupon = (
  source: Coupon,
  resolveTier: ResolveCouponTier,
): FixedValueCoupon | PercentageCoupon | undefined => {
  if (isTieredCoupon(source)) {
    const appliedTier = resolveTier(source);

    if (!appliedTier) return undefined;

    const coupon = toTieredBandCoupon(source, appliedTier);

    /* Checked like any fixed coupon, e.g. that it has a currency */
    return isFixedValueCoupon(coupon) ? coupon : undefined;
  }

  return isValidCoupon(source) ? source : undefined;
};

/**
 * Resolves the coupons of a price item into the coupons the calculation applies, in coupon order:
 * redeemable (promo code redeemed if required), then the amount resolved (a tiered coupon becomes the
 * fixed cashback of its band), then valid. A coupon that can't apply drops out silently.
 *
 * Returns undefined when the price item has no coupons.
 */
export const resolveCoupons = (
  coupons: Coupon[] | undefined,
  redeemedPromos: Array<RedeemedPromo>,
  resolveTier: ResolveCouponTier,
): Array<FixedValueCoupon | PercentageCoupon> | undefined => {
  const redeemedPromoCouponIds = getRedeemedPromoCouponIds(redeemedPromos);

  return coupons
    ?.filter((coupon) => (coupon.requires_promo_code ? redeemedPromoCouponIds.includes(coupon._id) : true))
    .map((coupon) => resolveCoupon(coupon, resolveTier))
    .filter((coupon): coupon is FixedValueCoupon | PercentageCoupon => coupon !== undefined)
    .sort(getCouponOrder);
};

/**
 * Gets the applied cashback coupons from the composite price item.
 * For now, ONLY Fixed cashback coupons are supported. A tiered one pays the band picked by its own
 * consumption mapping (`coupon_mappings`), or drops out.
 */
export const getAppliedCompositeCashbackCoupons = (
  compositePriceItem: CompositePriceItem,
  redeemedPromos: Array<RedeemedPromo> = [],
) =>
  resolveCoupons(compositePriceItem?._coupons, redeemedPromos, (coupon) =>
    resolveTieredCouponForCompositePrice(coupon, compositePriceItem),
  )?.filter((coupon): coupon is FixedValueCoupon => isFixedValueCoupon(coupon) && isCashbackCoupon(coupon));
