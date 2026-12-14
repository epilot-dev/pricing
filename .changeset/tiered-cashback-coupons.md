---
'@epilot/pricing': minor
---

Support tiered cashback coupons: a fixed cashback with `tier_model: 'tiered_flatfee'`, a `unit` and `tiers` (`up_to`, `fixed_value_decimal`) pays the amount of the band its consumption falls in. The consumption is converted to a yearly value in the coupon's `unit`, and the band is picked like a price tier (no consumption counts as 1).

- On a variable price in the coupon's unit, or on such a component, the consumption comes from the price's `price_mappings` entry, and the band amount is applied like a fixed cashback's value.
- In a composite price's own coupon slot, the consumption comes from the coupon's entry in the new item field `coupon_mappings` (`coupon_id`, `value`, `frequency_unit`), and the band amount is paid once per composite (× its quantity).
- The applied coupon in `_coupons` carries its band's amount in `fixed_value` / `fixed_value_decimal`, like a fixed cashback. A tiered coupon that can't apply (no variable price in its unit, no coupon mapping in the composite slot, a band without an amount) is left out, like any other coupon that doesn't fit.

New exports: `isTieredCoupon`, `getAppliedCouponTier(coupon, item, parentItem?)` (the band a coupon pays on a line item, for display) and the types `AppliedCouponTier`, `CouponTier` and `CouponInputMapping`.
