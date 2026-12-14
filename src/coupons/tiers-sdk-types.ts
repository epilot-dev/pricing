import type {
  CompositePriceItem as SdkCompositePriceItem,
  Coupon as SdkCoupon,
  PriceInputMapping,
} from '../shared/types';

/*
 * TODO(tiered-coupons-sdk-types): local copies of the pricing API spec types for tiered coupons,
 * until @epilot/sdk ships them. Then delete this file, import `Coupon` and `CompositePriceItem` from
 * '@epilot/sdk/pricing' (or '../shared/types') instead, and raise the SDK minimum in package.json.
 */

/**
 * The consumption mapped to a coupon in a composite price's own slot, shaped like `PriceInputMapping`.
 * An entry without `value` means mapped but nothing entered yet; no entry means not mapped.
 */
export type CouponInputMapping = {
  coupon_id: string;
  value?: number;
  frequency_unit?: PriceInputMapping['frequency_unit'];
};

/** Like `PriceInputMappings`: the `coupon_mappings` of a composite price item. */
export type CouponInputMappings = CouponInputMapping[];

export type CouponTier = {
  up_to?: number | null;
  fixed_value?: number;
  fixed_value_decimal?: string;
};

/** The SDK's `Coupon` with the spec's tiered cashback fields (`CouponItem`). */
export type Coupon = SdkCoupon & {
  tier_model?: 'standard' | 'tiered_flatfee';
  unit?: string;
  tiers?: CouponTier[];
};

/** The SDK's `CompositePriceItem` with the spec's `coupon_mappings`. */
export type CompositePriceItem = SdkCompositePriceItem & {
  coupon_mappings?: CouponInputMappings;
};
