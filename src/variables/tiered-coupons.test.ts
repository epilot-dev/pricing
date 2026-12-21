/**
 * Order table and documents for tiered cashback coupons (`tier_model: 'tiered_flatfee'`).
 *
 * The order table reads a coupon's `fixed_value` from the line item's `_coupons`. The calculation reports an
 * applied tiered coupon there as a fixed cashback with its band's amount, and drops one that can't apply,
 * so the table needs no tier logic of its own. These tests pin that: an order computed with tiered coupons
 * shows the band, not the stored `fixed_value: 0`.
 */
import { describe, expect, it } from 'vitest';
import { computeAggregatedAndPriceTotals } from '../computations/compute-totals';
import * as fx from '../coupons/__tests__/tiered-coupon.fixtures';
import type { CompositePriceItemDto, I18n, PriceItemDto } from '../shared/types';
import { processOrderTableData } from './process-order-table-data';

/* Writes the interpolation values into the label, so the test sees the formatted coupon value */
const i18n = {
  t: (key: string, options?: unknown) =>
    options && typeof options === 'object' ? `${key} ${(options as { value?: string }).value ?? ''}`.trim() : key,
  language: 'de',
} as I18n;

/** An order as it is stored: the computed line items and totals. */
const orderTableFor = (items: Array<PriceItemDto | CompositePriceItemDto>) => {
  const { items: lineItems, ...totals } = computeAggregatedAndPriceTotals(items);
  const order = structuredClone({ ...totals, line_items: lineItems, currency: 'EUR' });

  return processOrderTableData(order, i18n);
};

/* Intl formats amounts with non-breaking spaces */
const plain = (text: string) => text.replace(/\s/g, ' ');

const couponRows = (table: ReturnType<typeof orderTableFor>) =>
  (table.products as Array<{ name: string; description: string; price: { amount_total: string } }>)
    .filter(({ name }) => name === fx.tieredCashbackCoupon.name)
    .map(({ description, price }) => ({ description: plain(description), amount_total: plain(price.amount_total) }));

describe('processOrderTableData with tiered cashback coupons', () => {
  it('shows the band amount for a coupon on a simple variable price', () => {
    /* 3,000 kWh/year → band up to 5,000 → 100 €, multiplied by consumption like any fixed cashback */
    const table = orderTableFor([fx.simpleItem({ mapping: fx.yearly(3000) })]);

    expect(couponRows(table)).toEqual([
      { description: 'table_order.cashback 100,00 €', amount_total: '-300.000,00 €' },
    ]);
  });

  it('shows the band amount for a coupon on a price component', () => {
    const table = orderTableFor([
      fx.compositeItem({
        components: [{ price: fx.energyPriceKwh, mapping: fx.yearly(1000), coupons: [fx.tieredCashbackCoupon] }],
        coupons: [],
      }),
    ]);

    expect(couponRows(table)).toEqual([{ description: 'table_order.cashback 50,00 €', amount_total: '-50.000,00 €' }]);
  });

  it('shows the band amount and its cashback for a coupon in the composite slot', () => {
    const table = orderTableFor([
      fx.compositeEnergyAndGrid(fx.yearly(3000), fx.yearly(3000), {
        couponMappings: [fx.couponMapping(6000)],
        quantity: 2,
      }),
    ]);

    /* 6,000 kWh/year → open last band → 150 €, × composite quantity 2 */
    expect(couponRows(table)).toEqual([{ description: 'table_order.cashback 150,00 €', amount_total: '-300,00 €' }]);
    expect(table.total_details.cashbacks.map(({ amount }: { amount: string }) => plain(amount))).toEqual(['300,00 €']);
  });

  it('shows no coupon row when the tiered coupon cannot apply', () => {
    const notMapped = orderTableFor([fx.compositeEnergyAndGrid(fx.yearly(3000), fx.yearly(3000))]);
    const wrongUnit = orderTableFor([fx.simpleItem({ price: fx.energyPriceCubicMeter, mapping: fx.yearly(3000) })]);

    expect(couponRows(notMapped)).toEqual([]);
    expect(notMapped.total_details.cashbacks).toEqual([]);
    expect(couponRows(wrongUnit)).toEqual([]);
  });
});
