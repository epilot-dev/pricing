import { describe, expect, it } from 'vitest';
import type { CompositePriceItemDto, Coupon, PriceItemDto } from '../shared/types';
import { computeAggregatedAndPriceTotals } from './compute-totals';

const tax = { _id: 'tax', type: 'VAT', rate: 19, active: true };

const percentageCoupon = (percentage: string) =>
  ({
    _id: 'coupon',
    name: 'Discount',
    category: 'discount',
    type: 'percentage',
    percentage_value: percentage,
    active: true,
  }) as unknown as Coupon;

const fixedCoupon = {
  _id: 'coupon',
  name: 'Discount',
  category: 'discount',
  type: 'fixed',
  fixed_value: 5,
  fixed_value_decimal: '0.05',
  fixed_value_currency: 'EUR',
  active: true,
} as unknown as Coupon;

/** 3000 kWh a year = 1000 * 0.40 + 2000 * 0.30 = 1000.00 per contract */
const graduatedItem = (quantity: number, coupon?: Coupon, isTaxInclusive = true) =>
  ({
    quantity,
    price_id: 'price',
    product_id: 'product',
    price_mappings: [{ price_id: 'price', value: 3000, frequency_unit: 'yearly' }],
    taxes: [{ tax }],
    ...(coupon && { _coupons: [coupon] }),
    _price: {
      _id: 'price',
      pricing_model: 'tiered_graduated',
      is_tax_inclusive: isTaxInclusive,
      unit_amount_currency: 'EUR',
      type: 'recurring',
      billing_period: 'yearly',
      variable_price: true,
      unit: 'kwh',
      tax: [tax],
      tiers: [
        { up_to: 1000, unit_amount: 40, unit_amount_decimal: '0.40' },
        { up_to: null, unit_amount: 30, unit_amount_decimal: '0.30' },
      ],
    },
    _product: { _id: 'product', type: 'product' },
  }) as unknown as PriceItemDto;

const TOTAL_FIELDS = [
  'amount_subtotal',
  'amount_total',
  'amount_tax',
  'discount_amount',
  'discount_amount_net',
  'tax_discount_amount',
  'before_discount_amount_total',
] as const;

const computeItem = (item: PriceItemDto) =>
  computeAggregatedAndPriceTotals([item]).items![0] as unknown as Record<string, number>;

describe('discount coupons on tiered graduated prices with a quantity', () => {
  it.each([true, false])('keeps the total when the coupon takes 0% off (tax inclusive: %s)', (isTaxInclusive) => {
    const withoutCoupon = computeAggregatedAndPriceTotals([graduatedItem(2, undefined, isTaxInclusive)]);
    const withCoupon = computeAggregatedAndPriceTotals([graduatedItem(2, percentageCoupon('0'), isTaxInclusive)]);

    expect(withCoupon.amount_total).toBe(withoutCoupon.amount_total);
    expect(withCoupon.amount_subtotal).toBe(withoutCoupon.amount_subtotal);
    expect(withCoupon.amount_tax).toBe(withoutCoupon.amount_tax);
  });

  it('takes a percentage off every contract', () => {
    const { amount_total, items } = computeAggregatedAndPriceTotals([graduatedItem(2, percentageCoupon('10'))]);

    expect(amount_total).toBe(180000);
    expect(items![0]).toMatchObject({ discount_amount: 20000, before_discount_amount_total: 200000 });
  });

  it.each([
    ['percentage', percentageCoupon('10')],
    ['fixed', fixedCoupon],
  ])('multiplies the totals by the quantity, not the unit amounts (%s)', (_, coupon) => {
    const one = computeItem(graduatedItem(1, coupon));
    const three = computeItem(graduatedItem(3, coupon));

    for (const field of TOTAL_FIELDS) {
      expect(Math.abs(three[field] - one[field] * 3), field).toBeLessThanOrEqual(2);
    }
    expect(three.unit_amount_gross).toBe(one.unit_amount_gross);
    expect(three.unit_discount_amount).toBe(one.unit_discount_amount);
  });

  it('applies the quantity of the composite price to a graduated component', () => {
    const { price_mappings, ...component } = graduatedItem(1, percentageCoupon('10'));
    const composite = {
      quantity: 2,
      is_composite_price: true,
      price_id: 'composite',
      product_id: 'product',
      price_mappings,
      item_components: [component],
      _price: { _id: 'composite', is_composite_price: true, unit_amount_currency: 'EUR' },
    } as unknown as CompositePriceItemDto;

    expect(computeAggregatedAndPriceTotals([composite]).amount_total).toBe(180000);
  });

  it('gives the same totals when a computed item is computed again', () => {
    const first = computeAggregatedAndPriceTotals([graduatedItem(2, percentageCoupon('10'))]);
    const second = computeAggregatedAndPriceTotals(first.items as PriceItemDto[]);

    expect(second.amount_total).toBe(first.amount_total);
  });
});
