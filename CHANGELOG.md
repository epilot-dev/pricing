# Change Log

## 5.13.0

### Minor Changes

- 3ebe35c: A tiered cashback coupon in a composite price's own coupon slot is now only applied if it has a `unit` and at least one component of the composite is a variable price in that unit, as on a simple price. Before, any entry in `coupon_mappings` paid, e.g. a m² coupon on a kWh composite or a kWh coupon on a composite with only a base price. Without any component data, or if a component is only a reference, the coupon still applies.

  New export `isVariablePriceWithUnit(price, unit)`: whether a price is a variable price (`isVariablePrice`) with this unit. Use it to check the same rule elsewhere, e.g. before offering a tiered coupon on a price.

## 5.12.0

### Minor Changes

- 99cb45e: Support tiered cashback coupons: a fixed cashback with `tier_model: 'tiered_flatfee'`, a `unit` and `tiers` (`up_to`, `fixed_value_decimal`) pays the amount of the band its consumption falls in. The consumption is converted to a yearly value in the coupon's `unit`, and the band is picked like a price tier (no consumption counts as 1).

  - On a variable price in the coupon's unit, or on such a component, the consumption comes from the price's `price_mappings` entry, and the band amount is applied like a fixed cashback's value.
  - In a composite price's own coupon slot, the consumption comes from the coupon's entry in the new item field `coupon_mappings` (`coupon_id`, `value`, `frequency_unit`), and the band amount is paid once per composite (× its quantity).
  - The applied coupon in `_coupons` carries its band's amount in `fixed_value` / `fixed_value_decimal`, like a fixed cashback. A tiered coupon that can't apply (no variable price in its unit, no coupon mapping in the composite slot, a band without an amount) is left out, like any other coupon that doesn't fit.

  New exports: `isTieredCoupon`, `getAppliedCouponTier(coupon, item, parentItem?)` (the band a coupon pays on a line item, for display) and the types `AppliedCouponTier`, `CouponTier` and `CouponInputMapping`.

## 5.11.3

### Patch Changes

- 2235856: Show the per-tier unit price in the `computeCumulativeValue` breakdown (`tierAmountDecimal`) with 2 decimals (in Cent below 1 €), like the totals and averages. The gross of a tax-exclusive tier was shown at full precision (e.g. `33,4509 Cent` instead of `33,45 Cent`, `14,875 €` instead of `14,88 €`), and an entered price kept all its decimals (e.g. `0,562 Cent`, now `0,56 Cent`). This only changes the display: `totalAmountDecimal` is still computed from the unrounded unit price.

## 5.11.2

### Patch Changes

- ffc1a44: Order table variable: round the net unit amount (`unit_amount_net`) for display. Since 5.11.1 it was shown with all computed decimals (e.g. `16,72268907563 €`, `28,487395 Cent`). It now uses the precision of the gross price, with at least 2 decimals in the displayed unit (`16,72 €`, `28,49 Cent`).

## 5.11.1

### Patch Changes

- 0dc7ff0: Order table variable: show the net unit amount (`unit_amount_net`) of work prices with the same decimal precision as the gross unit amount instead of rounding to whole cents (e.g. `9,69 Cent` instead of `10 Cent`).

## 5.11.0

### Minor Changes

- 86bac83: Add `extractProductRecommendationRuleRelations` and `validateProductRecommendationRules` (plus `ProductRecommendationRule`, `ProductRecommendationOfferGroup` and `ProductRecommendationOfferItem` types) to derive the `source_products`/`source_prices`/`offer_products`/`offer_prices` relations of a `product_recommendation` entity from its rule table and validate it before saving.

  The rule table types (`ProductRecommendationRule`, `ProductRecommendationOfferGroup`) come from the pricing API spec via `@epilot/sdk/pricing` and are re-exported; `ProductRecommendationOfferItem` is derived from them. The `@epilot/sdk` peer dependency is raised to `^2.20.115`, the first version that ships these types.

## 5.10.0

### Minor Changes

- dd0736b: `computeCumulativeValue` rounds its `breakdown` for display like its totals: each tier's `quantityUsed` to 2 decimals and its `totalAmountDecimal` to 2 decimals (`precision: 2`, as `total` is). A quantity normalised from a yearly consumption used to show as `83.333333 kWh` with an amount of `€28.333333333333`. `tierAmountDecimal` keeps the tier's real precision, and `totalWithPrecision` / `subtotalWithPrecision` are unchanged.

## 5.9.2

### Patch Changes

- 4ebe2ca: No functional changes. Release published from CI via npm trusted publishing (OIDC) with provenance.

## 5.9.1

### Patch Changes

- f5edc13: Fix `TypeError: (0, x.default) is not a function` when a consumer bundles `@epilot/pricing` with `mainFields: ['module','main']`. The `dinero.js` factory is now resolved regardless of whether the CJS or ESM build is picked up.

## 5.9.0

### Minor Changes

- 0fed6d1: Bump the `@epilot/sdk` peer dependency to `^2.19.3` and source `PriceTierEnhanced` from it.

  The SDK now ships the legacy "additional types" (carried over from `@epilot/pricing-client`) on the `@epilot/sdk/pricing` entrypoint, so the local `PriceTierEnhanced` declaration this package added during the SDK migration is no longer needed. It is re-exported from the SDK instead — the type shape is unchanged, so this is a no-op for consumers other than the raised minimum peer version.

## 5.8.0

### Minor Changes

- 99bc437: Migrate from `@epilot/pricing-client` to `@epilot/sdk`.

  The peer dependency on `@epilot/pricing-client` is replaced by `@epilot/sdk` (`^2.18.31`), and all types are now imported from `@epilot/sdk/pricing`. Consumers must install `@epilot/sdk` instead of `@epilot/pricing-client`.

  The legacy `PriceTierEnhanced` type (removed from the OpenAPI spec and absent from the SDK) is now defined and exported by this package directly.

### Patch Changes

- ecc5e54: Support TaxItem (an ad-hoc tax rate with no backing entity) alongside Tax wherever a tax object is accepted or returned, following the @epilot/pricing-client bump that introduced it. Ad-hoc/custom line items with no product or price reference can now be taxed without a full Tax entity.

## 5.7.1

### Patch Changes

- Use full precision for GET AG workprices

## 5.7.0

### Features

- Support TaxItem (an ad-hoc tax rate with no backing entity) alongside Tax wherever a tax object is accepted or returned, following the @epilot/pricing-client bump that introduced it. Ad-hoc/custom line items with no product or price reference can now be taxed without a full Tax entity.

## 5.6.9

### Patch Changes

- 1d27ed4: Updated the processOrderTableData function to ensure that the line item unit_amount_net remains a raw numeric value, while the formatted value is still accessible under price.unit_amount_net.

## 5.6.8

### Patch Changes

- 9e380f5: Fix computeCumulativeValue to handle tax computation correctly

## 5.6.7

### Patch Changes

- 9be4bb1: Include cashback name in cashback breakdown

## 5.6.6

### Patch Changes

- 046bf2e: Include each cashback individually in computation result

## 5.6.5

### Patch Changes

- 5bf57e3: Handle correct precision on net unit amount values

## 5.6.4

### Patch Changes

- 50e9464: Use subunit format on tier details row

## 5.6.3

### Patch Changes

- eaa6cb3: Improve tier display string

## 5.6.2

### Patch Changes

- 3f82ab5: Enable subunit usage on printed order table variable

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [4.9.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@4.7.0...@epilot/pricing@4.9.0) (2023-05-31)

### Features

- make tier be picker by number input OR quantity ([a2c6b52](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/a2c6b52b6e15a1c5e71082020b4f7934e5512fcf))

# [4.7.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.10.1...@epilot/pricing@4.7.0) (2023-05-03)

### Bug Fixes

- adds resiliency into the decimal amount ([dec28e5](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/dec28e5595ba68250803cf2b9a131660083810b8))
- fix tests ([35a2beb](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/35a2beb273c5e961045086f472ecab1582dabd77))

### Features

- add new units ([4189883](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/41898834ccd31104d69e7281957f3728aeb8d701))

### Reverts

- Revert "Do not default component quantity" ([6dd3ff4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/6dd3ff4b7a131791a3ca5b7ca3c4ad6d690e2340))

# [3.11.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.10.1...@epilot/pricing@3.11.0) (2023-03-01)

### Bug Fixes

- fix tests ([35a2beb](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/35a2beb273c5e961045086f472ecab1582dabd77))

## [3.10.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.10.0...@epilot/pricing@3.10.1) (2023-02-21)

### Bug Fixes

- hotfix, change default value of enableSubunitDisplay ([92b5c06](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/92b5c0681474a9802d69bd057fd8333089805989))

# [3.10.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.9.4...@epilot/pricing@3.10.0) (2023-02-21)

### Features

- add subunit disabling capability ([11fdc60](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/11fdc607b467919cf63836759253c96c72effbf9))

## [3.9.4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.9.3...@epilot/pricing@3.9.4) (2023-02-15)

### Bug Fixes

- dont display trailing zeros when formatting integer in cents ([46f4f62](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/46f4f627328fc85e26cd4baaf3c3c0b4557c318b))

## [3.9.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.9.2...@epilot/pricing@3.9.3) (2023-02-13)

### Bug Fixes

- plural cents in german ([20dd946](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/20dd946efc80efb47b1abecf57360ba2c8603ef9))

## [3.9.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.8.2...@epilot/pricing@3.9.2) (2023-02-10)

### Bug Fixes

- fix formatAmountFromString real precision formatting ([f947e28](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/f947e28d631ed9befcf9c8717953d040dd2b77f0))

## [3.9.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.8.2...@epilot/pricing@3.9.1) (2023-02-09)

**Note:** Version bump only for package @epilot/pricing

## [3.8.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.8.1...@epilot/pricing@3.8.2) (2023-02-09)

### Bug Fixes

- remove s from subunit formatting when language is de ([a8c6168](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/a8c6168e883c4f29cc6d3c773f8d5273987c21f1))

### Reverts

- Revert "Support tiered pricing on price components" ([cb3fa84](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/cb3fa844205f9ffd2e8543361dc0527c3bb51520))

## [3.8.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.8.0...@epilot/pricing@3.8.1) (2023-01-27)

**Note:** Version bump only for package @epilot/pricing

# [3.8.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.7.0...@epilot/pricing@3.8.0) (2023-01-26)

**Note:** Version bump only for package @epilot/pricing

## [3.7.1-alpha.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.7.0...@epilot/pricing@3.7.1-alpha.0) (2023-01-25)

**Note:** Version bump only for package @epilot/pricing

# [3.7.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.5.0...@epilot/pricing@3.7.0) (2023-01-23)

### Features

- add support to more than 2 decimal places when formatting based on the string decimal amount ([17a8e4a](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/17a8e4ad508e751ae36816afc58cc1c8289cad3b))

# [3.6.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.5.0...@epilot/pricing@3.6.0) (2023-01-18)

### Features

- add support to different locales ([1a34f52](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/1a34f52dc54e607040bfca5aded2df4c4a99b4c4))

# [3.5.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.4.0...@epilot/pricing@3.5.0) (2023-01-18)

### Features

- adds tiered pricing API types ([d11aa8c](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/d11aa8c396583a49537513b70e3a0176919bb093))

# [3.4.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.2.0...@epilot/pricing@3.4.0) (2023-01-13)

### Bug Fixes

- prettier ([e11b35f](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/e11b35fc81cd43650afa5fe8efe52d944039e879))

### Features

- make tests green and show cents when price is less than 1 ([024e39b](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/024e39b25d2101a648f5d80903275d40934d9fb1))
- refactor ([2f0a2d4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/2f0a2d4f6e19988980517e9d7136f3f8ffcbf66d))
- refactor formatAmount to also use cents when amount is less than 1 ([aebd0a4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/aebd0a4f02d4b8977bb6eddf6187cf91f0bcc8c5))

# [3.2.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.1.4...@epilot/pricing@3.2.0) (2023-01-06)

### Features

- adds long_description to prices ([fb26800](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/fb26800088b84925f322fe12d066548f805f8d10))

## [3.1.4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.1.3...@epilot/pricing@3.1.4) (2022-12-23)

**Note:** Version bump only for package @epilot/pricing

## [3.1.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.1.2...@epilot/pricing@3.1.3) (2022-12-22)

**Note:** Version bump only for package @epilot/pricing

## [3.1.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.1.1...@epilot/pricing@3.1.2) (2022-11-25)

### Bug Fixes

- updated line item tax was getting overwritten ([4be41d8](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/4be41d8052f0d3125d3696fad040d8656d7f7e54))

## [3.1.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@3.1.0...@epilot/pricing@3.1.1) (2022-11-24)

**Note:** Version bump only for package @epilot/pricing

# [3.1.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@2.1.0...@epilot/pricing@3.1.0) (2022-11-22)

### Bug Fixes

- fix tests to use new tax instead of sales_tax ([ff79b62](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/ff79b62b2282ce7c796529033579de2c12d47ae5))
- normalized values ([c01bd89](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/c01bd891b9123ac988a3d8acd820f383b9b9823d))

### Features

- extract pricing entities w tags ([7b87df5](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/7b87df51730cf134c10dcaf264eb178e6952d4e7))

# [2.1.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.5.0...@epilot/pricing@2.1.0) (2022-11-07)

### Features

- add optional config to format price unit ([a4789dc](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/a4789dc8dece2bf09f01b62d73b288de217dcce3))
- Support Dynamic Pricing ([4ff23bc](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/4ff23bcdc8a1e01fd90076e17492d9610263eb1b))

# [1.5.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.4.2...@epilot/pricing@1.5.0) (2022-10-31)

### Features

- Add format price unit function and the required types ([9c6a9ce](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/9c6a9ce9aaa30d190c3be5b412e3f2bc1a0d6f67))

## [1.4.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.4.1...@epilot/pricing@1.4.2) (2022-10-14)

**Note:** Version bump only for package @epilot/pricing

## [1.4.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.9...@epilot/pricing@1.4.1) (2022-10-06)

### Bug Fixes

- defensive code for bad price types ([d4f2ffe](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/d4f2ffeb073beeaec41d05c4c90bda80b1325922))

## [1.3.9](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.8...@epilot/pricing@1.3.9) (2022-09-15)

**Note:** Version bump only for package @epilot/pricing

## [1.3.8](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.7...@epilot/pricing@1.3.8) (2022-09-15)

### Bug Fixes

- Avoid Computation Of Totals When Price Is On Request ([a2e915a](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/a2e915a44c41262dc4b06b7a40bac091079dcf75))
- scoped test ([6c23ca1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/6c23ca11d220cef1f20ae3f88293b6e6efb99a2c))

## [1.3.7](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.6...@epilot/pricing@1.3.7) (2022-08-31)

### Bug Fixes

- update pricing root exports ([71d9dee](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/71d9dee0b7ff403f0b713838c2e34bcfedf83d91))

## [1.3.6](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.5...@epilot/pricing@1.3.6) (2022-08-31)

**Note:** Version bump only for package @epilot/pricing

## [1.3.5](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.4...@epilot/pricing@1.3.5) (2022-08-16)

**Note:** Version bump only for package @epilot/pricing

## [1.3.4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.3...@epilot/pricing@1.3.4) (2022-08-16)

**Note:** Version bump only for package @epilot/pricing

## [1.3.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.2...@epilot/pricing@1.3.3) (2022-08-11)

### Bug Fixes

- adds resiliency to format amount function ([ce1a039](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/ce1a0394c4c5de3caa76be301ebd5ff410c3385b))

## [1.3.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.3.1...@epilot/pricing@1.3.2) (2022-08-10)

**Note:** Version bump only for package @epilot/pricing

## [1.3.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.2.5...@epilot/pricing@1.3.1) (2022-08-10)

**Note:** Version bump only for package @epilot/pricing

## [1.2.5](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.2.4...@epilot/pricing@1.2.5) (2022-08-01)

**Note:** Version bump only for package @epilot/pricing

## [1.2.4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.2.3...@epilot/pricing@1.2.4) (2022-07-29)

**Note:** Version bump only for package @epilot/pricing

## [1.2.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.2.2...@epilot/pricing@1.2.3) (2022-07-19)

**Note:** Version bump only for package @epilot/pricing

## [1.2.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.2.0...@epilot/pricing@1.2.2) (2022-07-18)

**Note:** Version bump only for package @epilot/pricing

# [1.2.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.1.1...@epilot/pricing@1.2.0) (2022-07-14)

### Bug Fixes

- **dynamic-pricing:** adds fix for dynamic pricing and tax breakdown ([3cda30b](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/3cda30b39456b6afdd1ba6369953254e1302297e))

### Features

- **availability:** add greedy match support ([dfdfb97](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/dfdfb979eb858f7d905ccffbdbbc697d44da75a8))

## [1.1.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.1.0...@epilot/pricing@1.1.1) (2022-07-07)

### Bug Fixes

- isCompositePrice evaluation ([5c2f7c2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/5c2f7c23867adaa95ca8316a6ce5b245fc5efff5))

# [1.1.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.0.3...@epilot/pricing@1.1.0) (2022-07-07)

**Note:** Version bump only for package @epilot/pricing

## [1.0.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.0.2...@epilot/pricing@1.0.3) (2022-06-06)

**Note:** Version bump only for package @epilot/pricing

## [1.0.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@1.0.1...@epilot/pricing@1.0.2) (2022-06-06)

**Note:** Version bump only for package @epilot/pricing

## [1.0.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.8.4...@epilot/pricing@1.0.1) (2022-06-06)

**Note:** Version bump only for package @epilot/pricing

## [0.8.4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.8.3...@epilot/pricing@0.8.4) (2022-05-25)

**Note:** Version bump only for package @epilot/pricing

## [0.8.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.8.2...@epilot/pricing@0.8.3) (2022-05-11)

**Note:** Version bump only for package @epilot/pricing

## [0.8.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.8.2-alpha.0...@epilot/pricing@0.8.2) (2022-05-03)

### Reverts

- Revert "chore(release): publish" ([79a1d35](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/79a1d359edd3d0bd3442a9dd3da293b40017d363))

## [0.8.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.8.0...@epilot/pricing@0.8.1) (2022-04-28)

**Note:** Version bump only for package @epilot/pricing

# [0.8.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.7.1...@epilot/pricing@0.8.0) (2022-04-22)

### Features

- support additional addresses for orders ([4db6f30](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/4db6f30428ed57233ceccb6d697288354d7b02db))

## [0.7.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.7.0...@epilot/pricing@0.7.1) (2022-04-11)

**Note:** Version bump only for package @epilot/pricing

# [0.7.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.6.0...@epilot/pricing@0.7.0) (2022-04-08)

### Features

- tracing for staging ([2182fed](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/2182fed2fec3fa108004dceef35ff3f2440bc816))

# [0.6.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.5.5...@epilot/pricing@0.6.0) (2022-04-07)

**Note:** Version bump only for package @epilot/pricing

## [0.5.6-alpha.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.5.5...@epilot/pricing@0.5.6-alpha.0) (2022-04-07)

**Note:** Version bump only for package @epilot/pricing

## [0.5.5](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.5.4...@epilot/pricing@0.5.5) (2022-04-05)

**Note:** Version bump only for package @epilot/pricing

## [0.5.4](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.5.3...@epilot/pricing@0.5.4) (2022-04-04)

### Bug Fixes

- remove billing_period from one_time recurrences ([36bbd32](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/36bbd32fa15188a0b92b3385452ae18e4c433899))

## [0.5.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.5.2...@epilot/pricing@0.5.3) (2022-03-25)

**Note:** Version bump only for package @epilot/pricing

## [0.5.2](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.3.6...@epilot/pricing@0.5.2) (2022-03-25)

**Note:** Version bump only for package @epilot/pricing

## [0.5.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.4.2-alpha.0...@epilot/pricing@0.5.1) (2022-03-18)

**Note:** Version bump only for package @epilot/pricing

## [0.4.2-alpha.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.3.6...@epilot/pricing@0.4.2-alpha.0) (2022-03-16)

### Reverts

- Revert "Remove One Time From Recurrences BreakDown" ([62e3042](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/62e3042c5229a000f62ecda033128d74fe45e251))

## [0.4.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.3.6...@epilot/pricing@0.4.1) (2022-03-12)

**Note:** Version bump only for package @epilot/pricing

## [0.3.7](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.3.6...@epilot/pricing@0.3.7) (2022-03-11)

**Note:** Version bump only for package @epilot/pricing

## [0.3.6](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.3.5...@epilot/pricing@0.3.6) (2022-02-25)

### Features

- allow passing files into opportunity directly from journey ([7631411](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/7631411bbc672a3d0bfbf39daffe18caeb3ca798))

## [0.3.5](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.3.3...@epilot/pricing@0.3.5) (2022-02-11)

**Note:** Version bump only for package @epilot/pricing

## [0.3.3](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.3.1...@epilot/pricing@0.3.3) (2022-01-24)

**Note:** Version bump only for package @epilot/pricing

## [0.3.1](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.2.0...@epilot/pricing@0.3.1) (2022-01-19)

### Bug Fixes

- lock files ([cf87d25](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/cf87d25cb8de79b92e5d9da5904fd9e4ac612099))

# [0.2.0](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.18...@epilot/pricing@0.2.0) (2022-01-03)

### Features

- adds support for files ([709e89f](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/commit/709e89f98064646d6111f76c2cde255490e5ed79))

## [0.1.18](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.17...@epilot/pricing@0.1.18) (2021-12-22)

**Note:** Version bump only for package @epilot/pricing

## [0.1.17](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.16...@epilot/pricing@0.1.17) (2021-12-22)

**Note:** Version bump only for package @epilot/pricing

## [0.1.16](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.15...@epilot/pricing@0.1.16) (2021-12-17)

**Note:** Version bump only for package @epilot/pricing

## [0.1.15](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.14...@epilot/pricing@0.1.15) (2021-12-16)

**Note:** Version bump only for package @epilot/pricing

## [0.1.14](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.13...@epilot/pricing@0.1.14) (2021-12-16)

**Note:** Version bump only for package @epilot/pricing

## [0.1.13](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.12...@epilot/pricing@0.1.13) (2021-12-16)

**Note:** Version bump only for package @epilot/pricing

## [0.1.12](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.11...@epilot/pricing@0.1.12) (2021-12-16)

**Note:** Version bump only for package @epilot/pricing

## [0.1.11](https://gitlab.com/e-pilot/product/checkout-and-pricing/pricing-api/compare/@epilot/pricing@0.1.10...@epilot/pricing@0.1.11) (2021-12-16)

**Note:** Version bump only for package @epilot/pricing
