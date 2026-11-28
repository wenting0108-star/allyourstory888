import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, RotateCcw } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import {
  AssetCategory,
  CATEGORIES,
  CATEGORY_MAP,
  CURRENCIES,
  CURRENCY_MAP,
  CurrencyCode,
  Holding,
  QUICK_TEMPLATES,
  QuickAssetTemplate,
} from '../types/portfolio';
import {
  convertCurrency,
  formatMoney,
  formatPercent,
  getFxMultiplier,
} from '../utils/portfolioMath';

interface AssetFormPageProps {
  initialHolding: Holding | null;
  onSuccess: () => void;
  onCancel: () => void;
}

interface FormErrors {
  name?: string;
  quantity?: string;
  avgCost?: string;
  currentPrice?: string;
}

export function AssetFormPage({
  initialHolding,
  onSuccess,
  onCancel,
}: AssetFormPageProps) {
  const { addHolding, updateHolding, baseCurrency, fxRates, summary, computedHoldings } =
    usePortfolio();

  const isEditMode = initialHolding !== null;

  const [category, setCategory] = useState<AssetCategory>(
    initialHolding?.category ?? 'etf'
  );
  const [name, setName] = useState(initialHolding?.name ?? '');
  const [symbol, setSymbol] = useState(initialHolding?.symbol ?? '');
  const [currency, setCurrency] = useState<CurrencyCode>(
    initialHolding?.currency ?? 'TWD'
  );
  const [quantity, setQuantity] = useState(
    initialHolding ? String(initialHolding.quantity) : ''
  );
  const [avgCost, setAvgCost] = useState(
    initialHolding ? String(initialHolding.avgCost) : ''
  );
  const [currentPrice, setCurrentPrice] = useState(
    initialHolding ? String(initialHolding.currentPrice) : ''
  );
  const [note, setNote] = useState(initialHolding?.note ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  const isCash = category === 'cash';

  const handleCategoryChange = (nextCategory: AssetCategory) => {
    setCategory(nextCategory);
    if (nextCategory === 'cash') {
      setAvgCost('1');
      setCurrentPrice('1');
      if (!symbol.trim()) {
        setSymbol(currency);
      }
    } else if (nextCategory === 'us_stock' && currency === 'TWD' && !isEditMode) {
      setCurrency('USD');
    } else if (nextCategory === 'tw_stock' && currency !== 'TWD' && !isEditMode) {
      setCurrency('TWD');
    }
    setErrors({});
  };

  const applyTemplate = (tpl: QuickAssetTemplate) => {
    setCategory(tpl.category);
    setName(tpl.name);
    setSymbol(tpl.symbol);
    setCurrency(tpl.currency);
    setQuantity(tpl.quantity);
    setAvgCost(tpl.avgCost);
    setCurrentPrice(tpl.currentPrice);
    setErrors({});
  };

  const preview = useMemo(() => {
    const qtyNum = Number(quantity);
    const costNum = isCash ? 1 : Number(avgCost);
    const priceNum = isCash ? 1 : Number(currentPrice);

    const validQty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0;
    const validCost = Number.isFinite(costNum) && costNum >= 0 ? costNum : 0;
    const validPrice = Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0;

    const nativeCost = validQty * validCost;
    const nativeValue = validQty * validPrice;
    const baseCost = convertCurrency(nativeCost, currency, baseCurrency, fxRates);
    const baseValue = convertCurrency(nativeValue, currency, baseCurrency, fxRates);
    const basePnL = baseValue - baseCost;
    const roiPercent = nativeCost > 0 ? ((nativeValue - nativeCost) / nativeCost) * 100 : 0;

    const existingBaseValue = isEditMode
      ? computedHoldings.find((h) => h.id === initialHolding.id)?.baseValue ?? 0
      : 0;
    const projectedTotal = Math.max(0, summary.totalBaseValue - existingBaseValue + baseValue);
    const projectedAllocation =
      projectedTotal > 0 ? (baseValue / projectedTotal) * 100 : 0;
    const fxRateToBase = getFxMultiplier(currency, baseCurrency, fxRates);

    return {
      nativeCost,
      nativeValue,
      baseCost,
      baseValue,
      basePnL,
      roiPercent,
      projectedTotal,
      projectedAllocation,
      fxRateToBase,
    };
  }, [
    quantity,
    avgCost,
    currentPrice,
    isCash,
    currency,
    baseCurrency,
    fxRates,
    isEditMode,
    initialHolding,
    computedHoldings,
    summary.totalBaseValue,
  ]);

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};
    if (!name.trim()) {
      nextErrors.name = '請輸入資產名稱（例如：元大台灣50、Apple Inc.）';
    }
    const qtyNum = Number(quantity);
    if (!quantity.trim() || !Number.isFinite(qtyNum) || qtyNum <= 0) {
      nextErrors.quantity = isCash
        ? '請輸入大於 0 的持有金額'
        : '請輸入大於 0 的持有數量';
    }
    if (!isCash) {
      const costNum = Number(avgCost);
      if (!avgCost.trim() || !Number.isFinite(costNum) || costNum < 0) {
        nextErrors.avgCost = '請輸入有效且不小於 0 的平均買入單價';
      }
      const priceNum = Number(currentPrice);
      if (!currentPrice.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
        nextErrors.currentPrice = '請輸入有效且不小於 0 的目前市場單價';
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload: Omit<Holding, 'id' | 'updatedAt'> = {
      name: name.trim(),
      symbol: symbol.trim().toUpperCase(),
      category,
      currency,
      quantity: Number(quantity),
      avgCost: isCash ? 1 : Number(avgCost),
      currentPrice: isCash ? 1 : Number(currentPrice),
      note: note.trim() || undefined,
    };

    if (isEditMode && initialHolding) {
      updateHolding(initialHolding.id, payload);
    } else {
      addHolding(payload);
    }
    onSuccess();
  };

  const isGain = preview.basePnL > 0.0001;
  const isLoss = preview.basePnL < -0.0001;
  const currencyMeta = CURRENCY_MAP[currency];

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isEditMode ? `編輯持倉：${initialHolding.name}` : '建立目前持有資產'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            輸入持有數量、買入成本與最新市價，系統會自動換算多幣別總值並更新總資產圓餅圖
          </p>
        </div>
      </div>

      {/* Quick Fill Presets (Create Mode Only) */}
      {!isEditMode && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">
            快速帶入範例：
          </span>
          {QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      )}

      {/* 2-Column Layout: Form (7 cols) + Real-time Preview (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
        >
          {/* Section 1: Asset Category */}
          <div className="p-6">
            <label className="block text-sm font-semibold text-slate-900">
              1. 選擇資產類別
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              用於圓餅圖分類統計與資產配置分析
            </p>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {CATEGORIES.map((cat) => {
                const selected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`px-3.5 py-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1D4ED8] bg-blue-50/60 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium">{cat.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Identification & Currency */}
          <div className="p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                2. 標的資訊與計價幣別
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-7">
                <label
                  htmlFor="asset-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  資產名稱 <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="asset-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder={isCash ? '例如：新台幣高利活存' : '例如：元大台灣50、台積電、Apple'}
                  className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                    errors.name
                      ? 'border-[#DC2626] focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#1D4ED8]'
                  }`}
                />
                {errors.name && (
                  <p className="mt-1.5 text-xs text-[#DC2626]">{errors.name}</p>
                )}
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="asset-symbol"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  代號（選填）
                </label>
                <input
                  id="asset-symbol"
                  type="text"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  placeholder={isCash ? '例如：TWD' : '例如：0050、AAPL、BTC'}
                  className="w-full px-3.5 py-2.5 text-sm font-mono uppercase bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 placeholder:normal-case focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                計價幣別
              </label>
              <div className="inline-flex flex-wrap items-center gap-1.5">
                {CURRENCIES.map((cur) => {
                  const active = currency === cur.code;
                  return (
                    <button
                      key={cur.code}
                      type="button"
                      onClick={() => setCurrency(cur.code)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-[#1D4ED8] bg-blue-50/70 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-mono font-semibold">{cur.code}</span>
                      <span className="ml-1.5 text-slate-500">{cur.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 3: Quantity, Average Cost & Current Price */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {isCash ? '3. 持有現金金額' : '3. 股數、買入成本與目前市價'}
              </h2>
              {!isCash && avgCost && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPrice(avgCost);
                    if (errors.currentPrice) {
                      setErrors((prev) => ({ ...prev, currentPrice: undefined }));
                    }
                  }}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  套用買入價為現價
                </button>
              )}
            </div>

            {isCash ? (
              <div>
                <label
                  htmlFor="cash-amount"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  持有金額（{currencyMeta.code} / {currencyMeta.symbol}）{' '}
                  <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="cash-amount"
                  type="number"
                  step="any"
                  min="0"
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    if (errors.quantity) {
                      setErrors((prev) => ({ ...prev, quantity: undefined }));
                    }
                  }}
                  placeholder="例如：250000"
                  className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                    errors.quantity
                      ? 'border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#1D4ED8]'
                  }`}
                />
                {errors.quantity && (
                  <p className="mt-1.5 text-xs text-[#DC2626]">{errors.quantity}</p>
                )}
                <p className="mt-1.5 text-xs text-slate-500">
                  現金與定存部位將直接以所填金額計入總資產，成本與現值同步計算。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="asset-quantity"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    持有數量（股／顆） <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="asset-quantity"
                    type="number"
                    step="any"
                    min="0"
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value);
                      if (errors.quantity) {
                        setErrors((prev) => ({ ...prev, quantity: undefined }));
                      }
                    }}
                    placeholder="例如：1000"
                    className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                      errors.quantity
                        ? 'border-[#DC2626]'
                        : 'border-slate-200 focus:border-[#1D4ED8]'
                    }`}
                  />
                  {errors.quantity && (
                    <p className="mt-1.5 text-xs text-[#DC2626]">{errors.quantity}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="asset-avg-cost"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    平均買入單價（{currency}） <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="asset-avg-cost"
                    type="number"
                    step="any"
                    min="0"
                    value={avgCost}
                    onChange={(e) => {
                      setAvgCost(e.target.value);
                      if (errors.avgCost) {
                        setErrors((prev) => ({ ...prev, avgCost: undefined }));
                      }
                    }}
                    placeholder="例如：158.5"
                    className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                      errors.avgCost
                        ? 'border-[#DC2626]'
                        : 'border-slate-200 focus:border-[#1D4ED8]'
                    }`}
                  />
                  {errors.avgCost && (
                    <p className="mt-1.5 text-xs text-[#DC2626]">{errors.avgCost}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="asset-current-price"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    目前市場單價（{currency}） <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="asset-current-price"
                    type="number"
                    step="any"
                    min="0"
                    value={currentPrice}
                    onChange={(e) => {
                      setCurrentPrice(e.target.value);
                      if (errors.currentPrice) {
                        setErrors((prev) => ({ ...prev, currentPrice: undefined }));
                      }
                    }}
                    placeholder="例如：196.4"
                    className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                      errors.currentPrice
                        ? 'border-[#DC2626]'
                        : 'border-slate-200 focus:border-[#1D4ED8]'
                    }`}
                  />
                  {errors.currentPrice && (
                    <p className="mt-1.5 text-xs text-[#DC2626]">{errors.currentPrice}</p>
                  )}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="asset-note"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                備註（選填）
              </label>
              <input
                id="asset-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如：複委託帳戶、長期領息部位"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          {/* Form Footer Actions */}
          <div className="px-6 py-4 bg-slate-50/70 rounded-b-xl flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              取消
            </button>

            <div className="flex items-center gap-2.5">
              {!isEditMode && (
                <button
                  type="button"
                  onClick={() => {
                    setName('');
                    setSymbol('');
                    setQuantity('');
                    setAvgCost(isCash ? '1' : '');
                    setCurrentPrice(isCash ? '1' : '');
                    setNote('');
                    setErrors({});
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>重設表單</span>
                </button>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isEditMode ? '儲存變更' : '加入持有資產'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Right Column: Live Valuation & Allocation Preview */}
        <aside
          aria-label="即時估值與佔比試算"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 lg:sticky lg:top-24"
        >
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">即時試算預覽</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 truncate">
              {name.trim() || '尚未命名資產'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {symbol.trim() ? `${symbol.trim().toUpperCase()} · ` : ''}
              {CATEGORY_MAP[category].label} · {currency} 計價
            </p>
          </div>

          <div className="p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-xs text-slate-500">
                換算總市值（{baseCurrency}）
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                {formatMoney(preview.baseValue, baseCurrency)}
              </span>
            </div>

            {currency !== baseCurrency && (
              <div className="flex items-baseline justify-between gap-4 text-xs">
                <span className="text-slate-500">原幣總市值（{currency}）</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {formatMoney(preview.nativeValue, currency)}
                </span>
              </div>
            )}

            <div className="flex items-baseline justify-between gap-4 text-xs">
              <span className="text-slate-500">換算投入成本（{baseCurrency}）</span>
              <span className="font-mono tabular-nums text-slate-700">
                {formatMoney(preview.baseCost, baseCurrency)}
              </span>
            </div>

            {currency !== baseCurrency && (
              <div className="flex items-baseline justify-between gap-4 text-xs">
                <span className="text-slate-500">套用參考匯率</span>
                <span className="font-mono tabular-nums text-slate-600">
                  1 {currency} = {preview.fxRateToBase.toFixed(4)} {baseCurrency}
                </span>
              </div>
            )}
          </div>

          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500">預估未實現損益</span>
              <div
                className={`flex items-center gap-1 text-sm font-semibold font-mono tabular-nums ${
                  isGain
                    ? 'text-[#16A34A]'
                    : isLoss
                      ? 'text-[#DC2626]'
                      : 'text-slate-700'
                }`}
              >
                {isGain && <ArrowUpRight className="w-4 h-4" aria-hidden="true" />}
                {isLoss && <ArrowDownRight className="w-4 h-4" aria-hidden="true" />}
                <span>{formatMoney(preview.basePnL, baseCurrency, { signed: true })}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500">預估報酬率</span>
              <span
                className={`text-sm font-semibold font-mono tabular-nums ${
                  isGain
                    ? 'text-[#16A34A]'
                    : isLoss
                      ? 'text-[#DC2626]'
                      : 'text-slate-700'
                }`}
              >
                {isGain ? '獲利 ' : isLoss ? '虧損 ' : ''}
                {formatPercent(preview.roiPercent, true)}
              </span>
            </div>
          </div>

          <div className="p-6">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-xs text-slate-500">
                {isEditMode ? '更新後佔總資產比例' : '加入後預計佔總資產比例'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                {formatPercent(preview.projectedAllocation)}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${Math.min(100, Math.max(preview.projectedAllocation, 0))}%`,
                  backgroundColor: CATEGORY_MAP[category].color,
                }}
              />
            </div>
            <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
              預估總資產淨值：{formatMoney(preview.projectedTotal, baseCurrency)}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
