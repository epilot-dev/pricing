---
'@epilot/pricing': patch
---

Round the per-tier unit price in the `computeCumulativeValue` breakdown (`tierAmountDecimal`) to cents when it is computed, i.e. for a tax-exclusive tier shown with tax. Its gross was shown at full precision (e.g. `33,4509 Cent` instead of `33,45 Cent`, `14,875 €` instead of `14,88 €`). An entered (tax-inclusive) unit price keeps its real precision, e.g. `0,562 Cent`.
