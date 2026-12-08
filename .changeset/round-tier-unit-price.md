---
'@epilot/pricing': patch
---

Round the per-tier unit price in the `computeCumulativeValue` breakdown (`tierAmountDecimal`) to cents, like the totals. The gross of a tax-exclusive tier was shown at full precision (e.g. `33,4509 Cent` instead of `33,45 Cent`, `14,875 €` instead of `14,88 €`). (STABLE360-13913)
