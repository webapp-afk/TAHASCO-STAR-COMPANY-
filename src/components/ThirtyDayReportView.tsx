import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Download, Printer, RotateCcw, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import {
  buildCsvContent,
  calculatePeriodReport,
  formatCurrency,
  toLocalDateKey,
} from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

export function ThirtyDayReportView() {
  const { db, isAdmin, clearSalesAndReceipts } = useErp();
  const currency = db.settings.currencySymbol;

  const today = new Date();
  const defaultStart = new Date(today);
  defaultStart.setDate(defaultStart.getDate() - 29);

  const defaultStartStr = toLocalDateKey(defaultStart);
  const defaultEndStr = toLocalDateKey(today);

  const [startStr, setStartStr] = useState(defaultStartStr);
  const [endStr, setEndStr] = useState(defaultEndStr);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const report = useMemo(() => {
    const s = startStr ? new Date(`${startStr}T00:00:00`) : defaultStart;
    const e = endStr ? new Date(`${endStr}T23:59:59`) : today;
    return calculatePeriodReport(db.sales, db.saleItems, s, e);
  }, [db.sales, db.saleItems, startStr, endStr]);

  const handleExportCsv = () => {
    const headers = ['Date', 'Sales Count', 'Items Sold', 'Daily Revenue'];
    const rows = report.dailyBreakdown.map((d) => [
      d.dateKey,
      d.salesCount,
      d.itemsSold,
      d.revenue.toFixed(2),
    ]);
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tahasca-30day-report-${report.startDate}-to-${report.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            30-Day Sales &amp; Revenue Report
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Performance summary from {report.startDate} to {report.endDate}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
            <label htmlFor="r30-start" className="text-xs text-slate-500">
              From
            </label>
            <input
              id="r30-start"
              type="date"
              value={startStr}
              onChange={(e) => setStartStr(e.target.value)}
              className="text-xs font-mono text-slate-900 focus:outline-none"
            />
            <span className="text-slate-300">–</span>
            <label htmlFor="r30-end" className="text-xs text-slate-500">
              To
            </label>
            <input
              id="r30-end"
              type="date"
              value={endStr}
              onChange={(e) => setEndStr(e.target.value)}
              className="text-xs font-mono text-slate-900 focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={startStr === defaultStartStr && endStr === defaultEndStr}
            onClick={() => {
              setStartStr(defaultStartStr);
              setEndStr(defaultEndStr);
            }}
            className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset 30 Days
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() =>
              triggerPrint(`${db.settings.companyName} - 30-Day Report (${report.startDate} to ${report.endDate})`)
            }
            className="h-10 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>

          {isAdmin && (
            <button
              type="button"
              disabled={db.sales.length === 0}
              onClick={() => setConfirmClearOpen(true)}
              className="h-10 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear Summary Data
            </button>
          )}
        </div>
      </div>

      {/* Print Header */}
      <PrintHeader
        title="30-Day Sales & Revenue Report"
        subtitle={`Reporting period: ${report.startDate} to ${report.endDate}`}
      />

      {/* KPIs + Previous Period Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-avoid-break">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Revenue (Period)</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {formatCurrency(report.totalRevenue, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600">
            Prev. period: {formatCurrency(report.previousPeriodRevenue, currency)}
            {report.revenueChangePercent !== null && (
              <span
                className={`ml-1.5 font-mono font-semibold ${
                  report.revenueChangePercent >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                ({report.revenueChangePercent >= 0 ? '+' : ''}
                {report.revenueChangePercent}%)
              </span>
            )}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Number of Sales</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {report.totalSalesCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-600">
            Prev. period: {report.previousPeriodSalesCount} sales
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Items Sold</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {report.totalItemsSold.toLocaleString()}
          </p>
          <p className="mt-1.5 text-xs text-slate-600">Total product units</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Average Sale Value</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-blue-700">
            {formatCurrency(report.averageSaleValue, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600">Per completed receipt</p>
        </div>
      </div>

      {/* Revenue Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 print-avoid-break">
        <h2 className="text-base font-display font-bold text-slate-900 mb-1">
          Daily Revenue Breakdown
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Recorded revenue per day across the selected date range
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.dailyBreakdown} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                width={65}
              />
              <Tooltip
                formatter={(value: unknown) => [
                  formatCurrency(Number(value), currency),
                  'Daily Revenue',
                ]}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="revenue" fill="#1d4ed8" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Best Selling Products & Payment Method Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-display font-bold text-slate-900">
              Best-Selling Products
            </h3>
          </div>
          {report.bestSellingProducts.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No product sales in this period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Product</th>
                    <th className="text-right font-medium px-4 py-2.5">Units Sold</th>
                    <th className="text-right font-medium px-4 py-2.5">Revenue</th>
                    <th className="text-right font-medium px-5 py-2.5">Est. Gross Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.bestSellingProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{p.productName}</div>
                        <div className="text-xs font-mono text-slate-500">{p.sku}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{p.unitsSold}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {formatCurrency(p.revenue, currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                        {formatCurrency(p.grossProfit, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-display font-bold text-slate-900">
              Payment Method Breakdown
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {report.paymentBreakdown.map((pm) => (
              <div key={pm.method} className="px-5 py-3.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-900">{pm.method}</p>
                  <p className="text-xs text-slate-500">
                    {pm.count} transactions · {pm.sharePercent}%
                  </p>
                </div>
                <span className="font-mono font-semibold text-sm tabular-nums text-slate-900">
                  {formatCurrency(pm.revenue, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-display font-bold text-slate-900">
            Daily Revenue &amp; Sales Count Table
          </h3>
        </div>
        <div className="overflow-x-auto max-h-96 overflow-y-auto print-expand">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Date</th>
                <th className="text-right font-medium px-4 py-2.5">Sales Count</th>
                <th className="text-right font-medium px-4 py-2.5">Items Sold</th>
                <th className="text-right font-medium px-5 py-2.5">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...report.dailyBreakdown].reverse().map((day) => (
                <tr key={day.dateKey} className="hover:bg-slate-50/70">
                  <td className="px-5 py-2.5 font-mono text-xs text-slate-700">
                    {day.dateKey}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {day.salesCount}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {day.itemsSold}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatCurrency(day.revenue, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear 30-Day Summary Sales Data?"
        description="This permanently clears all recorded sales and receipt history from local storage, resetting the 30-day summary metrics to zero."
        confirmLabel="Clear Summary Data"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearSalesAndReceipts();
          setStartStr(defaultStartStr);
          setEndStr(defaultEndStr);
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
