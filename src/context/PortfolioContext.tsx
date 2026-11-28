import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CurrencyCode,
  DEFAULT_FX_RATES,
  FxRatesMap,
  Holding,
  SAMPLE_HOLDINGS,
} from '../types/portfolio';
import {
  ComputedHolding,
  PortfolioSummary,
  computePortfolio,
} from '../utils/portfolioMath';

const STORAGE_KEYS = {
  holdings: 'folioview_holdings_v1',
  baseCurrency: 'folioview_base_currency_v1',
  fxRates: 'folioview_fx_rates_v1',
};

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

interface PortfolioContextValue {
  holdings: Holding[];
  computedHoldings: ComputedHolding[];
  summary: PortfolioSummary;
  baseCurrency: CurrencyCode;
  fxRates: FxRatesMap;
  toast: ToastMessage | null;
  setBaseCurrency: (currency: CurrencyCode) => void;
  addHolding: (data: Omit<Holding, 'id' | 'updatedAt'>) => void;
  updateHolding: (id: string, data: Omit<Holding, 'id' | 'updatedAt'>) => void;
  updateHoldingPrice: (id: string, newPrice: number) => void;
  deleteHolding: (id: string) => void;
  updateFxRates: (rates: FxRatesMap) => void;
  resetFxRates: () => void;
  loadSampleData: () => void;
  clearAllHoldings: () => void;
  importPortfolioData: (payload: { holdings: Holding[]; fxRates?: FxRatesMap; baseCurrency?: CurrencyCode }) => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null);

function loadInitialHoldings(): Holding[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.holdings);
    if (raw === null) {
      return SAMPLE_HOLDINGS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return SAMPLE_HOLDINGS;
  } catch {
    return SAMPLE_HOLDINGS;
  }
}

function loadInitialBaseCurrency(): CurrencyCode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.baseCurrency);
    if (raw === 'TWD' || raw === 'USD' || raw === 'JPY' || raw === 'EUR' || raw === 'HKD') {
      return raw;
    }
    return 'TWD';
  } catch {
    return 'TWD';
  }
}

function loadInitialFxRates(): FxRatesMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.fxRates);
    if (!raw) return DEFAULT_FX_RATES;
    const parsed = JSON.parse(raw);
    return {
      TWD: 1,
      USD: Number(parsed.USD) > 0 ? Number(parsed.USD) : DEFAULT_FX_RATES.USD,
      JPY: Number(parsed.JPY) > 0 ? Number(parsed.JPY) : DEFAULT_FX_RATES.JPY,
      EUR: Number(parsed.EUR) > 0 ? Number(parsed.EUR) : DEFAULT_FX_RATES.EUR,
      HKD: Number(parsed.HKD) > 0 ? Number(parsed.HKD) : DEFAULT_FX_RATES.HKD,
    };
  } catch {
    return DEFAULT_FX_RATES;
  }
}

export function PortfolioProvider({ children }: { children: React.ReactNode }) {
  const [holdings, setHoldings] = useState<Holding[]>(loadInitialHoldings);
  const [baseCurrency, setBaseCurrencyState] = useState<CurrencyCode>(loadInitialBaseCurrency);
  const [fxRates, setFxRates] = useState<FxRatesMap>(loadInitialFxRates);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.holdings, JSON.stringify(holdings));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [holdings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.baseCurrency, baseCurrency);
    } catch {
      // Ignore storage errors
    }
  }, [baseCurrency]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.fxRates, JSON.stringify(fxRates));
    } catch {
      // Ignore storage errors
    }
  }, [fxRates]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: `${Date.now()}-${Math.random()}`, text, tone });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const setBaseCurrency = useCallback(
    (currency: CurrencyCode) => {
      setBaseCurrencyState(currency);
      showToast(`主顯示幣別已切換為 ${currency}`, 'neutral');
    },
    [showToast]
  );

  const addHolding = useCallback(
    (data: Omit<Holding, 'id' | 'updatedAt'>) => {
      const next: Holding = {
        ...data,
        id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        updatedAt: new Date().toISOString(),
      };
      setHoldings((prev) => [next, ...prev]);
      showToast(`已新增持倉「${data.name}」`, 'success');
    },
    [showToast]
  );

  const updateHolding = useCallback(
    (id: string, data: Omit<Holding, 'id' | 'updatedAt'>) => {
      setHoldings((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, ...data, updatedAt: new Date().toISOString() }
            : item
        )
      );
      showToast(`已更新「${data.name}」的持倉資料`, 'success');
    },
    [showToast]
  );

  const updateHoldingPrice = useCallback(
    (id: string, newPrice: number) => {
      if (!Number.isFinite(newPrice) || newPrice < 0) return;
      let targetName = '';
      setHoldings((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            targetName = item.name;
            return {
              ...item,
              currentPrice: newPrice,
              updatedAt: new Date().toISOString(),
            };
          }
          return item;
        })
      );
      if (targetName) {
        showToast(`已更新「${targetName}」最新單價`, 'success');
      }
    },
    [showToast]
  );

  const deleteHolding = useCallback(
    (id: string) => {
      setHoldings((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) {
          showToast(`已移除持倉「${target.name}」`, 'neutral');
        }
        return prev.filter((item) => item.id !== id);
      });
    },
    [showToast]
  );

  const updateFxRates = useCallback(
    (rates: FxRatesMap) => {
      setFxRates({ ...rates, TWD: 1 });
      showToast('已更新多幣別換算匯率', 'success');
    },
    [showToast]
  );

  const resetFxRates = useCallback(() => {
    setFxRates(DEFAULT_FX_RATES);
    showToast('已還原預設參考匯率', 'neutral');
  }, [showToast]);

  const loadSampleData = useCallback(() => {
    setHoldings(SAMPLE_HOLDINGS);
    showToast('已載入示範投資組合', 'success');
  }, [showToast]);

  const clearAllHoldings = useCallback(() => {
    setHoldings([]);
    showToast('已清空所有持倉資料', 'neutral');
  }, [showToast]);

  const importPortfolioData = useCallback(
    (payload: { holdings: Holding[]; fxRates?: FxRatesMap; baseCurrency?: CurrencyCode }) => {
      setHoldings(payload.holdings);
      if (payload.fxRates) {
        setFxRates({ ...DEFAULT_FX_RATES, ...payload.fxRates, TWD: 1 });
      }
      if (payload.baseCurrency) {
        setBaseCurrencyState(payload.baseCurrency);
      }
      showToast(`已成功匯入 ${payload.holdings.length} 筆投資資產`, 'success');
    },
    [showToast]
  );

  const { items: computedHoldings, summary } = useMemo(
    () => computePortfolio(holdings, baseCurrency, fxRates),
    [holdings, baseCurrency, fxRates]
  );

  const value = useMemo<PortfolioContextValue>(
    () => ({
      holdings,
      computedHoldings,
      summary,
      baseCurrency,
      fxRates,
      toast,
      setBaseCurrency,
      addHolding,
      updateHolding,
      updateHoldingPrice,
      deleteHolding,
      updateFxRates,
      resetFxRates,
      loadSampleData,
      clearAllHoldings,
      importPortfolioData,
      showToast,
      dismissToast,
    }),
    [
      holdings,
      computedHoldings,
      summary,
      baseCurrency,
      fxRates,
      toast,
      setBaseCurrency,
      addHolding,
      updateHolding,
      updateHoldingPrice,
      deleteHolding,
      updateFxRates,
      resetFxRates,
      loadSampleData,
      clearAllHoldings,
      importPortfolioData,
      showToast,
      dismissToast,
    ]
  );

  return (
    <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>
  );
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext);
  if (!ctx) {
    throw new Error('usePortfolio must be used inside PortfolioProvider');
  }
  return ctx;
}
