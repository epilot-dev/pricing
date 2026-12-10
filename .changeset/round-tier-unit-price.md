---
'@epilot/pricing': patch
---

Show the per-tier unit price in the `computeCumulativeValue` breakdown (`tierAmountDecimal`) with 2 decimals (in Cent below 1 €), like the totals and averages. The gross of a tax-exclusive tier was shown at full precision (e.g. `33,4509 Cent` instead of `33,45 Cent`, `14,875 €` instead of `14,88 €`), and an entered price kept all its decimals (e.g. `0,562 Cent`, now `0,56 Cent`). This only changes the display: `totalAmountDecimal` is still computed from the unrounded unit price.
