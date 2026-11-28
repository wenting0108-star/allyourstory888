export type CurrencyCode = 'TWD' | 'USD' | 'JPY' | 'EUR' | 'HKD';

export type AssetCategory =
  | 'tw_stock'
  | 'us_stock'
  | 'etf'
  | 'crypto'
  | 'bond'
  | 'cash';

export interface Holding {
  id: string;
  name: string;
  symbol: string;
  category: AssetCategory;
  currency: CurrencyCode;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  note?: string;
  updatedAt: string;
}

export type FxRatesMap = Record<CurrencyCode, number>;

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
}

export interface CategoryMeta {
  id: AssetCategory;
  label: string;
  color: string;
  description: string;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'TWD', name: '新台幣', symbol: 'NT$', decimals: 0 },
  { code: 'USD', name: '美元', symbol: 'US$', decimals: 2 },
  { code: 'JPY', name: '日圓', symbol: '¥', decimals: 0 },
  { code: 'EUR', name: '歐元', symbol: '€', decimals: 2 },
  { code: 'HKD', name: '港幣', symbol: 'HK$', decimals: 2 },
];

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyMeta> = CURRENCIES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<CurrencyCode, CurrencyMeta>
);

// Exchange rates relative to 1 unit of currency in TWD
export const DEFAULT_FX_RATES: FxRatesMap = {
  TWD: 1,
  USD: 32.45,
  JPY: 0.214,
  EUR: 34.85,
  HKD: 4.17,
};

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'tw_stock',
    label: '台股個股',
    color: '#1D4ED8',
    description: '台灣上市櫃公司股票部位',
  },
  {
    id: 'etf',
    label: '指數 ETF',
    color: '#0284C7',
    description: '台灣或海外追蹤指數型基金',
  },
  {
    id: 'us_stock',
    label: '美股個股',
    color: '#4F46E5',
    description: '美國主要交易所個股部位',
  },
  {
    id: 'bond',
    label: '債券與基金',
    color: '#0D9488',
    description: '公債、公司債與共同基金',
  },
  {
    id: 'crypto',
    label: '加密貨幣',
    color: '#D97706',
    description: '數位資產與加密代幣',
  },
  {
    id: 'cash',
    label: '現金與定存',
    color: '#64748B',
    description: '活存、定存與交割款現金部位',
  },
];

export const CATEGORY_MAP: Record<AssetCategory, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AssetCategory, CategoryMeta>
);

// Refined, accessible fintech chart palette for individual holdings
export const HOLDING_CHART_PALETTE: string[] = [
  '#1D4ED8',
  '#0284C7',
  '#4F46E5',
  '#0D9488',
  '#D97706',
  '#2563EB',
  '#0891B2',
  '#6366F1',
  '#059669',
  '#64748B',
];

export const SAMPLE_HOLDINGS: Holding[] = [
  {
    id: 'sample-0050',
    name: '元大台灣50',
    symbol: '0050',
    category: 'etf',
    currency: 'TWD',
    quantity: 3000,
    avgCost: 158.5,
    currentPrice: 196.4,
    note: '核心長期定期定額部位',
    updatedAt: '2026-11-28T08:00:00.000Z',
  },
  {
    id: 'sample-2330',
    name: '台積電',
    symbol: '2330',
    category: 'tw_stock',
    currency: 'TWD',
    quantity: 500,
    avgCost: 820,
    currentPrice: 1065,
    note: '半導體龍頭核心持股',
    updatedAt: '2026-11-28T08:00:00.000Z',
  },
  {
    id: 'sample-voo',
    name: 'Vanguard S&P 500 ETF',
    symbol: 'VOO',
    category: 'etf',
    currency: 'USD',
    quantity: 32,
    avgCost: 468.2,
    currentPrice: 548.6,
    note: '美股大盤指數配置',
    updatedAt: '2026-11-28T08:00:00.000Z',
  },
  {
    id: 'sample-aapl',
    name: 'Apple Inc.',
    symbol: 'AAPL',
    category: 'us_stock',
    currency: 'USD',
    quantity: 45,
    avgCost: 192.4,
    currentPrice: 234.8,
    note: '科技權值個股',
    updatedAt: '2026-11-28T08:00:00.000Z',
  },
  {
    id: 'sample-tlt',
    name: 'iShares 20+ Year Treasury Bond',
    symbol: 'TLT',
    category: 'bond',
    currency: 'USD',
    quantity: 80,
    avgCost: 96.5,
    currentPrice: 91.2,
    note: '長天期美債防禦部位',
    updatedAt: '2026-11-28T08:00:00.000Z',
  },
  {
    id: 'sample-btc',
    name: 'Bitcoin',
    symbol: 'BTC',
    category: 'crypto',
    currency: 'USD',
    quantity: 0.08,
    avgCost: 68500,
    currentPrice: 92400,
    note: '衛星配置',
    updatedAt: '2026-11-28T08:00:00.000Z',
  },
  {
    id: 'sample-cash-twd',
    name: '新台幣高利活存與交割戶',
    symbol: 'TWD',
    category: 'cash',
    currency: 'TWD',
    quantity: 380000,
    avgCost: 1,
    currentPrice: 1,
    note: '緊急預備金與逢低加碼銀彈',
    updatedAt: '2026-11-28T08:00:00.000Z',
  },
];

export interface QuickAssetTemplate {
  label: string;
  name: string;
  symbol: string;
  category: AssetCategory;
  currency: CurrencyCode;
  quantity: string;
  avgCost: string;
  currentPrice: string;
}

export const QUICK_TEMPLATES: QuickAssetTemplate[] = [
  {
    label: '0050 元大台灣50',
    name: '元大台灣50',
    symbol: '0050',
    category: 'etf',
    currency: 'TWD',
    quantity: '1000',
    avgCost: '175',
    currentPrice: '196.4',
  },
  {
    label: 'VOO 美股大盤',
    name: 'Vanguard S&P 500 ETF',
    symbol: 'VOO',
    category: 'etf',
    currency: 'USD',
    quantity: '10',
    avgCost: '495',
    currentPrice: '548.6',
  },
  {
    label: 'NVDA 輝達',
    name: 'NVIDIA Corp.',
    symbol: 'NVDA',
    category: 'us_stock',
    currency: 'USD',
    quantity: '30',
    avgCost: '112',
    currentPrice: '142.5',
  },
  {
    label: '新台幣現金部位',
    name: '新台幣定存',
    symbol: 'TWD',
    category: 'cash',
    currency: 'TWD',
    quantity: '200000',
    avgCost: '1',
    currentPrice: '1',
  },
];
