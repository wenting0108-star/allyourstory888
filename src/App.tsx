import { useState } from 'react';
import { X } from 'lucide-react';
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext';
import { AppShell, AppView } from './components/AppShell';
import { OverviewPage } from './components/OverviewPage';
import { HoldingsPage } from './components/HoldingsPage';
import { AssetFormPage } from './components/AssetFormPage';
import { SettingsPage } from './components/SettingsPage';
import { AssetCategory, Holding } from './types/portfolio';

function PortfolioWorkspace() {
  const [currentView, setCurrentView] = useState<AppView>('overview');
  const [returnView, setReturnView] = useState<'overview' | 'holdings'>('overview');
  const [editingHolding, setEditingHolding] = useState<Holding | null>(null);
  const [holdingsCategoryFilter, setHoldingsCategoryFilter] = useState<
    AssetCategory | 'all'
  >('all');
  const { toast, dismissToast } = usePortfolio();

  const handleNavigate = (view: AppView) => {
    if (view !== 'edit') {
      setEditingHolding(null);
    }
    if (view === 'holdings') {
      setHoldingsCategoryFilter('all');
    }
    if (view === 'create' && (currentView === 'overview' || currentView === 'holdings')) {
      setReturnView(currentView);
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewHoldings = (category: AssetCategory | 'all' = 'all') => {
    setHoldingsCategoryFilter(category);
    setEditingHolding(null);
    setCurrentView('holdings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditAsset = (holding: Holding, source: 'overview' | 'holdings') => {
    setReturnView(source);
    setEditingHolding(holding);
    setCurrentView('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <AppShell
        currentView={currentView}
        editingAssetName={editingHolding?.name}
        onNavigate={handleNavigate}
      >
        {currentView === 'overview' && (
          <OverviewPage
            onCreateAsset={() => handleNavigate('create')}
            onEditAsset={(holding) => handleEditAsset(holding, 'overview')}
            onViewHoldings={handleViewHoldings}
          />
        )}

        {currentView === 'holdings' && (
          <HoldingsPage
            initialCategoryFilter={holdingsCategoryFilter}
            onCreateAsset={() => handleNavigate('create')}
            onEditAsset={(holding) => handleEditAsset(holding, 'holdings')}
          />
        )}

        {(currentView === 'create' || currentView === 'edit') && (
          <AssetFormPage
            key={editingHolding ? editingHolding.id : 'create-new'}
            initialHolding={currentView === 'edit' ? editingHolding : null}
            onSuccess={() => handleNavigate(returnView)}
            onCancel={() => handleNavigate(returnView)}
          />
        )}

        {currentView === 'settings' && <SettingsPage />}
      </AppShell>

      {/* Lightweight Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-lg shadow-lg flex items-center justify-between gap-4 text-sm"
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
            aria-label="關閉通知"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <PortfolioProvider>
      <PortfolioWorkspace />
    </PortfolioProvider>
  );
}
