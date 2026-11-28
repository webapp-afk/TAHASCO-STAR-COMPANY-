import React, { useMemo, useState } from 'react';
import { Search, Download, Printer, Eye, X, Trash2, RotateCcw } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import type { PaymentMethod, Sale } from '../types/erp';
import {
  buildCsvContent,
  formatCurrency,
  formatDateTime,
  toLocalDateKey,
} from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

export function SalesHistoryView() {
  const { db, currentUser, isAdmin, setActiveReceiptSale, clearSalesAndReceipts } = useErp();
  const currency = db.settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [cashierFilter, setCashierFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [detailSale, setDetailSale] = useState<Sale | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const itemsBySaleId = useMemo(() => {
    const map = new Map<string, typeof db.saleItems>();
    for (const item of db.saleItems) {
      const list = map.get(item.saleId) ?? [];
      list.push(item);
      map.set(item.saleId, list);
    }
    return map;
  }, [db.saleItems]);

  const scopedSales = useMemo(() => {
    if (isAdmin) return db.sales;
    return db.sales.filter((s) => s.cashierId === currentUser?.id);
  }, [db.sales, isAdmin, currentUser]);

  const cashiersInSales = useMemo(() => {
    const map = new Map<string, string>();
    scopedSales.forEach((s) => map.set(s.cashierId, s.cashierName));
    return Array.from(map.entries());
  }, [scopedSales]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedSales.filter((sale) => {
      if (q) {
        const items = itemsBySaleId.get(sale.id) ?? [];
        const matchesReceipt = sale.receiptNumber.toLowerCase().includes(q);
        const matchesCustomer = (sale.customerName ?? '').toLowerCase().includes(q);
        const matchesProduct = items.some(
          (i) =>
            i.productName.toLowerCase().includes(q) ||
            i.sku.toLowerCase().includes(q)
        );
        if (!matchesReceipt && !matchesCustomer && !matchesProduct) return false;
      }
      if (dateFilter && toLocalDateKey(sale.createdAt) !== dateFilter) {
        return false;
      }
      if (cashierFilter !== 'all' && sale.cashierId !== cashierFilter) {
        return false;
      }
      if (paymentFilter !== 'all' && sale.paymentMethod !== paymentFilter) {
        return false;
      }
      return true;
    });
  }, [scopedSales, itemsBySaleId, search, dateFilter, cashierFilter, paymentFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Receipt Number',
      'Date Time',
      'Cashier',
      'Customer',
      'Items Sold',
      'Subtotal',
      'Discount',
      'Total Paid',
      'Payment Method',
    ];
    const rows = filteredSales.map((sale) => {
      const items = itemsBySaleId.get(sale.id) ?? [];
      const itemSummary = items
        .map((i) => `${i.productName} (x${i.quantity})`)
        .join('; ');
      return [
        sale.receiptNumber,
        formatDateTime(sale.createdAt),
        sale.cashierName,
        sale.customerName ?? 'Walk-in',
        itemSummary,
        sale.subtotal.toFixed(2),
        sale.discountAmount.toFixed(2),
        sale.totalAmount.toFixed(2),
        sale.paymentMethod,
      ];
    });
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tahasca-sales-history-${toLocalDateKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalFilteredRevenue = useMemo(
    () => filteredSales.reduce((sum, s) => sum + s.totalAmount, 0),
    [filteredSales]
  );

  return (
    <div className="space-y-6">
      <div className={detailSale ? 'no-print space-y-6' : 'space-y-6'}>
        <PrintHeader
          title="Sales History Report"
          subtitle={`${filteredSales.length} transactions · Total: ${formatCurrency(totalFilteredRevenue, currency)}`}
        />

        <div className="flex flex-wrap items-center justify-between gap-4 no-print">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
              Sales History
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {filteredSales.length} transactions · Total:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {formatCurrency(totalFilteredRevenue, currency)}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => triggerPrint(`${db.settings.companyName} - Sales History`)}
              disabled={filteredSales.length === 0}
              className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-sm font-medium text-slate-800 inline-flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Report
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredSales.length === 0}
              className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-sm font-medium text-slate-800 inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            {isAdmin && db.sales.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="h-10 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Clear Sales
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Receipt #, product, or customer..."
              aria-label="Search sales by receipt number or product"
              className="w-full h-10 rounded-lg border border-slate-300 pl-10 pr-3 text-sm"
            />
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter sales by date"
            className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
          />

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
            aria-label="Filter by payment method"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">All Payment Methods</option>
            <option value="Cash">Cash</option>
            <option value="Mobile Money">Mobile Money</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Other">Other</option>
          </select>

          {isAdmin && (
            <select
              value={cashierFilter}
              onChange={(e) => setCashierFilter(e.target.value)}
              aria-label="Filter by cashier"
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">All Cashiers</option>
              {cashiersInSales.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </div>

        {(search || dateFilter || cashierFilter !== 'all' || paymentFilter !== 'all') && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDateFilter('');
                setCashierFilter('all');
                setPaymentFilter('all');
              }}
              className="px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No sales records match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Receipt #</th>
                  <th className="text-left font-medium px-4 py-3">Date &amp; Time</th>
                  <th className="text-left font-medium px-4 py-3">Cashier</th>
                  <th className="text-left font-medium px-4 py-3">Items Sold</th>
                  <th className="text-left font-medium px-4 py-3">Payment</th>
                  <th className="text-right font-medium px-4 py-3">Total</th>
                  <th className="text-right font-medium px-5 py-3 no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((sale) => {
                  const items = itemsBySaleId.get(sale.id) ?? [];
                  const totalUnits = items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {sale.receiptNumber}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(sale.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {sale.cashierName}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="font-mono tabular-nums font-medium">
                          {totalUnits} units
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-xs text-slate-500">
                          {items
                            .slice(0, 2)
                            .map((i) => i.productName)
                            .join(', ')}
                          {items.length > 2 ? ` +${items.length - 2} more` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {sale.paymentMethod}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(sale.totalAmount, currency)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailSale(sale)}
                            aria-label={`View details for ${sale.receiptNumber}`}
                            className="px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveReceiptSale(sale)}
                            aria-label={`Reprint receipt ${sale.receiptNumber}`}
                            className="px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </div>

      {/* Sale Details Modal */}
      {detailSale && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Sale details ${detailSale.receiptNumber}`}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:block print:static print:inset-auto print:bg-white print:p-0"
        >
          <div
            data-print-root="modal"
            className="bg-white rounded-xl border border-slate-200 max-w-xl w-full overflow-hidden shadow-xl print:max-w-none print:border-none print:shadow-none"
          >
            <PrintHeader
              title={`Sale Transaction ${detailSale.receiptNumber}`}
              subtitle={`${formatDateTime(detailSale.createdAt)} · Cashier: ${detailSale.cashierName}`}
            />
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between no-print">
              <div>
                <h3 className="text-base font-display font-bold text-slate-900">
                  Transaction {detailSale.receiptNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatDateTime(detailSale.createdAt)} · Cashier: {detailSale.cashierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailSale(null)}
                aria-label="Close transaction details"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div>
                  <span className="text-xs text-slate-500">Customer</span>
                  <p className="font-medium text-slate-900">
                    {detailSale.customerName ?? 'Walk-in Customer'}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Payment Method</span>
                  <p className="font-medium text-slate-900">{detailSale.paymentMethod}</p>
                </div>
              </div>

              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="text-left py-2">Product</th>
                    <th className="text-right py-2">Qty</th>
                    <th className="text-right py-2">Unit Price</th>
                    <th className="text-right py-2">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(itemsBySaleId.get(detailSale.id) ?? []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 font-medium text-slate-900">{item.productName}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{item.quantity}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatCurrency(item.unitPrice, currency)}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums font-semibold">
                        {formatCurrency(item.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-slate-200 pt-3 space-y-1 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatCurrency(detailSale.subtotal, currency)}</span>
                </div>
                {detailSale.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono">
                      -{formatCurrency(detailSale.discountAmount, currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-slate-900 pt-1">
                  <span>Total Paid</span>
                  <span className="font-mono">{formatCurrency(detailSale.totalAmount, currency)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 no-print">
                <button
                  type="button"
                  onClick={() => triggerPrint(`${db.settings.companyName} - ${detailSale.receiptNumber}`)}
                  className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveReceiptSale(detailSale);
                    setDetailSale(null);
                  }}
                  className="h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear all sales history?"
        description="This will remove all completed sales transactions and receipt records from local storage, resetting revenue reports to 0."
        confirmLabel="Clear Sales History"
        onConfirm={() => {
          clearSalesAndReceipts();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
