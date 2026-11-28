import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ErpProvider, useErp } from './context/ErpContext';
import { AuthPages } from './components/AuthPages';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { AddStockView } from './components/AddStockView';
import { PosView } from './components/PosView';
import { SalesHistoryView } from './components/SalesHistoryView';
import { ReceiptsView } from './components/ReceiptsView';
import { ThirtyDayReportView } from './components/ThirtyDayReportView';
import { MonthlyRevenueView } from './components/MonthlyRevenueView';
import { ExpensesProfitView } from './components/ExpensesProfitView';
import { UsersView } from './components/UsersView';
import { SettingsView } from './components/SettingsView';
import { ReceiptModal } from './components/ReceiptModal';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { subscribePrintFallback, type PrintJob } from './utils/printHelper';

function AccessDeniedNotice({ onBack }: { onBack: () => void }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-lg mx-auto my-10">
      <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
      <h2 className="mt-4 text-lg font-display font-bold text-slate-900">
        Administrator Access Required
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Your current Sales Staff account does not have permission to view this section.
      </p>
      <button
        type="button"
        onClick={onBack}
        className="mt-5 h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
      >
        Return to Dashboard
      </button>
    </div>
  );
}

function WorkspaceShell() {
  const {
    currentUser,
    isAdmin,
    activeRoute,
    setActiveRoute,
    activeReceiptSale,
    setActiveReceiptSale,
  } = useErp();
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);

  useEffect(() => {
    return subscribePrintFallback((job) => {
      setPrintJob(job);
    });
  }, []);

  if (!currentUser) {
    return <AuthPages />;
  }

  const renderPage = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardView />;
      case 'inventory':
        return <InventoryView />;
      case 'add-stock':
        return isAdmin ? (
          <AddStockView />
        ) : (
          <AccessDeniedNotice onBack={() => setActiveRoute('dashboard')} />
        );
      case 'new-sale':
        return <PosView />;
      case 'sales-history':
        return <SalesHistoryView />;
      case 'receipts':
        return <ReceiptsView />;
      case 'report-30':
        return isAdmin ? (
          <ThirtyDayReportView />
        ) : (
          <AccessDeniedNotice onBack={() => setActiveRoute('dashboard')} />
        );
      case 'monthly-revenue':
        return isAdmin ? (
          <MonthlyRevenueView />
        ) : (
          <AccessDeniedNotice onBack={() => setActiveRoute('dashboard')} />
        );
      case 'expenses':
        return isAdmin ? (
          <ExpensesProfitView />
        ) : (
          <AccessDeniedNotice onBack={() => setActiveRoute('dashboard')} />
        );
      case 'users':
        return isAdmin ? (
          <UsersView />
        ) : (
          <AccessDeniedNotice onBack={() => setActiveRoute('dashboard')} />
        );
      case 'settings':
        return isAdmin ? (
          <SettingsView />
        ) : (
          <AccessDeniedNotice onBack={() => setActiveRoute('dashboard')} />
        );
      default:
        return <DashboardView />;
    }
  };

  return (
    <>
      <div className={activeReceiptSale ? 'no-print' : ''}>
        <Layout>{renderPage()}</Layout>
      </div>
      {activeReceiptSale && (
        <ReceiptModal
          sale={activeReceiptSale}
          onClose={() => setActiveReceiptSale(null)}
        />
      )}
      <PrintPreviewModal job={printJob} onClose={() => setPrintJob(null)} />
    </>
  );
}

export default function App() {
  return (
    <ErpProvider>
      <WorkspaceShell />
    </ErpProvider>
  );
}
