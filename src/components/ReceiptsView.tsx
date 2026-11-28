import React, { useMemo, useState } from 'react';
import { Search, Printer, Receipt as ReceiptIcon, Trash2, RotateCcw } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import { formatCurrency, formatDateTime } from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

export function ReceiptsView() {
  const { db, currentUser, isAdmin, setActiveReceiptSale, clearSalesAndReceipts } = useErp();
  const [query, setQuery] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const currency = db.settings.currencySymbol;

  const visibleReceipts = useMemo(() => {
    const base = isAdmin
      ? db.sales
      : db.sales.filter((s) => s.cashierId === currentUser?.id);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.receiptNumber.toLowerCase().includes(q) ||
        (s.customerName ?? '').toLowerCase().includes(q) ||
        s.cashierName.toLowerCase().includes(q)
    );
  }, [db.sales, isAdmin, currentUser, query]);

  return (
    <div className="space-y-6">
      <PrintHeader
        title="Issued Receipts Archive"
        subtitle={`${visibleReceipts.length} receipt${visibleReceipts.length === 1 ? '' : 's'} listed.`}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            Receipts Archive
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Search and reprint any issued receipt in 80mm thermal or A4 standard layout.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={visibleReceipts.length === 0}
            onClick={() => triggerPrint(`${db.settings.companyName} - Receipts Archive`)}
            className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Archive
          </button>

          {isAdmin && (
            <button
              type="button"
              disabled={db.sales.length === 0}
              onClick={() => setConfirmClearOpen(true)}
              className="h-10 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear Receipts
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3 no-print">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by receipt number, cashier, or customer..."
            aria-label="Search receipts"
            className="w-full h-10 rounded-lg border border-slate-300 pl-10 pr-3 text-sm"
          />
        </div>
        {query.trim().length > 0 && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Clear Search
          </button>
        )}
      </div>

      {visibleReceipts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <ReceiptIcon className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-3 text-sm text-slate-500">No receipts match your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleReceipts.map((sale) => {
            const count = db.saleItems
              .filter((i) => i.saleId === sale.id)
              .reduce((sum, i) => sum + i.quantity, 0);
            return (
              <div
                key={sale.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 print-avoid-break"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-slate-900">
                        {sale.receiptNumber}
                      </p>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        {formatDateTime(sale.createdAt)}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-base text-slate-900 tabular-nums">
                      {formatCurrency(sale.totalAmount, currency)}
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                    <div className="flex justify-between">
                      <span>Cashier</span>
                      <span className="font-medium text-slate-800">{sale.cashierName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Customer</span>
                      <span className="text-slate-800">
                        {sale.customerName ?? 'Walk-in'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Items / Method</span>
                      <span className="text-slate-800">
                        {count} units · {sale.paymentMethod}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveReceiptSale(sale)}
                  className="no-print w-full h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Preview &amp; Print Receipt
                </button>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear All Receipts & Sales?"
        description="This permanently removes all issued receipts and sales records from local storage. Product catalog and stock counts remain intact."
        confirmLabel="Clear Receipts"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearSalesAndReceipts();
          setQuery('');
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
