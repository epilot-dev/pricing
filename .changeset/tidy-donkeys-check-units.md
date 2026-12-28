---
'@epilot/pricing': minor
---

A tiered cashback coupon in a composite price's own coupon slot is now only applied if it has a `unit` and at least one component of the composite is a variable price in that unit, as on a simple price. Before, any entry in `coupon_mappings` paid, e.g. a m² coupon on a kWh composite or a kWh coupon on a composite with only a base price. Without any component data, or if a component is only a reference, the coupon still applies.

New exports, so that other places can check the same rule, e.g. before offering a coupon:

- `isVariablePriceWithUnit(price, unit)`: whether a price is a variable price with this unit.
- `hasVariablePriceWithUnit(prices, unit)`: whether at least one of the prices, e.g. a composite's components, is one. Prices with too little data to tell (a reference that isn't loaded, a GetAG price without `get_ag`) count as one.
- The type `PriceOrReference`.
