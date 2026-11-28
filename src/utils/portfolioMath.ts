import {
  AssetCategory,
  CATEGORY_MAP,
  CURRENCY_MAP,
  CurrencyCode,
  FxRatesMap,
  HOLDING_CHART_PALETTE,
  Holding,
} from '../types/portfolio';

export interface ComputedHolding extends Holding {
  nativeCost: number;
  nativeValue: number;
  nativePnL: number;
  baseCost: number;
  baseValue: number;
  basePnL: number;
  roiPercent: number;
  allocationPercent: number;
  fxMultiplierToBase: number;
}

export interface PortfolioSummary {
  totalBaseValue: number;
  totalBaseCost: number;
  totalBasePnL: number;
  totalRoiPercent: number;
  holdingCount: number;
}

export interface PieSliceItem {
  key: string;
  label: string;
  sublabel: string;
  value: number;
  percent: number;
  color: string;
  pnl: number;
  roiPercent: number;
  category?: AssetCategory;
  holdingId?: string;
}

export function getFxMultiplier(
  from: CurrencyCode,
  to: CurrencyCode,
  fxRates: FxRatesMap
): number {
  if (from === to) return 1;
  const fromInTwd = fxRates[from] || 1;
  const toInTwd = fxRates[to] || 1;
  return fromInTwd / toInTwd;
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  fxRates: FxRatesMap
): number {
  return amount * getFxMultiplier(from, to, fxRates);
}

export function computePortfolio(
  holdings: Holding[],
  baseCurrency: CurrencyCode,
  fxRates: FxRatesMap
): { items: ComputedHolding[]; summary: PortfolioSummary } {
  const preliminary = holdings.map((holding) => {
    const nativeCost = holding.quantity * holding.avgCost;
    const nativeValue = holding.quantity * holding.currentPrice;
    const nativePnL = nativeValue - nativeCost;
    const fxMultiplierToBase = getFxMultiplier(
      holding.currency,
      baseCurrency,
      fxRates
    );
    const baseCost = nativeCost * fxMultiplierToBase;
    const baseValue = nativeValue * fxMultiplierToBase;
    const basePnL = baseValue - baseCost;
    const roiPercent =
      nativeCost > 0 ? ((nativeValue - nativeCost) / nativeCost) * 100 : 0;

    return {
      ...holding,
      nativeCost,
      nativeValue,
      nativePnL,
      baseCost,
      baseValue,
      basePnL,
      roiPercent,
      allocationPercent: 0,
      fxMultiplierToBase,
    };
  });

  const totalBaseValue = preliminary.reduce((sum, h) => sum + h.baseValue, 0);
  const totalBaseCost = preliminary.reduce((sum, h) => sum + h.baseCost, 0);
  const totalBasePnL = totalBaseValue - totalBaseCost;
  const totalRoiPercent =
    totalBaseCost > 0 ? (totalBasePnL / totalBaseCost) * 100 : 0;

  const items: ComputedHolding[] = preliminary
    .map((h) => ({
      ...h,
      allocationPercent:
        totalBaseValue > 0 ? (h.baseValue / totalBaseValue) * 100 : 0,
    }))
    .sort((a, b) => b.baseValue - a.baseValue);

  return {
    items,
    summary: {
      totalBaseValue,
      totalBaseCost,
      totalBasePnL,
      totalRoiPercent,
      holdingCount: items.length,
    },
  };
}

export function buildCategorySlices(
  items: ComputedHolding[],
  totalBaseValue: number
): PieSliceItem[] {
  const grouped = new Map<
    AssetCategory,
    { value: number; cost: number; count: number }
  >();

  for (const item of items) {
    const current = grouped.get(item.category) ?? { value: 0, cost: 0, count: 0 };
    current.value += item.baseValue;
    current.cost += item.baseCost;
    current.count += 1;
    grouped.set(item.category, current);
  }

  return Array.from(grouped.entries())
    .map(([category, stats]) => {
      const meta = CATEGORY_MAP[category];
      const pnl = stats.value - stats.cost;
      const roiPercent = stats.cost > 0 ? (pnl / stats.cost) * 100 : 0;
      return {
        key: category,
        label: meta.label,
        sublabel: `${stats.count} 項持倉`,
        value: stats.value,
        percent: totalBaseValue > 0 ? (stats.value / totalBaseValue) * 100 : 0,
        color: meta.color,
        pnl,
        roiPercent,
        category,
      };
    })
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function buildHoldingSlices(
  items: ComputedHolding[],
  totalBaseValue: number
): PieSliceItem[] {
  return items
    .filter((item) => item.baseValue > 0)
    .map((item, idx) => ({
      key: item.id,
      label: item.name,
      sublabel: item.symbol
        ? `${item.symbol} · ${CATEGORY_MAP[item.category].label}`
        : CATEGORY_MAP[item.category].label,
      value: item.baseValue,
      percent: totalBaseValue > 0 ? (item.baseValue / totalBaseValue) * 100 : 0,
      color: HOLDING_CHART_PALETTE[idx % HOLDING_CHART_PALETTE.length],
      pnl: item.basePnL,
      roiPercent: item.roiPercent,
      category: item.category,
      holdingId: item.id,
    }));
}

export function formatMoney(
  value: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; compact?: boolean; decimals?: number }
): string {
  const meta = CURRENCY_MAP[currency];
  const decimals = options?.decimals ?? meta.decimals;
  const abs = Math.abs(value);

  const formattedNum = new Intl.NumberFormat('zh-TW', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    notation: options?.compact && abs >= 1000000 ? 'compact' : 'standard',
  }).format(abs);

  const sign =
    value < -0.0001
      ? '-'
      : options?.signed && value > 0.0001
        ? '+'
        : '';

  return `${sign}${meta.symbol} ${formattedNum}`;
}

export function formatNumber(value: number, maxDecimals = 4): string {
  return new Intl.NumberFormat('zh-TW', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatPercent(value: number, signed = false): string {
  const abs = Math.abs(value);
  const formatted = abs.toFixed(2);
  if (!signed) return `${formatted}%`;
  if (value > 0.0001) return `+${formatted}%`;
  if (value < -0.0001) return `-${formatted}%`;
  return `0.00%`;
}

export function formatPrice(value: number, currency: CurrencyCode): string {
  const meta = CURRENCY_MAP[currency];
  const maxDecimals = currency === 'TWD' || currency === 'JPY' ? 2 : 4;
  const minDecimals = meta.decimals;
  return `${meta.symbol} ${new Intl.NumberFormat('zh-TW', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(value)}`;
}
