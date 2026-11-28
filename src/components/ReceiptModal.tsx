import React, { useRef, useState } from 'react';
import { Printer, X, FileText, Receipt as ReceiptIcon, Download } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Sale } from '../types/erp';
import { formatCurrency, formatDateTime } from '../utils/erpLogic';
import { exportNodeToPdf, triggerPrint } from '../utils/printHelper';
import { BRAND_BANNER_SRC } from '../constants/branding';

interface ReceiptModalProps {
  sale: Sale;
  onClose: () => void;
}

export function ReceiptModal({ sale, onClose }: ReceiptModalProps) {
  const { db, pushToast } = useErp();
  const [format, setFormat] = useState<'80mm' | 'a4'>('80mm');
  const [savingPdf, setSavingPdf] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  const items = db.saleItems.filter((item) => item.saleId === sale.id);
  const currency = db.settings.currencySymbol;

  const handlePrint = () => {
    triggerPrint(`${db.settings.companyName} - Receipt ${sale.receiptNumber}`);
  };

  const handleSavePdf = async () => {
    if (!receiptRef.current) return;
    setSavingPdf(true);
    try {
      await exportNodeToPdf(
        receiptRef.current,
        `${db.settings.companyName} - Receipt ${sale.receiptNumber}`,
        format
      );
      pushToast({
        tone: 'success',
        title: 'Receipt PDF saved',
        message: `${sale.receiptNumber} downloaded as ${format.toUpperCase()} PDF.`,
      });
    } catch {
      triggerPrint(`${db.settings.companyName} - Receipt ${sale.receiptNumber}`, {
        openPreviewOnly: true,
      });
    } finally {
      setSavingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt ${sale.receiptNumber}`}
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto print:block print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl overflow-hidden shadow-xl print:border-none print:shadow-none print:max-w-none print:rounded-none print:overflow-visible">
        {/* Modal Action Toolbar (hidden when printing) */}
        <div className="no-print px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900">
              Receipt {sale.receiptNumber}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setFormat('80mm')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  format === '80mm'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ReceiptIcon className="w-3.5 h-3.5" />
                80mm Thermal
              </button>
              <button
                type="button"
                onClick={() => setFormat('a4')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  format === 'a4'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                A4 Standard
              </button>
            </div>

            <button
              type="button"
              onClick={handleSavePdf}
              disabled={savingPdf}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {savingPdf ? 'Saving...' : 'Save PDF'}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="h-9 px-3.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="h-9 w-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Document */}
        <div className="p-6 bg-slate-100/70 max-h-[80vh] overflow-y-auto print:p-0 print:bg-white print:max-h-none print:overflow-visible">
          <div
            ref={receiptRef}
            data-print-root="receipt"
            data-print-format={format}
            className={`print-only-root bg-white mx-auto border border-slate-200 text-slate-900 ${
              format === '80mm'
                ? 'print-thermal-80mm max-w-[380px] p-5 text-xs'
                : 'print-a4 max-w-[720px] p-8 text-sm'
            }`}
          >
            {/* Company Header */}
            <div className="text-center border-b border-dashed border-slate-300 pb-4">
              <img
                src={db.settings.logoDataUrl || BRAND_BANNER_SRC}
                alt={db.settings.companyName}
                referrerPolicy="no-referrer"
                className="h-14 w-auto mx-auto mb-2 object-contain"
              />
              <h3 className="font-display font-extrabold tracking-tight text-base uppercase text-slate-900">
                {db.settings.companyName}
              </h3>
              <p className="text-slate-600 mt-1">{db.settings.address}</p>
              <p className="text-slate-600">
                Tel: {db.settings.phone} · {db.settings.email}
              </p>
            </div>

            {/* Transaction Metadata */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-1">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Receipt No:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {sale.receiptNumber}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Date &amp; Time:</span>
                <span className="font-mono text-slate-800">
                  {formatDateTime(sale.createdAt)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Cashier:</span>
                <span className="text-slate-900 font-medium">{sale.cashierName}</span>
              </div>
              {sale.customerName && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Customer:</span>
                  <span className="text-slate-900">{sale.customerName}</span>
                </div>
              )}
              {sale.customerPhone && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Customer Phone:</span>
                  <span className="font-mono text-slate-800">{sale.customerPhone}</span>
                </div>
              )}
            </div>

            {/* Line Items Table */}
            <table className="w-full my-3 border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-left text-slate-600">
                  <th className="py-1.5 pr-2 font-semibold">Item</th>
                  <th className="py-1.5 pl-2 font-semibold text-right whitespace-nowrap">Qty</th>
                  <th className="py-1.5 pl-3 font-semibold text-right whitespace-nowrap">Price</th>
                  <th className="py-1.5 pl-3 font-semibold text-right whitespace-nowrap">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-2 align-top">
                      <div className="font-medium text-slate-900 leading-snug">{item.productName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{item.sku}</div>
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums align-top whitespace-nowrap">
                      {item.quantity}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums align-top whitespace-nowrap">
                      {item.unitPrice.toFixed(2)}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums font-medium align-top whitespace-nowrap">
                      {item.lineTotal.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals Breakdown */}
            <div className="border-t border-dashed border-slate-300 pt-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(sale.subtotal, currency)}
                </span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(sale.discountAmount, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold border-t border-slate-200 pt-2">
                <span>Total Paid</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(sale.totalAmount, currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 pt-1">
                <span>Payment Method</span>
                <span className="font-medium text-slate-900">{sale.paymentMethod}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Amount Tendered</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(sale.amountPaid, currency)}
                </span>
              </div>
              {sale.changeGiven > 0 && (
                <div className="flex justify-between text-slate-800 font-medium">
                  <span>Change Given</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(sale.changeGiven, currency)}
                  </span>
                </div>
              )}
              {sale.balanceDue > 0 && (
                <div className="flex justify-between text-red-700 font-semibold">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(sale.balanceDue, currency)}
                  </span>
                </div>
              )}
            </div>

            {/* Footer Thank You Message */}
            <div className="mt-5 pt-4 border-t border-dashed border-slate-300 text-center text-slate-600 space-y-1">
              <p className="font-medium text-slate-800">
                {db.settings.receiptFooter?.trim() || 'Thank you for doing business with TAHASCO STAR COMPANY'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
