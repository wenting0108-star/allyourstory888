import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import {
  AssetCategory,
  CATEGORIES,
  CATEGORY_MAP,
  CURRENCIES,
} from '../types/portfolio';
import {
  ComputedHolding,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPrice,
} from '../utils/portfolioMath';

interface HoldingsPageProps {
  initialCategoryFilter?: AssetCategory | 'all';
  onCreateAsset: () => void;
  onEditAsset: (holding: ComputedHolding) => void;
}

type SortKey = 'value_desc' | 'pnl_desc' | 'roi_desc' | 'name_asc';

export function HoldingsPage({
  initialCategoryFilter = 'all',
  onCreateAsset,
  onEditAsset,
}: HoldingsPageProps) {
  const {
    computedHoldings,
    baseCurrency,
    setBaseCurrency,
    updateHoldingPrice,
    deleteHolding,
    loadSampleData,
  } = usePortfolio();

  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<AssetCategory | 'all'>(
    initialCategoryFilter
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('value_desc');

  // Inline quick price editing state
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState<string>('');

  // Inline delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCategoryFilter(initialCategoryFilter);
  }, [initialCategoryFilter]);

  const filteredHoldings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = computedHoldings.filter((item) => {
      const matchesCategory =
        selectedCategoryFilter === 'all' || item.category === selectedCategoryFilter;
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.symbol.toLowerCase().includes(query) ||
        CATEGORY_MAP[item.category].label.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });

    const sorted = [...list];
    if (sortBy === 'pnl_desc') {
      sorted.sort((a, b) => b.basePnL - a.basePnL);
    } else if (sortBy === 'roi_desc') {
      sorted.sort((a, b) => b.roiPercent - a.roiPercent);
    } else if (sortBy === 'name_asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
    } else {
      sorted.sort((a, b) => b.baseValue - a.baseValue);
    }
    return sorted;
  }, [computedHoldings, searchQuery, selectedCategoryFilter, sortBy]);

  const filteredTotals = useMemo(() => {
    const totalValue = filteredHoldings.reduce((sum, item) => sum + item.baseValue, 0);
    const totalCost = filteredHoldings.reduce((sum, item) => sum + item.baseCost, 0);
    const totalPnL = totalValue - totalCost;
    const totalRoi = totalCost > 0 ? (totalPnL / totalCost) * 100 : 0;
    return { totalValue, totalCost, totalPnL, totalRoi };
  }, [filteredHoldings]);

  const startPriceEdit = (item: ComputedHolding) => {
    setConfirmDeleteId(null);
    setEditingPriceId(item.id);
    setEditingPriceValue(String(item.currentPrice));
  };

  const commitPriceEdit = (id: string) => {
    const parsed = Number(editingPriceValue);
    if (Number.isFinite(parsed) && parsed >= 0) {
      updateHoldingPrice(id, parsed);
    }
    setEditingPriceId(null);
    setEditingPriceValue('');
  };

  if (computedHoldings.length === 0) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center max-w-2xl mx-auto mt-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          目前尚無任何持有資產
        </h1>
        <p className="mt-3 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          建立您的第一筆持倉記錄，即可在此頁面檢視完整的持有股數、買入成本、即時市價與未實現損益。
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onCreateAsset}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>建立第一筆持有資產</span>
          </button>
          <button
            type="button"
            onClick={loadSampleData}
            className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            載入示範投資組合
          </button>
        </div>
      </section>
    );
  }

  const isFilteredGain = filteredTotals.totalPnL > 0.0001;
  const isFilteredLoss = filteredTotals.totalPnL < -0.0001;

  return (
    <div className="space-y-6">
      {/* Page Header & Base Currency Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            持有資產明細
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            共顯示 {filteredHoldings.length} / {computedHoldings.length} 項持倉 · 點擊「目前單價」即可行內快速調價
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            計價主幣別
          </span>
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="主顯示幣別選擇"
          >
            {CURRENCIES.map((cur) => (
              <button
                key={cur.code}
                type="button"
                onClick={() => setBaseCurrency(cur.code)}
                className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  baseCurrency === cur.code
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cur.code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* High-Density Holdings Table */}
      <section
        aria-label="持有資產明細列表"
        className="bg-white border border-slate-200 rounded-xl"
      >
        <div className="px-6 py-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500">
              <span>
                篩選市值：
                <strong className="ml-1 font-mono tabular-nums text-slate-900 font-semibold">
                  {formatMoney(filteredTotals.totalValue, baseCurrency)}
                </strong>
              </span>
              <span>
                篩選損益：
                <strong
                  className={`ml-1 font-mono tabular-nums font-semibold ${
                    isFilteredGain
                      ? 'text-[#16A34A]'
                      : isFilteredLoss
                        ? 'text-[#DC2626]'
                        : 'text-slate-900'
                  }`}
                >
                  {formatMoney(filteredTotals.totalPnL, baseCurrency, { signed: true })}
                  {' '}({formatPercent(filteredTotals.totalRoi, true)})
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:flex-initial sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋標的名稱或代號"
                  aria-label="搜尋標的名稱或代號"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="排序方式"
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
              >
                <option value="value_desc">依市值由高至低</option>
                <option value="pnl_desc">依損益由高至低</option>
                <option value="roi_desc">依報酬率由高至低</option>
                <option value="name_asc">依名稱排序</option>
              </select>
            </div>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategoryFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
              }`}
            >
              全部 ({computedHoldings.length})
            </button>
            {CATEGORIES.map((cat) => {
              const count = computedHoldings.filter((h) => h.category === cat.id).length;
              if (count === 0) return null;
              const active = selectedCategoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Table Content */}
        {filteredHoldings.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600">找不到符合篩選條件的持有資產。</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategoryFilter('all');
              }}
              className="mt-3 text-sm font-medium text-blue-700 hover:underline cursor-pointer"
            >
              清除篩選條件
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3 whitespace-nowrap">資產標的</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">持有數量</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">平均成本</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">目前單價</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    市值 ({baseCurrency})
                  </th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">佔比</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    未實現損益 / 報酬率
                  </th>
                  <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredHoldings.map((item) => {
                  const cat = CATEGORY_MAP[item.category];
                  const isGain = item.basePnL > 0.0001;
                  const isLoss = item.basePnL < -0.0001;
                  const isEditingPrice = editingPriceId === item.id;
                  const isConfirmingDelete = confirmDeleteId === item.id;
                  const isCash = item.category === 'cash';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        <div className="font-medium text-slate-900">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
                          {item.symbol && (
                            <>
                              <span className="font-mono text-slate-700">
                                {item.symbol}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{cat.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{item.currency}</span>
                          {item.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-400 truncate max-w-[180px]">
                                {item.note}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {isCash
                          ? formatMoney(item.quantity, item.currency)
                          : formatNumber(item.quantity, 6)}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {isCash ? '—' : formatPrice(item.avgCost, item.currency)}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {isCash ? (
                          <span className="text-slate-400">—</span>
                        ) : isEditingPrice ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={editingPriceValue}
                              onChange={(e) => setEditingPriceValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitPriceEdit(item.id);
                                if (e.key === 'Escape') setEditingPriceId(null);
                              }}
                              autoFocus
                              aria-label={`更新 ${item.name} 目前單價`}
                              className="w-24 px-2 py-1 text-right text-xs font-mono border border-blue-500 rounded bg-white text-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitPriceEdit(item.id)}
                              className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                              aria-label="儲存單價"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPriceId(null)}
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                              aria-label="取消更新單價"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startPriceEdit(item)}
                            title="點擊快速更新目前單價"
                            className="inline-flex items-center gap-1.5 text-slate-900 hover:text-blue-700 transition-colors cursor-pointer group"
                          >
                            <span>{formatPrice(item.currentPrice, item.currency)}</span>
                            <Pencil className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {formatMoney(item.baseValue, baseCurrency)}
                        </div>
                        {item.currency !== baseCurrency && (
                          <div className="text-xs text-slate-400">
                            {formatMoney(item.nativeValue, item.currency)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap">
                        {formatPercent(item.allocationPercent)}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div
                          className={`font-medium ${
                            isGain
                              ? 'text-[#16A34A]'
                              : isLoss
                                ? 'text-[#DC2626]'
                                : 'text-slate-600'
                          }`}
                        >
                          {formatMoney(item.basePnL, baseCurrency, { signed: true })}
                        </div>
                        <div
                          className={`text-xs ${
                            isGain
                              ? 'text-[#16A34A]'
                              : isLoss
                                ? 'text-[#DC2626]'
                                : 'text-slate-500'
                          }`}
                        >
                          {isGain ? '獲利 ' : isLoss ? '虧損 ' : ''}
                          {formatPercent(item.roiPercent, true)}
                        </div>
                      </td>

                      <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                deleteHolding(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#DC2626] rounded hover:bg-red-700 transition-colors cursor-pointer"
                            >
                              確認刪除
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditAsset(item)}
                              className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              aria-label={`編輯 ${item.name}`}
                              title="編輯資產"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPriceId(null);
                                setConfirmDeleteId(item.id);
                              }}
                              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              aria-label={`刪除 ${item.name}`}
                              title="刪除資產"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
