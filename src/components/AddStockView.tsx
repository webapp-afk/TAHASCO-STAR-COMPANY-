import React, { useMemo, useState } from 'react';
import { PackagePlus, PackageMinus, CheckCircle2, AlertCircle, Trash2, RotateCcw, Printer } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import { formatDateTime } from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

export function AddStockView() {
  const { db, adjustStock, clearStockHistory } = useErp();

  const [selectedProductId, setSelectedProductId] = useState(db.products[0]?.id ?? '');
  const [adjustmentType, setAdjustmentType] = useState<'restock' | 'reduction'>('restock');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleClearForm = () => {
    setSelectedProductId(db.products[0]?.id ?? '');
    setAdjustmentType('restock');
    setQuantity('');
    setReason('');
    setError('');
    setSuccessMsg('');
  };

  const selectedProduct = useMemo(
    () => db.products.find((p) => p.id === selectedProductId) ?? null,
    [db.products, selectedProductId]
  );

  const parsedQty = Number(quantity);
  const previewNewQty =
    selectedProduct && Number.isInteger(parsedQty) && parsedQty > 0
      ? adjustmentType === 'restock'
        ? selectedProduct.quantity + parsedQty
        : selectedProduct.quantity - parsedQty
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const res = adjustStock(
      selectedProductId,
      adjustmentType,
      Number(quantity),
      reason
    );
    if (res.ok === false) {
      setError(res.error);
      return;
    }

    setSuccessMsg(
      `Inventory updated immediately. ${selectedProduct?.name} stock is now ${
        adjustmentType === 'restock'
          ? (selectedProduct?.quantity ?? 0) + Number(quantity)
          : (selectedProduct?.quantity ?? 0) - Number(quantity)
      } units.`
    );
    setQuantity('');
    setReason('');
  };

  return (
    <div className="space-y-6">
      <PrintHeader
        title="Stock Adjustments & Movement Audit Log"
        subtitle={`${db.inventoryTransactions.length} stock movement records across ${db.products.length} catalog items.`}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            Add &amp; Adjust Stock
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Replenish inventory or record damaged/lost stock with an audit trail.
          </p>
        </div>

        <button
          type="button"
          onClick={() => triggerPrint(`${db.settings.companyName} - Stock Movement Log`)}
          className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print Stock Log
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Stock Adjustment Form */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 no-print">
          <h2 className="text-base font-display font-bold text-slate-900 mb-4">
            Stock Adjustment Entry
          </h2>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="stock-product" className="block text-sm font-medium text-slate-700 mb-1.5">
                Select Product
              </label>
              <select
                id="stock-product"
                value={selectedProductId}
                onChange={(e) => {
                  setSelectedProductId(e.target.value);
                  setError('');
                  setSuccessMsg('');
                }}
                required
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {db.products.length === 0 ? (
                  <option value="">No products available</option>
                ) : (
                  db.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — Current: {p.quantity}
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedProduct && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">Current Stock On Hand</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {selectedProduct.quantity} units
                </span>
              </div>
            )}

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                Adjustment Type
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustmentType('restock')}
                  className={`h-10 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer ${
                    adjustmentType === 'restock'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <PackagePlus className="w-4 h-4" />
                  Add Stock (+)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustmentType('reduction')}
                  className={`h-10 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer ${
                    adjustmentType === 'reduction'
                      ? 'border-red-600 bg-red-50 text-red-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <PackageMinus className="w-4 h-4" />
                  Reduce Stock (-)
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="stock-qty" className="block text-sm font-medium text-slate-700 mb-1.5">
                Quantity
              </label>
              <input
                id="stock-qty"
                type="number"
                min="1"
                step="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Enter number of units"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
              />
            </div>

            {previewNewQty !== null && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 flex items-center justify-between text-sm ${
                  previewNewQty < 0
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-blue-200 bg-blue-50 text-blue-900'
                }`}
              >
                <span>Projected New Stock</span>
                <span className="font-mono font-bold tabular-nums">
                  {previewNewQty < 0 ? `${previewNewQty} (Invalid)` : `${previewNewQty} units`}
                </span>
              </div>
            )}

            <div>
              <label htmlFor="stock-reason" className="block text-sm font-medium text-slate-700 mb-1.5">
                Reason / Reference Note *
              </label>
              <input
                id="stock-reason"
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  adjustmentType === 'restock'
                    ? 'e.g. Supplier delivery GRN-204'
                    : 'e.g. Damaged packaging write-off'
                }
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={db.products.length === 0}
                className="flex-1 h-11 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {adjustmentType === 'restock' ? 'Confirm Stock Addition' : 'Confirm Stock Reduction'}
              </button>
              <button
                type="button"
                onClick={handleClearForm}
                className="h-11 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Clear
              </button>
            </div>
          </form>
        </div>

        {/* Recent Stock Ledger */}
        <div className="lg:col-span-3 print:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                Recent Stock Adjustments &amp; Movements
              </h2>
              <p className="text-xs text-slate-500">
                Audit log of all restocks, manual reductions, and POS deductions
              </p>
            </div>
            {db.inventoryTransactions.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="no-print h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear History
              </button>
            )}
          </div>
          {db.inventoryTransactions.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No stock movements recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto print-expand">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Date &amp; Time</th>
                    <th className="text-left font-medium px-4 py-2.5">Product</th>
                    <th className="text-left font-medium px-4 py-2.5">Type</th>
                    <th className="text-right font-medium px-4 py-2.5">Delta</th>
                    <th className="text-right font-medium px-4 py-2.5">New Qty</th>
                    <th className="text-left font-medium px-5 py-2.5">Reason / User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.inventoryTransactions.slice(0, 40).map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{tx.productName}</div>
                        <div className="text-xs font-mono text-slate-500">{tx.sku}</div>
                      </td>
                      <td className="px-4 py-3 capitalize text-slate-700">{tx.type}</td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${
                          tx.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {tx.quantityDelta >= 0 ? `+${tx.quantityDelta}` : tx.quantityDelta}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900">
                        {tx.newQty}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        <div>{tx.reason}</div>
                        <div className="text-slate-400">{tx.userName}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear stock adjustment history?"
        description="This removes all entries from the stock movement audit log. Your current product quantities on hand will remain unchanged."
        confirmLabel="Clear Stock History"
        onConfirm={() => {
          clearStockHistory();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
