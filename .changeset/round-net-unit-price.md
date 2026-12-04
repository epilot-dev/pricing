---
'@epilot/pricing': patch
---

Order table variable: round the net unit amount (`unit_amount_net`) for display. Since 5.11.1 it was shown with all computed decimals (e.g. `16,72268907563 €`, `28,487395 Cent`). It now uses the precision of the gross price, with at least 2 decimals in the displayed unit (`16,72 €`, `28,49 Cent`).
