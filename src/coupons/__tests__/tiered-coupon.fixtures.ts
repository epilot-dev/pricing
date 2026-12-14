import type { CompositePriceItemDto, Price, PriceInputMapping, PriceItemDto } from '../../shared/types';
import type { Coupon, CouponInputMapping } from '../tiers-sdk-types';

/**
 * Fixtures for coupons with a cashback per consumption band (`tier_model: 'tiered_flatfee'`).
 *
 * The bands mirror the test coupon in the dev org:
 * up to 2,500 kWh → 50 €, up to 5,000 kWh → 100 €, above → 150 €.
 * A band is (previous `up_to`, `up_to`], like price tiers.
 */

export const tieredCashbackCoupon: Coupon = {
  _id: 'coupon#tiered',
  _schema: 'coupon',
  _org: 'org#1',
  _created_at: '2026-12-01T09:00:00.000Z',
  _updated_at: '2026-12-01T09:00:00.000Z',
  _title: 'Tiered Bonus',
  name: 'Tiered Bonus',
  type: 'fixed',
  category: 'cashback',
  cashback_period: '0',
  /* Saved by the editor while tiered: currency only, amount 0 */
  fixed_value: 0,
  fixed_value_decimal: '0.00',
  fixed_value_currency: 'EUR',
  tier_model: 'tiered_flatfee',
  unit: 'kwh',
  tiers: [
    { up_to: 2500, fixed_value: 5000, fixed_value_decimal: '50' },
    { up_to: 5000, fixed_value: 10000, fixed_value_decimal: '100' },
    { up_to: null, fixed_value: 15000, fixed_value_decimal: '150' },
  ],
};

export const withTiers = (tiers: unknown, overrides: Partial<Coupon> = {}): Coupon => ({
  ...tieredCashbackCoupon,
  tiers,
  ...overrides,
});

/** A plain fixed cashback (`tier_model` unset) to compete with the tiered one. */
export const flatCashbackCoupon80: Coupon = {
  _id: 'coupon#flat80',
  _schema: 'coupon',
  _org: 'org#1',
  _created_at: '2026-12-01T09:00:00.000Z',
  _updated_at: '2026-12-01T09:00:00.000Z',
  _title: 'Flat Bonus',
  name: 'Flat Bonus',
  type: 'fixed',
  category: 'cashback',
  cashback_period: '0',
  fixed_value: 8000,
  fixed_value_decimal: '80',
  fixed_value_currency: 'EUR',
};

export const percentageCashbackCoupon10: Coupon = {
  _id: 'coupon#pct10',
  _schema: 'coupon',
  _org: 'org#1',
  _created_at: '2026-12-01T09:00:00.000Z',
  _updated_at: '2026-12-01T09:00:00.000Z',
  _title: 'Percentage Bonus',
  name: 'Percentage Bonus',
  type: 'percentage',
  category: 'cashback',
  cashback_period: '0',
  percentage_value: '10',
};

/* ---------- Prices ---------- */

const basePrice = {
  _schema: 'price',
  active: true,
  unit_amount_currency: 'EUR',
  is_tax_inclusive: true,
  type: 'recurring',
  billing_period: 'yearly',
} as const;

/** Energy price (Arbeitspreis): variable per-unit price in kWh, 0.30 €/kWh, billed yearly. */
export const energyPriceKwh: Price = {
  ...basePrice,
  _id: 'price#energy',
  _title: 'Energy price',
  description: 'Energy price',
  pricing_model: 'per_unit',
  variable_price: true,
  unit: 'kwh',
  unit_amount: 30,
  unit_amount_decimal: '0.30',
};

/** Grid usage price (Netznutzung): another variable kWh price, usually mapped to the same input. */
export const gridPriceKwh: Price = {
  ...energyPriceKwh,
  _id: 'price#grid',
  _title: 'Grid price',
  description: 'Grid price',
  unit_amount: 10,
  unit_amount_decimal: '0.10',
};

/** High tariff (HT) and low tariff (NT): two variable kWh prices fed by separate inputs. */
export const highTariffPriceKwh: Price = { ...energyPriceKwh, _id: 'price#ht', _title: 'HT', description: 'HT' };
export const lowTariffPriceKwh: Price = {
  ...energyPriceKwh,
  _id: 'price#nt',
  _title: 'NT',
  description: 'NT',
  unit_amount: 20,
  unit_amount_decimal: '0.20',
};

/** Same energy price billed monthly. */
export const energyPriceKwhMonthly: Price = {
  ...energyPriceKwh,
  _id: 'price#energy-monthly',
  billing_period: 'monthly',
};

/** A kWh price that isn't variable: the customer can't enter a consumption for it. */
export const fixedPriceKwh: Price = { ...energyPriceKwh, _id: 'price#fixed-kwh', variable_price: false };

/** Variable price in another unit. */
export const energyPriceCubicMeter: Price = { ...energyPriceKwh, _id: 'price#m3', unit: 'cubic-meter' };

/** Base fee (Grundgebühr) tiered by kWh, saved without the `variable_price` flag. */
export const tieredBaseFeeKwh: Price = {
  ...basePrice,
  _id: 'price#base-fee',
  _title: 'Base fee',
  description: 'Base fee',
  pricing_model: 'tiered_flatfee',
  unit: 'kwh',
  tiers: [
    { up_to: 5000, flat_fee_amount: 6000, flat_fee_amount_decimal: '60' },
    { up_to: null, flat_fee_amount: 9000, flat_fee_amount_decimal: '90' },
  ],
};

/** Fixed monthly base fee without a unit (not variable). */
export const plainBaseFee: Price = {
  ...basePrice,
  _id: 'price#plain-base-fee',
  _title: 'Plain base fee',
  description: 'Plain base fee',
  pricing_model: 'per_unit',
  unit_amount: 1000,
  unit_amount_decimal: '10.00',
  billing_period: 'monthly',
};

/* ---------- Items ---------- */

export const yearly = (value: number, frequency_unit: string | undefined = 'yearly') =>
  ({ value, ...(frequency_unit && { frequency_unit }) }) as Omit<PriceInputMapping, 'price_id'>;

type SimpleItemOptions = {
  price?: Price;
  coupons?: Coupon[];
  /** Mapping for the price; omit for "no mapping". */
  mapping?: Omit<PriceInputMapping, 'price_id'>;
  quantity?: number;
};

export const simpleItem = ({
  price = energyPriceKwh,
  coupons = [tieredCashbackCoupon],
  mapping,
  quantity = 1,
}: SimpleItemOptions = {}): PriceItemDto => ({
  price_id: price._id,
  product_id: 'prod#1',
  quantity,
  _price: price,
  _coupons: coupons,
  ...(mapping && { price_mappings: [{ price_id: price._id, ...mapping }] }),
});

type CompositeComponent = {
  price: Price;
  mapping?: Omit<PriceInputMapping, 'price_id'>;
  /** Coupons on the component itself (not the composite slot). */
  coupons?: Coupon[];
};

type CompositeItemOptions = {
  components: CompositeComponent[];
  coupons?: Coupon[];
  /** Consumption mapped to coupons in the composite slot; omit for "not mapped". */
  couponMappings?: CouponInputMapping[];
  quantity?: number;
};

/** A coupon mapping for the composite slot; without a value = mapped, nothing entered. */
export const couponMapping = (
  value?: number,
  frequency_unit: string | undefined = 'yearly',
  coupon_id = tieredCashbackCoupon._id,
): CouponInputMapping => ({
  coupon_id,
  ...(value !== undefined && { value }),
  ...(value !== undefined &&
    frequency_unit && { frequency_unit: frequency_unit as CouponInputMapping['frequency_unit'] }),
});

export const compositeItem = ({
  components,
  coupons = [tieredCashbackCoupon],
  couponMappings,
  quantity = 1,
}: CompositeItemOptions): CompositePriceItemDto => {
  const mappings = components
    .filter((component) => component.mapping)
    .map((component) => ({ price_id: component.price._id, ...component.mapping }));

  return {
    price_id: 'price#composite',
    product_id: 'prod#1',
    quantity,
    _coupons: coupons,
    _price: {
      _id: 'price#composite',
      _schema: 'price',
      _title: 'Electricity tariff',
      description: 'Electricity tariff',
      active: true,
      is_composite_price: true,
      unit_amount_currency: 'EUR',
      price_components: components.map((component) => ({
        ...component.price,
        _coupons: component.coupons ?? [],
      })),
    },
    ...(mappings.length > 0 && { price_mappings: mappings }),
    ...(couponMappings && { coupon_mappings: couponMappings }),
  } as CompositePriceItemDto;
};

/** Composite A: base fee tiered by kWh + energy price. */
export const compositeBaseFeeAndEnergy = (
  baseFeeMapping?: CompositeComponent['mapping'],
  energyMapping?: CompositeComponent['mapping'],
  options: Omit<CompositeItemOptions, 'components'> = {},
) =>
  compositeItem({
    components: [
      { price: tieredBaseFeeKwh, mapping: baseFeeMapping },
      { price: energyPriceKwh, mapping: energyMapping },
    ],
    ...options,
  });

/** Composite B: energy price + grid price, both mapped to the same consumption input. */
export const compositeEnergyAndGrid = (
  energyMapping?: CompositeComponent['mapping'],
  gridMapping?: CompositeComponent['mapping'],
  options: Omit<CompositeItemOptions, 'components'> = {},
) =>
  compositeItem({
    components: [
      { price: energyPriceKwh, mapping: energyMapping },
      { price: gridPriceKwh, mapping: gridMapping },
    ],
    ...options,
  });

/** Composite C: high tariff + low tariff, mapped to separate inputs. */
export const compositeHighLowTariff = (
  htMapping?: CompositeComponent['mapping'],
  ntMapping?: CompositeComponent['mapping'],
  options: Omit<CompositeItemOptions, 'components'> = {},
) =>
  compositeItem({
    components: [
      { price: highTariffPriceKwh, mapping: htMapping },
      { price: lowTariffPriceKwh, mapping: ntMapping },
    ],
    ...options,
  });
