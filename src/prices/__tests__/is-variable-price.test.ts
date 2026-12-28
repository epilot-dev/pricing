import type { CompositePrice, CompositePriceItem, Price, PriceItem } from '../../shared/types';
import {
  hasVariablePriceWithUnit,
  isVariablePrice,
  isVariablePriceItem,
  isVariablePriceWithUnit,
} from '../is-variable-price';

const makePrice = (overrides: Partial<Price> = {}): Price =>
  ({
    pricing_model: 'per_unit',
    ...overrides,
  }) as Price;

describe('isVariablePrice', () => {
  it('returns true for per_unit with variable_price true', () => {
    expect(isVariablePrice(makePrice({ pricing_model: 'per_unit', variable_price: true }))).toBe(true);
  });

  it('returns false for per_unit with variable_price false', () => {
    expect(isVariablePrice(makePrice({ pricing_model: 'per_unit', variable_price: false }))).toBe(false);
  });

  it('returns false for per_unit without variable_price', () => {
    expect(isVariablePrice(makePrice({ pricing_model: 'per_unit' }))).toBe(false);
  });

  it.each(['tiered_volume', 'tiered_graduated', 'tiered_flatfee'] as const)(
    'returns true for tiered model: %s',
    (pricing_model) => {
      expect(isVariablePrice(makePrice({ pricing_model }))).toBe(true);
    },
  );

  it('returns true for dynamic_tariff', () => {
    expect(isVariablePrice(makePrice({ pricing_model: 'dynamic_tariff' }))).toBe(true);
  });

  it('returns true for external_getag with work_price', () => {
    expect(isVariablePrice(makePrice({ pricing_model: 'external_getag', get_ag: { type: 'work_price' } }))).toBe(true);
  });

  it('returns true for external_getag with base_price and tiered_flatfee markup', () => {
    expect(
      isVariablePrice(
        makePrice({
          pricing_model: 'external_getag',
          get_ag: { type: 'base_price', markup_pricing_model: 'tiered_flatfee' },
        }),
      ),
    ).toBe(true);
  });

  it('returns false for external_getag with base_price and non-tiered markup', () => {
    expect(isVariablePrice(makePrice({ pricing_model: 'external_getag', get_ag: { type: 'base_price' } }))).toBe(false);
  });

  it('returns false for external_getag without get_ag', () => {
    expect(isVariablePrice(makePrice({ pricing_model: 'external_getag' }))).toBe(false);
  });

  it('returns true for undefined pricing_model with variable_price true', () => {
    expect(isVariablePrice({ variable_price: true } as Price)).toBe(true);
  });

  it('returns false for undefined pricing_model with variable_price false', () => {
    expect(isVariablePrice({ variable_price: false } as Price)).toBe(false);
  });

  it('returns true for null pricing_model with variable_price true', () => {
    expect(isVariablePrice({ pricing_model: null, variable_price: true } as unknown as Price)).toBe(true);
  });
  it('returns false for null pricing_model with variable_price false', () => {
    expect(isVariablePrice({ pricing_model: null, variable_price: false } as unknown as Price)).toBe(false);
  });

  it('returns false for CompositePrice with is_composite_price', () => {
    const composite = { is_composite_price: true, price_components: [] } as unknown as CompositePrice;

    expect(isVariablePrice(composite)).toBe(false);
  });

  it('returns false for CompositePrice with price_components array', () => {
    const composite = { price_components: [makePrice()] } as unknown as CompositePrice;

    expect(isVariablePrice(composite)).toBe(false);
  });
});

describe('isVariablePriceItem', () => {
  it('returns true when _price is variable', () => {
    const item = { _price: makePrice({ pricing_model: 'tiered_volume' }) } as PriceItem;

    expect(isVariablePriceItem(item)).toBe(true);
  });

  it('returns false when _price is not variable', () => {
    const item = { _price: makePrice({ pricing_model: 'per_unit', variable_price: false }) } as PriceItem;

    expect(isVariablePriceItem(item)).toBe(false);
  });

  it('returns false for CompositePriceItem', () => {
    const item = {
      is_composite_price: true,
      _price: { is_composite_price: true, price_components: [] },
    } as unknown as CompositePriceItem;

    expect(isVariablePriceItem(item)).toBe(false);
  });

  it('returns false when _price is missing', () => {
    const item = {} as PriceItem;

    expect(isVariablePriceItem(item)).toBe(false);
  });
});

describe('isVariablePriceWithUnit', () => {
  const variableKwh = makePrice({ variable_price: true, unit: 'kwh' });

  it.each([
    ['a variable price with the unit', variableKwh, 'kwh', true],
    ['another unit', variableKwh, 'm3', false],
    ['a price that is not variable', makePrice({ variable_price: false, unit: 'kwh' }), 'kwh', false],
    ['a composite price', { is_composite_price: true, unit: 'kwh' } as unknown as CompositePrice, 'kwh', false],
    ['GetAG without get_ag', makePrice({ pricing_model: 'external_getag', unit: 'kwh' }), 'kwh', false],
    ['no price', undefined, 'kwh', false],
    ['no unit on either side', makePrice({ variable_price: true }), undefined, false],
    ['an empty unit on both sides', makePrice({ variable_price: true, unit: '' as Price['unit'] }), '', false],
  ])('%s', (_, price, unit, expected) => {
    expect(isVariablePriceWithUnit(price, unit)).toBe(expected);
  });
});

describe('hasVariablePriceWithUnit', () => {
  const variableKwh = makePrice({ variable_price: true, unit: 'kwh' });
  const basePrice = makePrice({ variable_price: false });
  const reference = { entity_id: 'price#energy' };

  it.each([
    ['one of several fits', [undefined, basePrice, variableKwh], 'kwh', true],
    ['none fits', [basePrice, variableKwh], 'm3', false],
    ['an empty list', [], 'kwh', false],
    ['only missing prices', [undefined], 'kwh', false],
    ['a reference that is not loaded', [basePrice, reference], 'kwh', true],
    ['a loaded price that also has an entity_id', [{ ...basePrice, _id: 'price#base', ...reference }], 'kwh', false],
    ['GetAG in the unit without get_ag', [makePrice({ pricing_model: 'external_getag', unit: 'kwh' })], 'kwh', true],
    ['GetAG in another unit', [makePrice({ pricing_model: 'external_getag', unit: 'm3' })], 'kwh', false],
    ['no unit', [variableKwh, reference], undefined, false],
  ])('%s', (_, prices, unit, expected) => {
    expect(hasVariablePriceWithUnit(prices, unit)).toBe(expected);
  });
});
