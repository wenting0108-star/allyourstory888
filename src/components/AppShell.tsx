import React, { useState } from 'react';
import {
  ArrowLeft,
  List,
  Menu,
  PieChart as PieChartIcon,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { formatMoney } from '../utils/portfolioMath';

export type AppView = 'overview' | 'holdings' | 'create' | 'edit' | 'settings';

interface AppShellProps {
  currentView: AppView;
  editingAssetName?: string;
  onNavigate: (view: AppView) => void;
  children: React.ReactNode;
}

const VIEW_LABELS: Record<AppView, string> = {
  overview: '總資產總覽',
  holdings: '持有資產明細',
  create: '建立持有資產',
  edit: '編輯持有資產',
  settings: '匯率與資料設定',
};

export function AppShell({
  currentView,
  editingAssetName,
  onNavigate,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { summary, baseCurrency } = usePortfolio();

  const navItems: { id: 'overview' | 'holdings' | 'create' | 'settings'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: '總資產總覽', icon: PieChartIcon },
    { id: 'holdings', label: '持有資產明細', icon: List },
    { id: 'create', label: '建立持有資產', icon: Plus },
    { id: 'settings', label: '匯率與資料設定', icon: SlidersHorizontal },
  ];

  const handleSelectNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Sidebar (240px fixed rail) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleSelectNav('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-blue-700 transition-colors"
          >
            FolioView
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="主要導覽">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              currentView === item.id ||
              (item.id === 'create' && currentView === 'edit');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-6 py-5 border-t border-slate-200">
          <p className="text-xs text-slate-500">總資產估值（{baseCurrency}）</p>
          <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 truncate">
            {formatMoney(summary.totalBaseValue, baseCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.holdingCount} 項持倉 · 本機儲存
          </p>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-bold tracking-tight text-slate-900">
                FolioView
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="關閉選單"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  currentView === item.id ||
                  (item.id === 'create' && currentView === 'edit');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="px-5 py-4 border-t border-slate-200">
              <p className="text-xs text-slate-500">總資產估值（{baseCurrency}）</p>
              <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                {formatMoney(summary.totalBaseValue, baseCurrency)}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left + Single primary CTA on right */}
        <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="開啟導覽選單"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="頁面路徑" className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                投資組合
              </button>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {currentView === 'edit' && editingAssetName
                  ? `編輯：${editingAssetName}`
                  : VIEW_LABELS[currentView]}
              </span>
            </nav>
          </div>

          <div className="shrink-0">
            {currentView === 'create' || currentView === 'edit' ? (
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>返回總覽</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>新增持有資產</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
