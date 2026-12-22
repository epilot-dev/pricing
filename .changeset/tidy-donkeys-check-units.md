---
'@epilot/pricing': patch
---

A tiered cashback coupon in a composite price's own coupon slot is now only applied if it has a `unit` and at least one component of the composite is a variable price in that unit, as on a simple price. Before, any entry in `coupon_mappings` paid, e.g. a m² coupon on a kWh composite or a kWh coupon on a composite with only a base price. Without any component data the coupon still applies.
