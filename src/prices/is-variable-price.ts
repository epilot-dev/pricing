import type { CompositePrice, CompositePriceItem, Price, PriceItem } from '../shared/types';
import { MarkupPricingModel, PricingModel, TypeGetAg } from './constants';

const isTieredPrice = (price: Price): boolean => {
  return (
    price.pricing_model === PricingModel.tieredVolume ||
    price.pricing_model === PricingModel.tieredGraduated ||
    price.pricing_model === PricingModel.tieredFlatFee
  );
};

export const isVariablePrice = (price: Price | CompositePrice): boolean => {
  if (price.is_composite_price || Array.isArray(price.price_components)) return false;

  const p = price as Price;
  const { pricing_model, get_ag, variable_price } = p;

  if (isTieredPrice(p) || pricing_model === PricingModel.dynamicTariff) return true;

  if (pricing_model === PricingModel.externalGetAG) {
    return (
      get_ag?.type === TypeGetAg.workPrice ||
      (get_ag?.type === TypeGetAg.basePrice && get_ag?.markup_pricing_model === MarkupPricingModel.tieredFlatFee)
    );
  }

  // We treat undefined or null pricing_model as perUnit
  if (pricing_model === PricingModel.perUnit || !pricing_model) {
    return Boolean(variable_price);
  }

  return false;
};

export const isVariablePriceItem = (priceItem: PriceItem | CompositePriceItem): boolean => {
  if (!priceItem._price) return false;

  return isVariablePrice(priceItem._price);
};

/** A price, or a link to one that hasn't been loaded, as in a relation that isn't hydrated. */
export type PriceOrReference = Price | CompositePrice | { entity_id: string; _id?: undefined };

/** Whether the price is a variable price (`isVariablePrice`) with exactly this unit, e.g. `kWh`. */
export const isVariablePriceWithUnit = (price: Price | CompositePrice | undefined, unit: string | undefined): boolean =>
  Boolean(price && unit && isVariablePrice(price) && (price as Price).unit === unit);

const isReference = (price: PriceOrReference): price is { entity_id: string } =>
  'entity_id' in price && Boolean(price.entity_id) && !price._id;

/**
 * Whether at least one of the prices, e.g. a composite's components, is a variable price with this unit.
 *
 * A price with too little data to tell counts as one: a reference that isn't loaded, or a GetAG price
 * in the unit without `get_ag`, which the journey's compacted price snapshot drops. An empty list doesn't.
 */
export const hasVariablePriceWithUnit = (
  prices: Array<PriceOrReference | undefined>,
  unit: string | undefined,
): boolean =>
  Boolean(unit) &&
  prices.some((price) => {
    if (!price) return false;
    if (isReference(price)) return true;

    const { pricing_model, get_ag, unit: priceUnit } = price as Price;

    return (
      isVariablePriceWithUnit(price as Price | CompositePrice, unit) ||
      (pricing_model === PricingModel.externalGetAG && !get_ag && priceUnit === unit)
    );
  });
