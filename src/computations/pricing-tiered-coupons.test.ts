/**
 * Coupons with a cashback per consumption band (`tier_model: 'tiered_flatfee'`), Phase 2 of
 * "Conditional & Tiered Coupons" (Confluence ST 8567750688).
 *
 * This table states the spec and the decisions taken on it as examples, run through the public entry
 * point `computeAggregatedAndPriceTotals` (what pricing-api, journeys and 360 call):
 * - Bands are (previous `up_to`, `up_to`], the first starts at 0, the last has `up_to: null`. No rounding.
 * - Consumption is converted to per year from the mapping's `value` and `frequency_unit`
 *   (no `frequency_unit` = yearly). Missing (no mapping, or no value) → quantity 1, like price tiers;
 *   an entered 0 stays 0.
 * - The consumption only picks the band. The band's amount is then applied like a fixed cashback's
 *   `fixed_value`: × consumption (in the price's billing period) × cart quantity on a simple price or
 *   component (lead 5), × composite quantity in the composite slot.
 * - Simple price / component: its own mapping; it must be a variable price (`isVariablePrice`) in the
 *   coupon's unit, otherwise the coupon isn't applied.
 * - Composite slot: the coupon's own entry in `coupon_mappings` (explicit coupon mapping in the journey).
 *   No entry → not applied; entry without value → quantity 1. At least one component of the composite
 *   (selected or not) must be a variable price in the coupon's unit; the components' consumption isn't read.
 *   Without any component data the units can't be known and the coupon applies.
 * - Only `category: cashback` + `type: fixed` + `tier_model: tiered_flatfee` is tiered. A leftover
 *   `tier_model` on another coupon kind is ignored (it keeps its value when type/category change).
 * - Bands are picked like price tiers (`getPriceTierForQuantity`), and like price tiers the bounds aren't
 *   validated. A band without a decimal amount, no unit or no currency is never paid. A tiered coupon
 *   that can't apply drops out silently, like an invalid coupon today, and makes room for the next one.
 * - A 0 € band adds a 0 € cashback row, like a 0 € fixed cashback.
 *
 * Amounts are in cents.
 */
import { describe, expect, it } from 'vitest';
import * as fx from '../coupons/__tests__/tiered-coupon.fixtures';
import { getAppliedCouponTier, isTieredCoupon } from '../coupons/tiers';
import type { Coupon } from '../shared/types';
import type {
  CompositePrice,
  CompositePriceItem,
  CompositePriceItemDto,
  Price,
  PriceItem,
  PriceItemDto,
} from '../shared/types';
import { computeAggregatedAndPriceTotals } from './compute-totals';

const { yearly, simpleItem, compositeItem, withTiers, couponMapping } = fx;

type Items = Array<PriceItemDto | CompositePriceItemDto>;

type Row = {
  title: string;
  items: Items;
  /** Expected `total_details.breakdown.cashbacks` rows. */
  cashbacks: Array<{ name: string; amount: number }>;
  /** The tiered coupon can't apply: it is missing from every item's `_coupons`. */
  notApplied?: boolean;
};

const compute = (items: Items) => computeAggregatedAndPriceTotals(items);

const cashbacksOf = (result: ReturnType<typeof compute>) =>
  (result.total_details?.breakdown?.cashbacks ?? []).map(({ cashback_name, amount_total }) => ({
    name: cashback_name,
    amount: amount_total,
  }));

/** Whether the tiered coupon shows up as applied on any item or component. */
const isTieredApplied = (result: ReturnType<typeof compute>) =>
  (result.items ?? [])
    .flatMap((item) => [item, ...((item as CompositePriceItem).item_components ?? [])])
    .some((item) => ((item as PriceItem)._coupons ?? []).some(({ _id }) => _id === 'coupon#tiered'));

const tiered = (amount: number) => [{ name: 'Tiered Bonus', amount }];

const SIMPLE_PRICE_ROWS: Row[] = [
  /* Band lookup */
  {
    title: '1: 2,000 kWh/year → band 1',
    items: [simpleItem({ mapping: yearly(2000) })],
    cashbacks: tiered(5000 * 2000),
  },
  {
    title: '1b: no ids on the price or its mapping → the mapping still applies (undefined matches undefined) → band 2',
    items: [simpleItem({ price: { ...fx.energyPriceKwh, _id: undefined }, mapping: yearly(3000) })],
    cashbacks: tiered(10000 * 3000),
  },
  {
    title: '2: 2,500 kWh/year, on the bound → band 1 (inclusive)',
    items: [simpleItem({ mapping: yearly(2500) })],
    cashbacks: tiered(5000 * 2500),
  },
  {
    title: '3: 2,500.01 kWh/year → band 2 (no rounding)',
    items: [simpleItem({ mapping: yearly(2500.01) })],
    /* 100 € × 2,500.01 kWh */
    cashbacks: tiered(25000100),
  },
  {
    title: '4a: 5,000 kWh/year → band 2',
    items: [simpleItem({ mapping: yearly(5000) })],
    cashbacks: tiered(10000 * 5000),
  },
  {
    title: '4b: 5,001 kWh/year → band 3',
    items: [simpleItem({ mapping: yearly(5001) })],
    cashbacks: tiered(15000 * 5001),
  },
  {
    title: '5: 60,000 kWh/year → last band (open-ended)',
    items: [simpleItem({ mapping: yearly(60000) })],
    cashbacks: tiered(15000 * 60000),
  },
  {
    title: '6: 0 kWh → band 1, × 0 kWh = a 0 € row, like a fixed cashback',
    items: [simpleItem({ mapping: yearly(0) })],
    cashbacks: tiered(0),
  },
  { title: '7: no mapping → quantity 1 → band 1', items: [simpleItem()], cashbacks: tiered(5000) },
  {
    title: '7b: mapping without a value → quantity 1 → band 1',
    items: [simpleItem({ mapping: { frequency_unit: 'yearly' } as ReturnType<typeof yearly> })],
    cashbacks: tiered(5000),
  },

  /* Per-year conversion */
  {
    title: '8: 3,000 without frequency_unit → counted as yearly → band 2',
    items: [simpleItem({ mapping: yearly(3000, '') })],
    cashbacks: tiered(10000 * 3000),
  },
  {
    title: '9: 250 kWh/month = 3,000/year → band 2',
    items: [simpleItem({ mapping: yearly(250, 'monthly') })],
    cashbacks: tiered(10000 * 3000),
  },
  {
    title: '10: 291.67 kWh/month = 3,500.04/year, not rounded → band 2',
    items: [simpleItem({ mapping: yearly(291.67, 'monthly') })],
    /* 100 € × 3,500.04 kWh */
    cashbacks: tiered(35000400),
  },
  {
    title: '10b: 208.34 kWh/month = 2,500.08/year, not rounded → band 2',
    items: [simpleItem({ mapping: yearly(208.34, 'monthly') })],
    /* 100 € × 2,500.08 kWh */
    cashbacks: tiered(25000800),
  },
  {
    title: '11: 50 kWh/week = 2,600/year → band 2',
    items: [simpleItem({ mapping: yearly(50, 'weekly') })],
    cashbacks: tiered(10000 * 2600),
  },

  /* Multiplier */
  {
    title: '12: cart quantity 2 at 3,000 kWh → band 2 × kWh × 2, like a fixed cashback (lead 5)',
    items: [simpleItem({ mapping: yearly(3000), quantity: 2 })],
    cashbacks: tiered(10000 * 3000 * 2),
  },
  {
    title: '13: price billed monthly, 3,000 kWh/year → band 2 (per year) × 250 kWh (per month)',
    items: [simpleItem({ price: fx.energyPriceKwhMonthly, mapping: yearly(3000) })],
    cashbacks: tiered(10000 * 250),
  },

  /* Missing value with a first band ending at 0, and 0 € bands */
  {
    title: '14a: first band up_to 0 at 0 €, no mapping → quantity 1 → band 2 (like price tiers)',
    items: [
      simpleItem({
        coupons: [
          withTiers([
            { up_to: 0, fixed_value: 0, fixed_value_decimal: '0' },
            { up_to: null, fixed_value: 5000, fixed_value_decimal: '50' },
          ]),
        ],
      }),
    ],
    cashbacks: tiered(5000),
  },
  {
    title: '14c: first band up_to 0 at 0 €, 0 kWh entered → band 1, a 0 € row',
    items: [
      simpleItem({
        mapping: yearly(0),
        coupons: [
          withTiers([
            { up_to: 0, fixed_value: 0, fixed_value_decimal: '0' },
            { up_to: null, fixed_value: 5000, fixed_value_decimal: '50' },
          ]),
        ],
      }),
    ],
    cashbacks: tiered(0),
  },
  {
    title: '14b: first band up_to 0 at 0 €, 1 kWh → band 2',
    items: [
      simpleItem({
        mapping: yearly(1),
        coupons: [
          withTiers([
            { up_to: 0, fixed_value: 0, fixed_value_decimal: '0' },
            { up_to: null, fixed_value: 5000, fixed_value_decimal: '50' },
          ]),
        ],
      }),
    ],
    cashbacks: tiered(5000),
  },
  {
    title: '15: "no bonus below 1,000 kWh": 800 kWh hits a 0 € band → a 0 € row',
    items: [
      simpleItem({
        mapping: yearly(800),
        coupons: [
          withTiers([
            { up_to: 1000, fixed_value: 0, fixed_value_decimal: '0' },
            { up_to: null, fixed_value: 5000, fixed_value_decimal: '50' },
          ]),
        ],
      }),
    ],
    cashbacks: tiered(0),
  },

  /* Variable price in the unit */
  {
    title: '16: kWh price that is not variable → not applied',
    items: [simpleItem({ price: fx.fixedPriceKwh, mapping: yearly(3000) })],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '17: variable price in m³ → not applied',
    items: [simpleItem({ price: fx.energyPriceCubicMeter, mapping: yearly(3000) })],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '18: tiered kWh price without the variable_price flag is variable (isVariablePrice) → band 2',
    items: [simpleItem({ price: fx.tieredBaseFeeKwh, mapping: yearly(3000) })],
    cashbacks: tiered(10000),
  },

  /* Invalid data the API accepts */
  ...(
    [
      ['no unit', withTiers(fx.tieredCashbackCoupon.tiers, { unit: undefined })],
      ['tiers missing', withTiers(undefined)],
      ['tiers empty', withTiers([])],
      [
        'amount not a decimal',
        withTiers([
          { up_to: 2500, fixed_value: 5000, fixed_value_decimal: 'abc' },
          { up_to: null, fixed_value: 15000, fixed_value_decimal: '150' },
        ]),
      ],
      ['amount missing', withTiers([{ up_to: 2500 }, { up_to: null, fixed_value: 15000, fixed_value_decimal: '150' }])],
      ['no currency', withTiers(fx.tieredCashbackCoupon.tiers, { fixed_value_currency: undefined })],
    ] as const
  ).map(
    ([what, coupon]): Row => ({
      title: `19: invalid tiers (${what}) → not applied`,
      items: [simpleItem({ mapping: yearly(3000), coupons: [coupon] })],
      cashbacks: [],
      notApplied: true,
    }),
  ),
  {
    title: "19c: bounds aren't validated, like price tiers: unsorted bounds pick what a price tier would",
    items: [
      simpleItem({
        mapping: yearly(3000),
        coupons: [
          withTiers([
            { up_to: 5000, fixed_value: 10000, fixed_value_decimal: '100' },
            { up_to: 2500, fixed_value: 5000, fixed_value_decimal: '50' },
            { up_to: null, fixed_value: 15000, fixed_value_decimal: '150' },
          ]),
        ],
      }),
    ],
    /* getPriceTierForQuantity: 3,000 is above the previous bound 2,500 → the last band */
    cashbacks: tiered(15000 * 3000),
  },
  {
    title: '19b: amounts with leading zeros ("050", saved by an older editor) are read as numbers → 50 €',
    items: [
      simpleItem({
        mapping: yearly(2000),
        coupons: [
          withTiers([
            { up_to: 2500, fixed_value: 5000, fixed_value_decimal: '050' },
            { up_to: null, fixed_value: 15000, fixed_value_decimal: '0150' },
          ]),
        ],
      }),
    ],
    cashbacks: tiered(5000 * 2000),
  },

  /* Which fields count */
  {
    title: '20: tier_model standard with tiers stored → flat fixed_value, tiers ignored (today: × consumption, lead 5)',
    items: [
      simpleItem({
        mapping: yearly(3000),
        coupons: [{ ...fx.tieredCashbackCoupon, tier_model: 'standard', fixed_value: 2000, fixed_value_decimal: '20' }],
      }),
    ],
    cashbacks: tiered(2000 * 3000),
  },
  {
    title: '20b: tier_model missing with tiers stored → flat fixed_value, tiers ignored',
    items: [
      simpleItem({
        mapping: yearly(3000),
        coupons: [{ ...fx.tieredCashbackCoupon, tier_model: undefined, fixed_value: 2000, fixed_value_decimal: '20' }],
      }),
    ],
    cashbacks: tiered(2000 * 3000),
  },
  {
    title: '21: tiered with a leftover fixed_value of 20 € → tiers used, fixed_value ignored',
    items: [
      simpleItem({
        mapping: yearly(3000),
        coupons: [{ ...fx.tieredCashbackCoupon, fixed_value: 2000, fixed_value_decimal: '20' }],
      }),
    ],
    cashbacks: tiered(10000 * 3000),
  },

  /* Competing coupons: only the first one applies on a simple price */
  {
    title: '22a: tiered (2,000 kWh → 50 €) vs. flat 80 € → flat sorts first and applies (× kWh today, lead 5)',
    items: [simpleItem({ mapping: yearly(2000), coupons: [fx.tieredCashbackCoupon, fx.flatCashbackCoupon80] })],
    cashbacks: [{ name: 'Flat Bonus', amount: 8000 * 2000 }],
    notApplied: true,
  },
  {
    title: '22b: tiered (6,000 kWh → 150 €) vs. flat 80 € → tiered sorts first by its band amount',
    items: [simpleItem({ mapping: yearly(6000), coupons: [fx.flatCashbackCoupon80, fx.tieredCashbackCoupon] })],
    cashbacks: tiered(15000 * 6000),
  },
  {
    title: '23: tiered not applied (price not variable) → the flat coupon applies instead',
    items: [
      simpleItem({
        price: fx.fixedPriceKwh,
        mapping: yearly(3000),
        coupons: [fx.tieredCashbackCoupon, fx.flatCashbackCoupon80],
      }),
    ],
    cashbacks: [{ name: 'Flat Bonus', amount: 8000 }],
    notApplied: true,
  },
  {
    title: '24: tiered vs. percentage cashback → percentage sorts first (existing order), tiered not applied',
    items: [simpleItem({ mapping: yearly(3000), coupons: [fx.tieredCashbackCoupon, fx.percentageCashbackCoupon10] })],
    /* 10 % of 0.30 € × 3,000 kWh */
    cashbacks: [{ name: 'Percentage Bonus', amount: 9000 }],
    notApplied: true,
  },
  {
    title: '25: requires a promo code that is not redeemed → not applied',
    items: [
      simpleItem({ mapping: yearly(3000), coupons: [{ ...fx.tieredCashbackCoupon, requires_promo_code: true }] }),
    ],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '26: leftover tier_model on a percentage cashback → normal percentage cashback',
    items: [
      simpleItem({
        mapping: yearly(3000),
        coupons: [{ ...fx.tieredCashbackCoupon, type: 'percentage', percentage_value: '10' }],
      }),
    ],
    cashbacks: tiered(9000),
  },
];

/** A composite with the coupon mapped to 3,000 kWh, with the given components on the item and in its definition. */
const withItemComponents = (onItem: Price[] | undefined, inDefinition: Price[] | undefined): CompositePriceItemDto => {
  const item = compositeItem({
    components: (inDefinition ?? []).map((price) => ({ price })),
    couponMappings: [couponMapping(3000)],
  });

  return {
    ...item,
    _price: { ...(item._price as CompositePrice), price_components: inDefinition },
    ...(onItem && { item_components: onItem.map((price) => ({ price_id: price._id, quantity: 1, _price: price })) }),
  } as CompositePriceItemDto;
};

const COMPOSITE_ROWS: Row[] = [
  {
    title: '27: coupon on a component (not the composite slot) → reads that component’s own mapping',
    items: [
      compositeItem({
        components: [
          { price: fx.tieredBaseFeeKwh, mapping: yearly(6000) },
          { price: fx.energyPriceKwh, mapping: yearly(3000), coupons: [fx.tieredCashbackCoupon] },
        ],
        coupons: [],
      }),
    ],
    /* like a fixed cashback on a component: × the component's consumption (lead 5) */
    cashbacks: tiered(10000 * 3000),
  },
  {
    title: '27b: coupon on a component without ids, mapping without price_id → the mapping still applies → band 2',
    items: [
      compositeItem({
        components: [
          {
            price: { ...fx.energyPriceKwh, _id: undefined },
            mapping: yearly(3000),
            coupons: [fx.tieredCashbackCoupon],
          },
        ],
        coupons: [],
      }),
    ],
    cashbacks: tiered(10000 * 3000),
  },
  {
    title: '28: A (base fee + energy), coupon mapped to 3,000 → band 2',
    items: [fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), { couponMappings: [couponMapping(3000)] })],
    cashbacks: tiered(10000),
  },
  {
    title: '28b: composite flagged only on the item (is_composite_price), coupon mapped to 3,000 → band 2',
    items: [
      ((item) => ({
        ...item,
        is_composite_price: true,
        _price: { ...item._price, is_composite_price: undefined },
      }))(fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), { couponMappings: [couponMapping(3000)] })),
    ] as Items,
    cashbacks: tiered(10000),
  },
  {
    title: '29: B (energy + grid, one input), coupon mapped to that input (3,000) → band 2, not the sum',
    items: [fx.compositeEnergyAndGrid(yearly(3000), yearly(3000), { couponMappings: [couponMapping(3000)] })],
    cashbacks: tiered(10000),
  },
  {
    title: '30: C (HT 2,000 / NT 1,500), coupon mapped to a formula input HT + NT (3,500) → band 2',
    items: [fx.compositeHighLowTariff(yearly(2000), yearly(1500), { couponMappings: [couponMapping(3500)] })],
    cashbacks: tiered(10000),
  },
  {
    title: '31: C with HT = NT = 1,500, coupon mapped to HT + NT (3,000) → band 2 (rule A gave band 1)',
    items: [fx.compositeHighLowTariff(yearly(1500), yearly(1500), { couponMappings: [couponMapping(3000)] })],
    cashbacks: tiered(10000),
  },
  {
    title: '32: components mapped (3,000), coupon not mapped → not applied, no guess from the components',
    items: [fx.compositeEnergyAndGrid(yearly(3000), yearly(3000))],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '32b: only another coupon is mapped → not applied',
    items: [
      fx.compositeEnergyAndGrid(yearly(3000), yearly(3000), {
        couponMappings: [couponMapping(3000, 'yearly', 'coupon#other')],
      }),
    ],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '33: coupon mapped to 250/month = 3,000/year → band 2; the components’ own values are not read',
    items: [fx.compositeEnergyAndGrid(yearly(9000), yearly(9000), { couponMappings: [couponMapping(250, 'monthly')] })],
    cashbacks: tiered(10000),
  },
  {
    title: '33b: coupon mapped, nothing entered → quantity 1 → band 1',
    items: [fx.compositeEnergyAndGrid(undefined, undefined, { couponMappings: [couponMapping()] })],
    cashbacks: tiered(5000),
  },
  {
    title: '33c: coupon mapped, 0 entered → band 1',
    items: [fx.compositeEnergyAndGrid(yearly(3000), yearly(3000), { couponMappings: [couponMapping(0)] })],
    cashbacks: tiered(5000),
  },
  {
    title: '34: A without any mapping → not applied',
    items: [fx.compositeBaseFeeAndEnergy()],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '35: only m³ and unit-less components, kWh coupon mapped → not applied',
    items: [
      compositeItem({
        components: [{ price: fx.plainBaseFee }, { price: fx.energyPriceCubicMeter, mapping: yearly(3000) }],
        couponMappings: [couponMapping(3000)],
      }),
    ],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '35c: coupon in m², kWh component → not applied, the flat coupon still applies',
    items: [
      fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), {
        coupons: [fx.flatCashbackCoupon80, withTiers(fx.tieredCashbackCoupon.tiers, { unit: 'm2' })],
        couponMappings: [couponMapping(3000)],
      }),
    ],
    cashbacks: [{ name: 'Flat Bonus', amount: 8000 }],
    notApplied: true,
  },
  {
    title: '35d: base price only, coupon mapped with a value → not applied',
    items: [compositeItem({ components: [{ price: fx.plainBaseFee }], couponMappings: [couponMapping(3000)] })],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '35e: base price only, coupon mapped without a value → not applied',
    items: [compositeItem({ components: [{ price: fx.plainBaseFee }], couponMappings: [couponMapping()] })],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '35f: kWh component that is not variable → not applied',
    items: [
      compositeItem({
        components: [{ price: fx.fixedPriceKwh, mapping: yearly(3000) }],
        couponMappings: [couponMapping(3000)],
      }),
    ],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '35g: one variable kWh component among others → band 2',
    items: [
      compositeItem({
        components: [{ price: fx.plainBaseFee }, { price: fx.energyPriceCubicMeter }, { price: fx.energyPriceKwh }],
        couponMappings: [couponMapping(3000)],
      }),
    ],
    cashbacks: tiered(10000),
  },
  {
    title: '35h: the only variable kWh component is optional and not on the item → band 2',
    items: [withItemComponents([fx.plainBaseFee], [fx.plainBaseFee, fx.energyPriceKwh])],
    cashbacks: tiered(10000),
  },
  {
    title: '35i: components only on the item (item_components), one variable in kWh → band 2',
    items: [withItemComponents([fx.plainBaseFee, fx.energyPriceKwh], undefined)],
    cashbacks: tiered(10000),
  },
  {
    title: '35j: components only on the item (item_components), none fitting → not applied',
    items: [withItemComponents([fx.plainBaseFee], undefined)],
    cashbacks: [],
    notApplied: true,
  },
  {
    title: '35n: definition not hydrated (a relation, no component data) → applied → band 2',
    items: [
      {
        ...withItemComponents(undefined, undefined),
        _price: { is_composite_price: true, price_components: { $relation: [{ entity_id: 'price#energy' }] } },
      } as CompositePriceItemDto,
    ],
    cashbacks: tiered(10000),
  },
  {
    title: '35o: definition is a plain list of references → applied → band 2',
    items: [withItemComponents([fx.plainBaseFee], [{ entity_id: 'price#energy' } as unknown as Price])],
    cashbacks: tiered(10000),
  },
  {
    title: '35k: no component data at all → the units are unknown, applied → band 2',
    items: [withItemComponents(undefined, undefined)],
    cashbacks: tiered(10000),
  },
  {
    title: '35l: item components without a price and no definition → applied → band 2',
    items: [{ ...withItemComponents(undefined, undefined), item_components: [{ quantity: 1 }] }],
    cashbacks: tiered(10000),
  },
  {
    title: '35m: GetAG kWh component without get_ag (compacted snapshot) → applied → band 2',
    items: [
      compositeItem({
        components: [{ price: { ...fx.energyPriceKwh, pricing_model: 'external_getag', variable_price: false } }],
        couponMappings: [couponMapping(3000)],
      }),
    ],
    cashbacks: tiered(10000),
  },
  {
    title: "35b: the coupon mapping gives the value, not the components' 9,000 kWh",
    items: [
      compositeItem({
        components: [
          { price: fx.fixedPriceKwh, mapping: yearly(9000) },
          { price: fx.energyPriceKwh, mapping: yearly(9000) },
        ],
        couponMappings: [couponMapping(3000)],
      }),
    ],
    cashbacks: tiered(10000),
  },
  {
    title: '36: composite quantity 2, coupon mapped to 3,000 → 2 × band 2',
    items: [
      fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), { quantity: 2, couponMappings: [couponMapping(3000)] }),
    ],
    cashbacks: tiered(20000),
  },
  {
    title: '37: tiered + flat 80 € in the composite slot → both apply as separate rows (existing composite rule)',
    items: [
      fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), {
        coupons: [fx.flatCashbackCoupon80, fx.tieredCashbackCoupon],
        couponMappings: [couponMapping(3000)],
      }),
    ],
    cashbacks: [...tiered(10000), { name: 'Flat Bonus', amount: 8000 }],
  },
  {
    title: '37a: tiered not mapped + flat 80 € → tiered not applied, the flat coupon still applies',
    items: [
      fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), {
        coupons: [fx.flatCashbackCoupon80, fx.tieredCashbackCoupon],
      }),
    ],
    cashbacks: [{ name: 'Flat Bonus', amount: 8000 }],
    notApplied: true,
  },
  {
    title: '37b: invalid tiers in the composite slot → not applied, the flat coupon still applies',
    items: [
      fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), {
        coupons: [fx.flatCashbackCoupon80, withTiers([])],
      }),
    ],
    cashbacks: [{ name: 'Flat Bonus', amount: 8000 }],
    notApplied: true,
  },
];

/** Rows with a tiered coupon in the composite slot, not on a component. */
const SLOT_ROWS = COMPOSITE_ROWS.filter(({ items }) => ((items[0]._coupons ?? []) as Coupon[]).some(isTieredCoupon));

const ALL_ROWS = [...SIMPLE_PRICE_ROWS, ...COMPOSITE_ROWS];

describe('tiered cashback coupons', () => {
  describe('simple price and component path', () => {
    it.each(SIMPLE_PRICE_ROWS)('$title', ({ items, cashbacks, notApplied = false }) => {
      const result = compute(items);

      expect(cashbacksOf(result)).toEqual(cashbacks);
      expect(isTieredApplied(result)).toBe(!notApplied);
    });
  });

  describe('composite slot', () => {
    it.each(COMPOSITE_ROWS)('$title', ({ items, cashbacks, notApplied = false }) => {
      const result = compute(items);

      expect(cashbacksOf(result)).toEqual(cashbacks);
      expect(isTieredApplied(result)).toBe(!notApplied);
    });
  });

  describe('38: recomputing the result gives the same result', () => {
    it.each(ALL_ROWS)('$title', ({ items }) => {
      const result = compute(items);
      const recomputed = compute(result.items as Items);

      expect(cashbacksOf(recomputed)).toEqual(cashbacksOf(result));
      expect(isTieredApplied(recomputed)).toBe(isTieredApplied(result));
    });
  });

  describe('39: getAppliedCouponTier gives the band the computation applied', () => {
    it.each(ALL_ROWS)('$title', ({ items }) => {
      const result = compute(items);

      items.forEach((input, index) => {
        const output = result.items?.[index] as CompositePriceItem;
        /* Components as the computation builds them from the composite's price components (`computeCompositePrice`) */
        const definition = (input._price as CompositePrice | undefined)?.price_components;
        const components = (Array.isArray(definition) ? definition : []).map(
          (component): PriceItemDto => ({
            price_id: component._id,
            _price: component,
            _coupons: (component as Price & { _coupons?: Coupon[] })._coupons,
          }),
        );
        const lineItems: Array<[PriceItemDto | CompositePriceItemDto, PriceItem | undefined, CompositePriceItemDto?]> =
          [
            [input, output],
            ...components.map((component, i): [PriceItemDto, PriceItem | undefined, CompositePriceItemDto] => [
              component,
              output.item_components?.[i],
              input as CompositePriceItemDto,
            ]),
          ];

        for (const [inputItem, outputItem, parentItem] of lineItems) {
          for (const applied of ((outputItem?._coupons ?? []) as Coupon[]).filter(isTieredCoupon)) {
            const coupon = ((inputItem._coupons ?? []) as Coupon[]).find(({ _id }) => _id === applied._id) as Coupon;
            const band = getAppliedCouponTier(coupon, inputItem, parentItem);

            expect(band?.fixed_value_decimal.trim()).toBe(applied.fixed_value_decimal);
            expect(coupon.tiers).toContain(band);
          }
        }
      });
    });
  });

  describe('40: getAppliedCouponTier and the computation agree on the composite slot', () => {
    it.each(SLOT_ROWS)('$title', ({ items, notApplied = false }) => {
      const coupon = ((items[0]._coupons ?? []) as Coupon[]).find(isTieredCoupon) as Coupon;
      const result = compute(items);

      for (const item of [items[0], result.items?.[0] as CompositePriceItem]) {
        expect(getAppliedCouponTier(coupon, item) !== undefined).toBe(!notApplied);
      }
    });
  });

  describe('41: a frozen (immutable) composite gives the same result', () => {
    it.each(SLOT_ROWS)('$title', ({ items }) => {
      const result = compute(items);
      const frozen = compute([{ ...items[0], _immutable_pricing_details: result }] as Items);

      expect(cashbacksOf(frozen)).toEqual(cashbacksOf(result));
    });
  });

  describe('output per coupon', () => {
    it('reports the applied tiered coupon like a fixed cashback with its band amount, on a simple price', () => {
      const result = compute([simpleItem({ mapping: yearly(250, 'monthly') })]);
      const item = result.items?.[0] as PriceItem;

      /* band 2 (100 €) × 3,000 kWh, like a fixed cashback */
      expect(item.cashback_amount).toBe(10000 * 3000);
      expect(item.cashback_period).toBe('0');
      expect(item._coupons).toEqual([
        expect.objectContaining({
          _id: 'coupon#tiered',
          fixed_value: 10000,
          fixed_value_decimal: '100',
          tiers: fx.tieredCashbackCoupon.tiers,
        }),
      ]);
      /* As for a fixed cashback on a price: the amount is on the item, not on the coupon */
      expect(item._coupons?.[0]).not.toHaveProperty('cashback_amount');
    });

    it('gives a display the band from getAppliedCouponTier: per year, first band without consumption, none for other coupons', () => {
      const item = simpleItem({ mapping: yearly(250, 'monthly') });

      expect(getAppliedCouponTier(fx.tieredCashbackCoupon, item)).toBe(fx.tieredCashbackCoupon.tiers[1]);
      expect(getAppliedCouponTier(fx.tieredCashbackCoupon, simpleItem())).toBe(fx.tieredCashbackCoupon.tiers[0]);
      expect(getAppliedCouponTier(fx.flatCashbackCoupon80, item)).toBeUndefined();
    });

    it('reports the applied tiered coupon with its band amount, in the composite slot', () => {
      const result = compute([
        fx.compositeBaseFeeAndEnergy(yearly(3000), yearly(3000), { couponMappings: [couponMapping(500, 'monthly')] }),
      ]);
      const item = result.items?.[0] as CompositePriceItem;

      expect(item._coupons).toEqual([
        expect.objectContaining({
          _id: 'coupon#tiered',
          cashback_amount: 15000,
          cashback_amount_decimal: '150',
          fixed_value: 15000,
          fixed_value_decimal: '150',
        }),
      ]);
    });

    it('pays the first band when the coupon is mapped but nothing was entered (quantity 1 picks it)', () => {
      const result = compute([fx.compositeEnergyAndGrid(undefined, undefined, { couponMappings: [couponMapping()] })]);
      const item = result.items?.[0] as CompositePriceItem;

      expect(item._coupons).toEqual([expect.objectContaining({ fixed_value: 5000, cashback_amount: 5000 })]);
    });

    it('keeps coupon_mappings on the computed composite item', () => {
      const result = compute([
        fx.compositeEnergyAndGrid(undefined, undefined, { couponMappings: [couponMapping(3000)] }),
      ]);

      expect(result.items?.[0]).toEqual(expect.objectContaining({ coupon_mappings: [couponMapping(3000)] }));
    });

    it('applies a 0 € band with amount 0 and a 0 € cashback row, like a fixed cashback', () => {
      const result = compute([
        simpleItem({
          mapping: yearly(800),
          coupons: [
            withTiers([
              { up_to: 1000, fixed_value: 0, fixed_value_decimal: '0' },
              { up_to: null, fixed_value: 5000, fixed_value_decimal: '50' },
            ]),
          ],
        }),
      ]);
      const item = result.items?.[0] as PriceItem;

      expect(item._coupons).toEqual([
        expect.objectContaining({ _id: 'coupon#tiered', fixed_value: 0, fixed_value_decimal: '0' }),
      ]);
      expect(cashbacksOf(result)).toEqual(tiered(0));
    });

    it('leaves the price amounts unchanged (a cashback is paid out, not deducted)', () => {
      const withCoupon = compute([simpleItem({ mapping: yearly(3000) })]);
      const withoutCoupon = compute([simpleItem({ mapping: yearly(3000), coupons: [] })]);

      expect(withCoupon.amount_total).toBe(withoutCoupon.amount_total);
      expect(withCoupon.amount_subtotal).toBe(withoutCoupon.amount_subtotal);
    });

    it('subtracts the cashback pro rata from a monthly recurrence', () => {
      const result = compute([simpleItem({ price: fx.energyPriceKwhMonthly, mapping: yearly(3000) })]);
      const [recurrence] = result.total_details?.breakdown?.recurrences ?? [];

      /* 0.30 € × 250 kWh = 75 €/month; 100 € × 250 kWh = 25,000 €, / 12 = 2,083.33 €/month (lead 5) */
      expect(recurrence?.amount_total).toBe(7500);
      expect(recurrence?.after_cashback_amount_total).toBe(7500 - 208333);
    });
  });
});
