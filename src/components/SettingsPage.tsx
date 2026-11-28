import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import {
  CURRENCIES,
  CurrencyCode,
  DEFAULT_FX_RATES,
  FxRatesMap,
  Holding,
} from '../types/portfolio';

export function SettingsPage() {
  const {
    holdings,
    baseCurrency,
    fxRates,
    updateFxRates,
    resetFxRates,
    loadSampleData,
    clearAllHoldings,
    importPortfolioData,
    showToast,
  } = usePortfolio();

  const [draftRates, setDraftRates] = useState<Record<CurrencyCode, string>>({
    TWD: '1',
    USD: String(fxRates.USD),
    JPY: String(fxRates.JPY),
    EUR: String(fxRates.EUR),
    HKD: String(fxRates.HKD),
  });
  const [rateError, setRateError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveRates = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed: FxRatesMap = { ...DEFAULT_FX_RATES };
    for (const cur of CURRENCIES) {
      if (cur.code === 'TWD') {
        parsed.TWD = 1;
        continue;
      }
      const val = Number(draftRates[cur.code]);
      if (!Number.isFinite(val) || val <= 0) {
        setRateError(`${cur.name}（${cur.code}）的匯率必須為大於 0 的有效數值`);
        return;
      }
      parsed[cur.code] = val;
    }
    setRateError(null);
    updateFxRates(parsed);
  };

  const handleResetDefaultRates = () => {
    resetFxRates();
    setDraftRates({
      TWD: '1',
      USD: String(DEFAULT_FX_RATES.USD),
      JPY: String(DEFAULT_FX_RATES.JPY),
      EUR: String(DEFAULT_FX_RATES.EUR),
      HKD: String(DEFAULT_FX_RATES.HKD),
    });
    setRateError(null);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      baseCurrency,
      fxRates,
      holdings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `folioview-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('已匯出 JSON 資產備份檔案', 'success');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const rawHoldings: unknown[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.holdings)
            ? parsed.holdings
            : [];

        const validHoldings: Holding[] = rawHoldings
          .filter(
            (item): item is Holding =>
              typeof item === 'object' &&
              item !== null &&
              typeof (item as Holding).name === 'string' &&
              typeof (item as Holding).quantity === 'number' &&
              typeof (item as Holding).currentPrice === 'number'
          )
          .map((item, idx) => ({
            id: item.id || `imported-${Date.now()}-${idx}`,
            name: item.name,
            symbol: typeof item.symbol === 'string' ? item.symbol : '',
            category: item.category || 'etf',
            currency: item.currency || 'TWD',
            quantity: Number(item.quantity),
            avgCost: Number.isFinite(Number(item.avgCost))
              ? Number(item.avgCost)
              : Number(item.currentPrice),
            currentPrice: Number(item.currentPrice),
            note: typeof item.note === 'string' ? item.note : undefined,
            updatedAt: item.updatedAt || new Date().toISOString(),
          }));

        if (validHoldings.length === 0) {
          showToast('匯入失敗：檔案中找不到有效的持倉資料', 'error');
          return;
        }

        importPortfolioData({
          holdings: validHoldings,
          fxRates: parsed?.fxRates,
          baseCurrency: parsed?.baseCurrency,
        });
      } catch {
        showToast('匯入失敗：JSON 檔案格式不正確', 'error');
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          匯率與資料設定
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          自訂各外幣對新台幣（TWD）的參考換算匯率，並管理瀏覽器本機儲存的投資組合備份
        </p>
      </div>

      {/* Multi-Currency FX Rates Section */}
      <form
        onSubmit={handleSaveRates}
        className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
      >
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              多幣別換算匯率表
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              以新台幣（TWD）為基準錨點，輸入 1 單位外幣折合多少 TWD，所有主幣別換算皆以此即時運算
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDefaultRates}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors self-start sm:self-auto whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>還原預設匯率</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {CURRENCIES.filter((cur) => cur.code !== 'TWD').map((cur) => (
            <div
              key={cur.code}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {cur.name}{' '}
                  <span className="font-mono text-slate-500">({cur.code})</span>
                </p>
                <p className="text-xs text-slate-500">
                  預設參考匯率：1 {cur.code} = {DEFAULT_FX_RATES[cur.code]} TWD
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                  1 {cur.code} =
                </span>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  value={draftRates[cur.code]}
                  onChange={(e) => {
                    setDraftRates((prev) => ({
                      ...prev,
                      [cur.code]: e.target.value,
                    }));
                    setRateError(null);
                  }}
                  aria-label={`${cur.name} 對新台幣匯率`}
                  className="w-32 px-3 py-2 text-right text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
                <span className="text-xs font-mono text-slate-600 w-9">TWD</span>
              </div>
            </div>
          ))}
        </div>

        {rateError && (
          <div className="px-6 py-3 bg-red-50 text-xs text-[#DC2626]">
            {rateError}
          </div>
        )}

        <div className="px-6 py-4 bg-slate-50/70 rounded-b-xl flex items-center justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>儲存匯率設定</span>
          </button>
        </div>
      </form>

      {/* Local Data Backup & Reset */}
      <section className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        <div className="px-6 py-5">
          <h2 className="text-base font-semibold text-slate-900">
            本機資料備份與管理
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            所有資產記錄僅保存於此瀏覽器的本機儲存空間（目前共 {holdings.length} 項持倉），您可隨時匯出備份或重設資料
          </p>
        </div>

        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900">匯出與匯入備份檔</p>
            <p className="mt-0.5 text-xs text-slate-500">
              將持倉明細與自訂匯率下載為 JSON 檔案，方便跨瀏覽器還原
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>匯出 JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>匯入 JSON</span>
            </button>
          </div>
        </div>

        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900">示範組合與清空資料</p>
            <p className="mt-0.5 text-xs text-slate-500">
              可重新載入示範投資組合，或清空全部持倉重新開始建立個人資產
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setConfirmClear(false);
                loadSampleData();
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              載入示範組合
            </button>

            {confirmClear ? (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearAllHoldings();
                    setConfirmClear(false);
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#DC2626] rounded-lg hover:bg-red-700 transition-colors cursor-pointer"
                >
                  確認清空全部
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#DC2626] bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>清空所有資產</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
