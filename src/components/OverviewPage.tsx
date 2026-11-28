import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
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
  PieSliceItem,
  buildCategorySlices,
  buildHoldingSlices,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPrice,
} from '../utils/portfolioMath';

interface OverviewPageProps {
  onCreateAsset: () => void;
  onEditAsset: (holding: ComputedHolding) => void;
}

type ChartDimension = 'category' | 'holding';
type SortKey = 'value_desc' | 'pnl_desc' | 'roi_desc' | 'name_asc';

export function OverviewPage({ onCreateAsset, onEditAsset }: OverviewPageProps) {
  const {
    computedHoldings,
    summary,
    baseCurrency,
    setBaseCurrency,
    updateHoldingPrice,
    deleteHolding,
    loadSampleData,
  } = usePortfolio();

  const [chartDimension, setChartDimension] = useState<ChartDimension>('category');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<AssetCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('value_desc');

  // Inline quick price editing state
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState<string>('');

  // Inline delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const slices = useMemo<PieSliceItem[]>(() => {
    return chartDimension === 'category'
      ? buildCategorySlices(computedHoldings, summary.totalBaseValue)
      : buildHoldingSlices(computedHoldings, summary.totalBaseValue);
  }, [chartDimension, computedHoldings, summary.totalBaseValue]);

  const activeSlice = useMemo(
    () => slices.find((s) => s.key === hoveredKey) ?? null,
    [slices, hoveredKey]
  );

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

  const handleSliceClick = (slice: PieSliceItem) => {
    if (chartDimension === 'category' && slice.category) {
      setSelectedCategoryFilter((prev) =>
        prev === slice.category ? 'all' : slice.category!
      );
    } else if (slice.holdingId) {
      const target = computedHoldings.find((h) => h.id === slice.holdingId);
      if (target) {
        onEditAsset(target);
      }
    }
  };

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

  const isTotalGain = summary.totalBasePnL > 0.0001;
  const isTotalLoss = summary.totalBasePnL < -0.0001;

  // Empty state when user has no holdings
  if (computedHoldings.length === 0) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center max-w-2xl mx-auto mt-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          尚未建立任何持有資產
        </h1>
        <p className="mt-3 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          新增您目前持有的台股、美股、ETF、債券、加密貨幣或現金部位，系統將即時以圓餅圖呈現資產配置比例並計算未實現損益。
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

  return (
    <div className="space-y-6">
      {/* Workspace Header & Base Currency Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            總資產總覽
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            以 {baseCurrency} 統一換算全部 {summary.holdingCount} 項持倉部位與未實現損益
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

      {/* 4-Column Flat KPI Strip (Single Container with Hairline Dividers) */}
      <section
        aria-label="投資組合核心指標"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">總資產淨值</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 tracking-tight">
            {formatMoney(summary.totalBaseValue, baseCurrency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            共 {summary.holdingCount} 項持倉 · {baseCurrency} 結算
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">總投入成本</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 tracking-tight">
            {formatMoney(summary.totalBaseCost, baseCurrency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            依平均買入單價換算
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">總未實現損益</p>
          <div
            className={`mt-2 flex items-center gap-1.5 text-2xl font-bold font-mono tabular-nums tracking-tight ${
              isTotalGain
                ? 'text-[#16A34A]'
                : isTotalLoss
                  ? 'text-[#DC2626]'
                  : 'text-slate-900'
            }`}
          >
            {isTotalGain && <ArrowUpRight className="w-5 h-5 shrink-0" aria-hidden="true" />}
            {isTotalLoss && <ArrowDownRight className="w-5 h-5 shrink-0" aria-hidden="true" />}
            <span>{formatMoney(summary.totalBasePnL, baseCurrency, { signed: true })}</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {isTotalGain ? '整體帳面獲利' : isTotalLoss ? '整體帳面虧損' : '損益兩平'}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">總報酬率</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight ${
              isTotalGain
                ? 'text-[#16A34A]'
                : isTotalLoss
                  ? 'text-[#DC2626]'
                  : 'text-slate-900'
            }`}
          >
            {formatPercent(summary.totalRoiPercent, true)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            未實現損益 ÷ 總投入成本
          </p>
        </div>
      </section>

      {/* Primary Visual Anchor: Interactive Asset Allocation Donut Chart + Ranked Legend */}
      <section
        aria-label="總資產配置比例圓餅圖"
        className="bg-white border border-slate-200 rounded-xl"
      >
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              資產配置比例分布
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {chartDimension === 'category'
                ? '滑鼠移至圓餅區塊或清單檢視詳情，點擊類別可快速篩選下方明細表'
                : '檢視每一項個別標的佔總資產的精確比重，點擊項目可直接編輯'}
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
            role="tablist"
            aria-label="圓餅圖檢視維度"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chartDimension === 'category'}
              onClick={() => {
                setChartDimension('category');
                setHoveredKey(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartDimension === 'category'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              依資產類別
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartDimension === 'holding'}
              onClick={() => {
                setChartDimension('holding');
                setHoveredKey(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartDimension === 'holding'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              依個別標的
            </button>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Donut Chart */}
          <div className="lg:col-span-5 relative h-[300px] sm:h-[320px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius="62%"
                  outerRadius="88%"
                  paddingAngle={slices.length > 1 ? 2 : 0}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  isAnimationActive={true}
                  animationDuration={350}
                  onMouseEnter={(_, index) => {
                    const target = slices[index];
                    if (target) setHoveredKey(target.key);
                  }}
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={(_, index) => {
                    const target = slices[index];
                    if (target) handleSliceClick(target);
                  }}
                >
                  {slices.map((slice) => {
                    const isDimmed = hoveredKey !== null && hoveredKey !== slice.key;
                    const isSelectedCategory =
                      chartDimension === 'category' &&
                      selectedCategoryFilter !== 'all' &&
                      slice.category === selectedCategoryFilter;
                    return (
                      <Cell
                        key={slice.key}
                        fill={slice.color}
                        fillOpacity={isDimmed ? 0.35 : 1}
                        stroke={isSelectedCategory ? '#0F172A' : '#FFFFFF'}
                        strokeWidth={isSelectedCategory ? 2.5 : 2}
                        style={{ cursor: 'pointer', transition: 'fill-opacity 150ms ease' }}
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const data = payload[0].payload as PieSliceItem;
                    return (
                      <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg text-xs shadow-lg pointer-events-none">
                        <p className="font-semibold">{data.label}</p>
                        <p className="mt-1 font-mono tabular-nums text-slate-200">
                          {formatMoney(data.value, baseCurrency)} ({formatPercent(data.percent)})
                        </p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Metric Display */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-12 text-center">
              <span className="text-xs font-medium text-slate-500 truncate max-w-[160px]">
                {activeSlice ? activeSlice.label : '總資產淨值'}
              </span>
              <span className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
                {activeSlice
                  ? formatPercent(activeSlice.percent)
                  : formatMoney(summary.totalBaseValue, baseCurrency, { compact: true })}
              </span>
              <span className="mt-0.5 text-xs font-mono tabular-nums text-slate-500 truncate max-w-[160px]">
                {activeSlice
                  ? formatMoney(activeSlice.value, baseCurrency)
                  : `${slices.length} 個項目`}
              </span>
            </div>
          </div>

          {/* Right: Synchronized Ranked Legend List */}
          <div className="lg:col-span-7">
            <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
              {slices.map((slice) => {
                const isHovered = hoveredKey === slice.key;
                const isSelectedCategory =
                  chartDimension === 'category' &&
                  selectedCategoryFilter !== 'all' &&
                  slice.category === selectedCategoryFilter;
                const isGain = slice.pnl > 0.0001;
                const isLoss = slice.pnl < -0.0001;

                return (
                  <button
                    key={slice.key}
                    type="button"
                    onMouseEnter={() => setHoveredKey(slice.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => handleSliceClick(slice)}
                    className={`w-full py-3 px-3 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                      isSelectedCategory
                        ? 'bg-blue-50/70'
                        : isHovered
                          ? 'bg-slate-50'
                          : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {slice.label}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {slice.sublabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 shrink-0">
                      <div className="text-right hidden sm:block">
                        <p className="text-sm font-mono tabular-nums font-medium text-slate-900">
                          {formatMoney(slice.value, baseCurrency)}
                        </p>
                        <p
                          className={`text-xs font-mono tabular-nums ${
                            isGain
                              ? 'text-[#16A34A]'
                              : isLoss
                                ? 'text-[#DC2626]'
                                : 'text-slate-500'
                          }`}
                        >
                          {formatPercent(slice.roiPercent, true)}
                        </p>
                      </div>

                      <div className="w-24 sm:w-28 text-right">
                        <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                          {formatPercent(slice.percent)}
                        </span>
                        <div className="mt-1 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(slice.percent, 1.5))}%`,
                              backgroundColor: slice.color,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* High-Density Holdings Table */}
      <section
        aria-label="持有資產明細列表"
        className="bg-white border border-slate-200 rounded-xl"
      >
        <div className="px-6 py-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                持有資產明細
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                點擊任一列的「目前單價」即可行內快速更新市價，即時重算損益與佔比
              </p>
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
