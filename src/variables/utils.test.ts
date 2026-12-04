import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fixedDiscountCoupon } from '../coupons/__tests__/coupon.fixtures';
import type { I18n } from '../shared/types';
import type { PriceItemWithParent } from './types';
import { fillPostSpaces, getDecimalPrecision, getUnitAmount } from './utils';

const mockI18n = {
  t: (key: string, fallback: string) => key || fallback,
  language: 'de',
} as I18n;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getUnitAmount', () => {
  it('should return different net and gross amounts for items with discount coupons', () => {
    const itemWithDiscount = {
      currency: 'EUR',
      _price: {
        pricing_model: 'per_unit',
      },
      _coupons: [fixedDiscountCoupon],
      before_discount_unit_amount: 78946,
      before_discount_unit_amount_net: 66341,
      before_discount_unit_amount_gross: 78946,
    } as PriceItemWithParent;

    const netAmount = getUnitAmount(itemWithDiscount, mockI18n, {
      isUnitAmountApproved: true,
      useUnitAmountNet: true,
      isDiscountCoupon: false,
      isCashbackCoupon: false,
      isItemContainingDiscountCoupon: true,
    });

    const grossAmount = getUnitAmount(itemWithDiscount, mockI18n, {
      isUnitAmountApproved: true,
      useUnitAmountNet: false,
      isDiscountCoupon: false,
      isCashbackCoupon: false,
      isItemContainingDiscountCoupon: true,
    });

    // Net and gross amounts should be different
    expect(netAmount).not.toBe(grossAmount);
    expect(netAmount).toBe('663,41\xa0€');
    expect(grossAmount).toBe('789,46\xa0€');
  });
});

describe('getUnitAmount net work price precision', () => {
  const baseOptions = {
    isUnitAmountApproved: true,
    isDiscountCoupon: false,
    isCashbackCoupon: false,
    isItemContainingDiscountCoupon: false,
  };

  it('keeps the full precision of the net unit amount (same as gross) for per_unit prices', () => {
    const item = {
      currency: 'EUR',
      _price: { pricing_model: 'per_unit' },
      unit_amount_net: 10, // integer cents, rounded
      unit_amount_net_decimal: '0.0969',
      unit_amount_gross: 10,
      unit_amount_decimal: '0.0969',
    } as unknown as PriceItemWithParent;

    const net = getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: true });
    const gross = getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: false });

    expect(net).toBe(gross);
    expect(net).toContain('9,69');
  });

  it('rounds a computed net work price to 2 cent decimals (STABLE360-13876)', () => {
    const item = {
      currency: 'EUR',
      is_tax_inclusive: true,
      _price: { pricing_model: 'per_unit' },
      unit_amount_net: 28, // integer cents, rounded
      unit_amount_net_decimal: '0.284873949580', // 0.339 / 1.19
      unit_amount_decimal: '0.339',
    } as unknown as PriceItemWithParent;

    const net = getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: true });
    const gross = getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: false });

    expect(net).toMatch(/^28,49\sCent$/);
    expect(gross).toMatch(/^33,90\sCent$/);
  });

  it('rounds a computed net base price to 2 euro decimals (STABLE360-13876)', () => {
    const item = {
      currency: 'EUR',
      is_tax_inclusive: true,
      _price: { pricing_model: 'per_unit' },
      unit_amount_net: 1672,
      unit_amount_net_decimal: '16.722689075630', // 19.90 / 1.19
      unit_amount_decimal: '19.90',
    } as unknown as PriceItemWithParent;

    expect(getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: true })).toBe('16,72\xa0€');
    expect(getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: false })).toBe('19,90\xa0€');
  });

  it('keeps more net decimals when the gross price itself has them', () => {
    const item = {
      currency: 'EUR',
      _price: { pricing_model: 'per_unit' },
      unit_amount_net: 10,
      unit_amount_net_decimal: '0.096875000000',
      unit_amount_decimal: '0.096875',
    } as unknown as PriceItemWithParent;

    expect(getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: true })).toBe(
      getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: false }),
    );
  });

  it('falls back to the integer net amount when no decimal net amount is available', () => {
    const item = {
      currency: 'EUR',
      _price: { pricing_model: 'per_unit' },
      unit_amount_net: 65000,
    } as unknown as PriceItemWithParent;

    expect(getUnitAmount(item, mockI18n, { ...baseOptions, useUnitAmountNet: true })).toBe('650,00\xa0€');
  });
});

describe('getDecimalPrecision', () => {
  it('returns 2 when input is undefined', () => {
    expect(getDecimalPrecision(undefined)).toBe(2);
  });

  it('returns 2 when input has no decimal point', () => {
    expect(getDecimalPrecision('12')).toBe(2);
  });

  it('returns 2 for a two-decimal string', () => {
    expect(getDecimalPrecision('12.00')).toBe(2);
  });

  it('returns 1 for a one-decimal string', () => {
    expect(getDecimalPrecision('12.5')).toBe(1);
  });

  it('returns the full precision for a high-precision string', () => {
    expect(getDecimalPrecision('0.12345')).toBe(5);
  });

  it('returns the full precision for a high-precision string', () => {
    expect(getDecimalPrecision('10.12345')).toBe(5);
  });
});

describe('fillPostSpaces', () => {
  it.each([
    ['1.', 4, '1.&nbsp;&nbsp;'],
    ['1.2.', 6, '1.2.&nbsp;&nbsp;'],
    ['10.', 4, '10.&nbsp;'],
    ['1.2.3.', 4, '1.2.3.'],
    ['1234', 4, '1234'],
    ['', 4, ''],
  ])('fills %j up to %d characters', (value, fillLength, expected) => {
    expect(fillPostSpaces(value, fillLength)).toBe(expected);
  });
});
