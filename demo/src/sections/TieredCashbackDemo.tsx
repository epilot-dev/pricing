import { computeAggregatedAndPriceTotals, getAppliedCouponTier } from '@epilot/pricing';
import type { CouponInputMapping, CouponTier } from '@epilot/pricing';
import type {
  CompositePriceItem,
  CompositePriceItemDto,
  Coupon,
  Price,
  PriceItem,
  PriceItemDto,
} from '@epilot/pricing/shared/types';
import { useMemo, useState } from 'react';
import { CodeBlock } from '../components/CodeBlock';
import { ResultCard } from '../components/ResultCard';
import { fmtCents, makeTax } from '../helpers';

type Band = { upTo: number | null; amount: string };
type Placement = 'price' | 'composite' | 'component';
type CompositePreset = 'base-fee-energy' | 'energy-grid' | 'high-low';
type Frequency = 'yearly' | 'monthly' | 'weekly';

type TieredCouponOutput = Coupon & {
  tiers?: CouponTier[];
};

const COUPON_ID = 'tiered-cashback';

const defaultBands: Band[] = [
  { upTo: 2500, amount: '50' },
  { upTo: 5000, amount: '100' },
  { upTo: null, amount: '150' },
];

const presets: Record<CompositePreset, { label: string; description: string }> = {
  'base-fee-energy': {
    label: 'Base fee + energy price',
    description: 'The coupon is mapped to the consumption input of the kWh component.',
  },
  'energy-grid': {
    label: 'Energy + grid price, one input',
    description: 'Both kWh components and the coupon get the same input, so the coupon reads that one value.',
  },
  'high-low': {
    label: 'High/low tariff',
    description: 'Two kWh components fed by separate inputs. The coupon is mapped to a formula input HT + NT.',
  },
};

/* The library doesn't report why a tiered coupon didn't apply; these are the possible causes */
const notAppliedCauses = [
  'No variable price in kWh: a tiered cashback only applies where the customer enters a consumption in the coupon’s unit. A composite price needs at least one such component.',
  'In the composite price’s own slot without a coupon mapping: the journey must map a consumption input to the coupon; the components’ inputs are not used.',
  'The bands can’t be used: each "up to" must be higher than the one before, and only the last band is open-ended.',
];

const placementLabel: Record<Placement, string> = {
  price: 'On a variable kWh price',
  composite: 'In a composite price',
  component: 'On a composite component',
};

const presetComponents = (preset: CompositePreset): Price[] =>
  preset === 'base-fee-energy'
    ? [baseFeePrice, energyPrice]
    : preset === 'energy-grid'
      ? [energyPrice, gridPrice]
      : [highTariffPrice, lowTariffPrice];

const couponMappingsOf = (item: PriceItemDto | CompositePriceItemDto) =>
  (item as CompositePriceItemDto & { coupon_mappings?: CouponInputMapping[] }).coupon_mappings;

const frequencyLabel: Record<Frequency, string> = { yearly: 'per year', monthly: 'per month', weekly: 'per week' };

const fmtKwh = (value: number) => `${value.toLocaleString('en-US', { maximumFractionDigits: 2 })} kWh`;

const bandLabel = (bands: Band[], idx: number) => {
  const from = idx === 0 ? 0 : bands[idx - 1].upTo;
  const upTo = bands[idx].upTo;

  if (upTo === null) {
    return idx === 0 ? 'any consumption' : `above ${fmtKwh(from ?? 0)}`;
  }

  return `${(from ?? 0).toLocaleString('en-US')} – ${fmtKwh(upTo)}`;
};

const tax = makeTax(19);

const makePrice = (id: string, description: string, unitAmountDecimal: string, variable: boolean): Price => ({
  _id: id,
  _title: description,
  description,
  pricing_model: 'per_unit',
  unit_amount: Math.round(parseFloat(unitAmountDecimal) * 100),
  unit_amount_decimal: unitAmountDecimal,
  unit_amount_currency: 'EUR',
  is_tax_inclusive: true,
  type: 'recurring',
  billing_period: 'monthly',
  tax: [tax],
  ...(variable && { variable_price: true, unit: 'kwh' }),
});

const energyPrice = makePrice('energy-price', 'Energy price', '0.30', true);
const gridPrice = makePrice('grid-price', 'Grid price', '0.10', true);
const highTariffPrice = makePrice('high-tariff-price', 'Energy price HT', '0.32', true);
const lowTariffPrice = makePrice('low-tariff-price', 'Energy price NT', '0.24', true);
const baseFeePrice = makePrice('base-fee-price', 'Base fee', '9.90', false);

export function TieredCashbackDemo() {
  const [bands, setBands] = useState<Band[]>(defaultBands);
  const [cashbackPeriod, setCashbackPeriod] = useState<'0' | '12'>('0');
  const [placement, setPlacement] = useState<Placement>('price');
  const [preset, setPreset] = useState<CompositePreset>('base-fee-energy');
  const [consumptionEntered, setConsumptionEntered] = useState(true);
  const [couponMapped, setCouponMapped] = useState(true);
  const [couponComponentId, setCouponComponentId] = useState(energyPrice._id);
  const [consumption, setConsumption] = useState(3000);
  const [lowTariffConsumption, setLowTariffConsumption] = useState(1500);
  const [frequency, setFrequency] = useState<Frequency>('yearly');
  const [cartQuantity, setCartQuantity] = useState(1);

  const coupon = useMemo<Coupon>(
    () => ({
      _id: COUPON_ID,
      _schema: 'coupon',
      _org: 'demo',
      _tags: [],
      _created_at: '2026-12-01T00:00:00.000Z',
      _updated_at: '2026-12-01T00:00:00.000Z',
      _title: 'Tiered Cashback',
      name: 'Tiered Cashback',
      type: 'fixed',
      category: 'cashback',
      cashback_period: cashbackPeriod,
      fixed_value: 0,
      fixed_value_decimal: '0',
      fixed_value_currency: 'EUR',
      tier_model: 'tiered_flatfee',
      unit: 'kwh',
      tiers: bands.map((band) => ({
        up_to: band.upTo,
        fixed_value: Math.round(Number(band.amount) * 100),
        fixed_value_decimal: band.amount,
      })),
    }),
    [bands, cashbackPeriod],
  );

  const priceItem = useMemo<PriceItemDto | CompositePriceItemDto>(() => {
    const mapping = (value: number) => (consumptionEntered ? { value, frequency_unit: frequency } : undefined);

    if (placement === 'price') {
      const energyMapping = mapping(consumption);

      return {
        quantity: cartQuantity,
        price_id: energyPrice._id,
        product_id: 'electricity-product',
        taxes: [{ tax }],
        _price: energyPrice,
        _coupons: [coupon],
        ...(energyMapping && { price_mappings: [{ price_id: energyPrice._id, ...energyMapping }] }),
      };
    }

    const components = presetComponents(preset).map((price) => ({
      price,
      value: !price.variable_price ? undefined : price._id === lowTariffPrice._id ? lowTariffConsumption : consumption,
    }));
    const onComponent = placement === 'component';

    const priceMappings = components.flatMap(({ price, value }) => {
      const componentMapping = value === undefined ? undefined : mapping(value);
      return componentMapping ? [{ price_id: price._id, ...componentMapping }] : [];
    });

    return {
      quantity: cartQuantity,
      price_id: 'electricity-tariff',
      product_id: 'electricity-product',
      _coupons: onComponent ? [] : [coupon],
      _price: {
        _id: 'electricity-tariff',
        _title: 'Electricity tariff',
        description: 'Electricity tariff',
        is_composite_price: true,
        unit_amount_currency: 'EUR',
        price_components: components.map(({ price }) =>
          onComponent && price._id === couponComponentId ? { ...price, _coupons: [coupon] } : price,
        ),
      },
      ...(priceMappings.length > 0 && { price_mappings: priceMappings }),
      /* The coupon's own input: the shared consumption, or a formula input HT + NT */
      ...(!onComponent &&
        couponMapped && {
          coupon_mappings: [
            {
              coupon_id: COUPON_ID,
              ...mapping(preset === 'high-low' ? consumption + lowTariffConsumption : consumption),
            },
          ],
        }),
    } as CompositePriceItemDto;
  }, [
    placement,
    preset,
    consumption,
    lowTariffConsumption,
    consumptionEntered,
    couponMapped,
    couponComponentId,
    frequency,
    cartQuantity,
    coupon,
  ]);

  const result = useMemo(() => computeAggregatedAndPriceTotals([priceItem]), [priceItem]);

  const resultItem = result.items?.[0] as PriceItem | CompositePriceItem | undefined;
  /* On a component, the coupon output sits on that component's result, not on the composite */
  const item =
    placement === 'component'
      ? ((resultItem as CompositePriceItem | undefined)?.item_components?.find(
          ({ price_id }) => price_id === couponComponentId,
        ) as PriceItem | undefined)
      : resultItem;
  const appliedCoupon = (item?._coupons as TieredCouponOutput[] | undefined)?.find(({ _id }) => _id === COUPON_ID);
  const notApplied = !appliedCoupon;
  /* The amount is in the output's fixed_value; which band it is comes from the library's lookup on the input */
  const couponComponent = (priceItem._price?.price_components as Price[] | undefined)?.find(
    ({ _id }) => _id === couponComponentId,
  );
  const appliedTier = !appliedCoupon
    ? undefined
    : placement === 'component'
      ? getAppliedCouponTier(coupon, { price_id: couponComponentId, _price: couponComponent }, priceItem)
      : getAppliedCouponTier(coupon, priceItem);
  const appliedBand = appliedTier ? (coupon.tiers as CouponTier[]).indexOf(appliedTier) : undefined;
  const cashbackRow = result.total_details?.breakdown?.cashbacks?.find(
    ({ cashback_name }) => cashback_name === 'Tiered Cashback',
  );
  const monthly = result.total_details?.breakdown?.recurrences?.find(
    ({ billing_period }) => billing_period === 'monthly',
  );

  const isHighLow = placement !== 'price' && preset === 'high-low';

  const choosePreset = (key: CompositePreset) => {
    setPreset(key);
    /* keep the coupon on a kWh component when the preset changes */
    setCouponComponentId(presetComponents(key).find((price) => price.variable_price)?._id ?? energyPrice._id);
  };

  const updateBand = (idx: number, field: keyof Band, value: string) =>
    setBands((prev) =>
      prev.map((band, i) =>
        i !== idx
          ? band
          : field === 'upTo'
            ? { ...band, upTo: value === '' ? null : Number(value) }
            : { ...band, amount: value },
      ),
    );

  const addBand = () =>
    setBands((prev) => {
      const lastBounded = [...prev].reverse().find((band) => band.upTo !== null)?.upTo ?? 0;
      return [...prev.slice(0, -1), { upTo: lastBounded + 2500, amount: '0' }, prev[prev.length - 1]];
    });

  const removeBand = (idx: number) => setBands((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const sliderMax = frequency === 'yearly' ? 10000 : frequency === 'monthly' ? 1000 : 200;

  return (
    <div>
      <h1 className="section-title">Tiered Cashback</h1>
      <p className="section-desc">
        A cashback coupon with consumption bands (<code>tier_model: 'tiered_flatfee'</code>). The yearly consumption only
        picks one band; the band's amount is then applied like a fixed cashback. On a variable price or a component that
        means per kWh: multiplied by the consumption (in the price's billing period) and the cart quantity, a known
        limitation of fixed cashbacks on variable prices. In a composite price's own slot it is multiplied by the
        composite quantity only. Bands work like price tiers: each one runs up to and including its "up to", and the
        last is open-ended.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          {/* Bands */}
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-3">Cashback Bands</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 uppercase">
                  <th className="pb-2">Band</th>
                  <th className="pb-2">Up to (kWh/year)</th>
                  <th className="pb-2">Cashback (€)</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {bands.map((band, idx) => {
                  const isLast = idx === bands.length - 1;
                  return (
                    <tr key={idx} className={idx === appliedBand ? 'bg-green-50' : ''}>
                      <td className="py-2 font-medium text-gray-600">Band {idx + 1}</td>
                      <td className="py-2">
                        <input
                          type="number"
                          value={band.upTo ?? ''}
                          placeholder="∞"
                          disabled={isLast}
                          onChange={(e) => updateBand(idx, 'upTo', e.target.value)}
                          className="input-field w-28 disabled:bg-gray-50"
                        />
                      </td>
                      <td className="py-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={band.amount}
                          onChange={(e) => updateBand(idx, 'amount', e.target.value)}
                          className="input-field w-24"
                        />
                      </td>
                      <td className="py-2 text-right">
                        {!isLast && (
                          <button onClick={() => removeBand(idx)} className="text-xs text-gray-400 hover:text-red-500">
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="flex items-center justify-between mt-3">
              <button onClick={addBand} className="text-xs text-primary-600 font-medium">
                + Add band
              </button>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-gray-500">Paid</span>
                <select
                  value={cashbackPeriod}
                  onChange={(e) => setCashbackPeriod(e.target.value as '0' | '12')}
                  className="select-field w-44"
                >
                  <option value="0">immediately</option>
                  <option value="12">after 12 months</option>
                </select>
              </div>
            </div>
          </div>

          {/* Placement */}
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-3">Where the Coupon Sits</h3>
            <div className="flex gap-2 mb-3">
              {(['price', 'composite', 'component'] as const).map((value) => (
                <button
                  key={value}
                  onClick={() => setPlacement(value)}
                  className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
                    placement === value
                      ? 'bg-primary-100 text-primary-700'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {placementLabel[value]}
                </button>
              ))}
            </div>
            {placement !== 'price' && (
              <div className="space-y-2">
                {(Object.keys(presets) as CompositePreset[]).map((key) => (
                  <label
                    key={key}
                    className={`flex items-start gap-2 rounded-lg p-2 cursor-pointer ${preset === key ? 'bg-primary-50' : ''}`}
                  >
                    <input
                      type="radio"
                      name="composite-preset"
                      checked={preset === key}
                      onChange={() => choosePreset(key)}
                      className="mt-1 accent-primary-600"
                    />
                    <span>
                      <span className="text-sm font-medium text-gray-800">{presets[key].label}</span>
                      {placement === 'composite' && (
                        <span className="block text-xs text-gray-500">{presets[key].description}</span>
                      )}
                    </span>
                  </label>
                ))}
                {placement === 'component' ? (
                  <div className="pt-1 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      <span>Coupon on</span>
                      <select
                        value={couponComponentId}
                        onChange={(e) => setCouponComponentId(e.target.value)}
                        className="select-field w-48"
                      >
                        {presetComponents(preset).map((price) => (
                          <option key={price._id} value={price._id}>
                            {price.description}
                            {price.variable_price ? ' (kWh)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="text-xs text-gray-500">
                      A component coupon reads that component’s own consumption (<code>price_mappings</code>), like a
                      coupon on a simple price. No coupon mapping is needed. Only the first coupon on the component
                      applies.
                    </p>
                  </div>
                ) : (
                  <label className="flex items-center gap-2 pt-1 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={couponMapped}
                      onChange={(e) => setCouponMapped(e.target.checked)}
                      className="accent-primary-600"
                    />
                    Coupon mapped to a consumption input in the journey (<code>coupon_mappings</code>)
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Consumption */}
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Consumption</h3>
              <label className="flex items-center gap-2 text-xs text-gray-600">
                <input
                  type="checkbox"
                  checked={consumptionEntered}
                  onChange={(e) => setConsumptionEntered(e.target.checked)}
                  className="accent-primary-600"
                />
                Customer entered a consumption
              </label>
            </div>

            {consumptionEntered ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Entered</span>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as Frequency)}
                    className="select-field w-36"
                  >
                    <option value="yearly">per year</option>
                    <option value="monthly">per month</option>
                    <option value="weekly">per week</option>
                  </select>
                </div>
                {[
                  { label: isHighLow ? 'High tariff (HT)' : 'Consumption', value: consumption, set: setConsumption },
                  ...(isHighLow
                    ? [{ label: 'Low tariff (NT)', value: lowTariffConsumption, set: setLowTariffConsumption }]
                    : []),
                ].map(({ label, value, set }) => (
                  <div key={label}>
                    <label className="text-sm font-medium text-gray-700">
                      {label}:{' '}
                      <span className="text-primary-600 font-bold">
                        {fmtKwh(value)} {frequencyLabel[frequency]}
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max={sliderMax}
                      step={frequency === 'yearly' ? 100 : 1}
                      value={value}
                      onChange={(e) => set(Number(e.target.value))}
                      className="w-full mt-1 accent-primary-600"
                    />
                  </div>
                ))}
              </>
            ) : (
              <p className="text-xs text-gray-500">
                Nothing entered: counts as 1 kWh, like a price without a value, so normally the first band applies.
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <label className="text-sm font-medium text-gray-700">Cart quantity</label>
              <input
                type="number"
                min="1"
                value={cartQuantity}
                onChange={(e) => setCartQuantity(Math.max(1, Number(e.target.value)))}
                className="input-field w-20"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {/* Bands visual */}
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-3">Band Applied</h3>
            <div className="space-y-2">
              {bands.map((band, idx) => {
                const isActive = idx === appliedBand;
                return (
                  <div
                    key={idx}
                    className={`flex items-center rounded-lg p-3 transition-colors ${
                      isActive ? 'bg-green-50 border border-green-200' : 'bg-gray-50'
                    }`}
                  >
                    <span className="flex-1 text-sm font-medium text-gray-700">{bandLabel(bands, idx)}</span>
                    <span className={`text-lg font-bold ${isActive ? 'text-green-600' : 'text-gray-400'}`}>
                      €{band.amount || '0'}
                      {placement !== 'composite' && ' / kWh'}
                    </span>
                    {isActive && <span className="ml-2 text-xs text-green-600 font-medium">← applies</span>}
                  </div>
                );
              })}
            </div>

            {notApplied && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-700">Coupon not applied</p>
                <ul className="text-xs text-amber-700 mt-1 list-disc pl-4 space-y-1">
                  {notAppliedCauses.map((cause) => (
                    <li key={cause}>{cause}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Results */}
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-3">Computed Result</h3>
            <div className="grid grid-cols-2 gap-3">
              <ResultCard
                label="Cashback paid"
                value={fmtCents(cashbackRow?.amount_total ?? 0)}
                sublabel={cashbackPeriod === '0' ? 'paid immediately' : 'paid after 12 months'}
                highlight
                color="green"
              />
              <ResultCard
                label="Band amount (fixed_value)"
                value={appliedCoupon ? fmtCents(appliedCoupon.fixed_value ?? 0) : '-'}
                sublabel={consumptionEntered ? undefined : 'no consumption → 1 kWh'}
                color="blue"
              />
              <ResultCard
                label="Band"
                value={appliedBand !== undefined ? `Band ${appliedBand + 1}` : '-'}
                sublabel={appliedBand !== undefined ? bandLabel(bands, appliedBand) : undefined}
              />
              <ResultCard
                label="Monthly total"
                value={fmtCents(monthly?.amount_total)}
                sublabel={
                  typeof monthly?.after_cashback_amount_total === 'number'
                    ? `${fmtCents(monthly.after_cashback_amount_total)} after cashback (spread over 12 months)`
                    : undefined
                }
                color="amber"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Usage */}
      <div className="mt-6">
        <CodeBlock
          title="Usage"
          code={`import { computeAggregatedAndPriceTotals } from '@epilot/pricing';

const coupon = {
  type: 'fixed',
  category: 'cashback',
  cashback_period: '${cashbackPeriod}',
  fixed_value_currency: 'EUR',
  tier_model: 'tiered_flatfee',
  unit: 'kwh',
  tiers: [
${bands.map((band) => `    { up_to: ${band.upTo === null ? 'null' : band.upTo}, fixed_value: ${Math.round(Number(band.amount) * 100)}, fixed_value_decimal: '${band.amount}' },`).join('\n')}
  ],
};

${
  placement === 'price'
    ? `const priceItem = {
  quantity: ${cartQuantity},
  _price: { pricing_model: 'per_unit', variable_price: true, unit: 'kwh', unit_amount: ${energyPrice.unit_amount}, unit_amount_decimal: '${energyPrice.unit_amount_decimal}', type: 'recurring', billing_period: 'monthly' },
  _coupons: [coupon],
  price_mappings: [${consumptionEntered ? `{ price_id: '${energyPrice._id}', value: ${consumption}, frequency_unit: '${frequency}' }` : ''}],
};`
    : placement === 'component'
      ? `const priceItem = {
  quantity: ${cartQuantity},
  _price: {
    is_composite_price: true,
    price_components: [${(priceItem._price?.price_components as Array<Price & { _coupons?: Coupon[] }> | undefined)?.map((price) => `\n      { _id: '${price._id}', ${price.variable_price ? "variable_price: true, unit: 'kwh', " : ''}unit_amount: ${price.unit_amount}, unit_amount_decimal: '${price.unit_amount_decimal}'${price._coupons?.length ? ', _coupons: [coupon]' : ''} },`).join('') ?? ''}
    ],
  },
  _coupons: [], // nothing in the composite price's own slot
  price_mappings: [${((priceItem as CompositePriceItemDto).price_mappings ?? []).map((m) => `\n    { price_id: '${m.price_id}', value: ${m.value}, frequency_unit: '${m.frequency_unit}' },`).join('')}
  ],
};`
      : `const priceItem = {
  quantity: ${cartQuantity},
  _price: {
    is_composite_price: true,
    price_components: [${(priceItem._price?.price_components as Price[] | undefined)?.map((price) => `\n      { _id: '${price._id}', ${price.variable_price ? "variable_price: true, unit: 'kwh', " : ''}unit_amount: ${price.unit_amount}, unit_amount_decimal: '${price.unit_amount_decimal}' },`).join('') ?? ''}
    ],
  },
  _coupons: [coupon], // the composite price's own coupon slot
  price_mappings: [${((priceItem as CompositePriceItemDto).price_mappings ?? []).map((m) => `\n    { price_id: '${m.price_id}', value: ${m.value}, frequency_unit: '${m.frequency_unit}' },`).join('')}
  ],
  // the coupon's own consumption (explicit coupon mapping in the journey); no entry → not applied
  coupon_mappings: [${(couponMappingsOf(priceItem) ?? []).map((m) => `\n    { coupon_id: '${m.coupon_id}'${m.value !== undefined ? `, value: ${m.value}, frequency_unit: '${m.frequency_unit}'` : ''} },`).join('')}
  ],
};`
}

const result = computeAggregatedAndPriceTotals([priceItem]);
// result.total_details.breakdown.cashbacks = ${JSON.stringify(result.total_details?.breakdown?.cashbacks ?? [])}
// result.items[0]${placement === 'component' ? `.item_components[${(priceItem._price?.price_components as Price[] | undefined)?.findIndex(({ _id }) => _id === couponComponentId) ?? 0}]` : ''}._coupons[0] → ${
            appliedCoupon
              ? `fixed_value: ${appliedCoupon.fixed_value}, fixed_value_decimal: '${appliedCoupon.fixed_value_decimal}'`
              : 'not applied'
          }`}
        />
      </div>
    </div>
  );
}
