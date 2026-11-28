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
  calculateMonthlyReport,
  formatCurrency,
  roundMoney,
} from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

export function MonthlyRevenueView() {
  const { db, isAdmin, clearSalesAndReceipts } = useErp();
  const currency = db.settings.currencySymbol;
  const currentYear = new Date().getFullYear();

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear - 1]);
    db.sales.forEach((s) => years.add(new Date(s.createdAt).getFullYear()));
    return Array.from(years).sort((a, b) => b - a);
  }, [db.sales, currentYear]);

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const monthlyRows = useMemo(
    () => calculateMonthlyReport(db.sales, db.saleItems, selectedYear),
    [db.sales, db.saleItems, selectedYear]
  );

  const annualRevenue = useMemo(
    () => roundMoney(monthlyRows.reduce((sum, m) => sum + m.totalRevenue, 0)),
    [monthlyRows]
  );
  const annualTransactions = useMemo(
    () => monthlyRows.reduce((sum, m) => sum + m.transactionCount, 0),
    [monthlyRows]
  );
  const annualItemsSold = useMemo(
    () => monthlyRows.reduce((sum, m) => sum + m.itemsSold, 0),
    [monthlyRows]
  );

  const bestMonth = useMemo(() => {
    const sorted = [...monthlyRows].sort((a, b) => b.totalRevenue - a.totalRevenue);
    return sorted[0]?.totalRevenue > 0 ? sorted[0] : null;
  }, [monthlyRows]);

  const handleExportCsv = () => {
    const headers = [
      'Month',
      'Total Revenue',
      'Transactions',
      'Items Sold',
      'Avg Transaction Value',
      'Best-Selling Product',
    ];
    const rows = monthlyRows.map((m) => [
      `${m.monthName} ${selectedYear}`,
      m.totalRevenue.toFixed(2),
      m.transactionCount,
      m.itemsSold,
      m.averageTransactionValue.toFixed(2),
      m.bestSellingProduct ?? 'N/A',
    ]);
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tahasca-monthly-revenue-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            Monthly Revenue Report ({selectedYear})
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            January through December performance calculated from recorded sales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="mr-year" className="text-xs font-medium text-slate-600">
              Year
            </label>
            <select
              id="mr-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono font-semibold text-slate-900"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          {selectedYear !== currentYear && (
            <button
              type="button"
              onClick={() => setSelectedYear(currentYear)}
              className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Year
            </button>
          )}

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
            onClick={() => triggerPrint(`${db.settings.companyName} - Monthly Revenue ${selectedYear}`)}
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
              Clear Revenue Data
            </button>
          )}
        </div>
      </div>

      {/* Print Header */}
      <PrintHeader
        title={`Monthly Revenue Report (${selectedYear})`}
        subtitle="January through December performance calculated from recorded sales."
      />

      {/* Annual Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-avoid-break">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Annual Total Revenue</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-blue-700">
            {formatCurrency(annualRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Year {selectedYear}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Annual Transactions</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {annualTransactions}
          </p>
          <p className="mt-1 text-xs text-slate-500">Completed receipts</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Annual Items Sold</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {annualItemsSold.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">Units sold in {selectedYear}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Top Performing Month</p>
          <p className="mt-2 text-xl font-display font-bold text-slate-900">
            {bestMonth ? bestMonth.monthName : 'No sales recorded'}
          </p>
          <p className="mt-1 text-xs font-mono text-emerald-700">
            {bestMonth ? formatCurrency(bestMonth.totalRevenue, currency) : formatCurrency(0, currency)}
          </p>
        </div>
      </div>

      {/* Monthly Bar Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 print-avoid-break">
        <h2 className="text-base font-display font-bold text-slate-900 mb-1">
          Monthly Revenue Chart ({selectedYear})
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Jan–Dec revenue comparison
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="shortMonth"
                tick={{ fontSize: 12, fill: '#475569' }}
                tickLine={false}
                axisLine={false}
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
                  'Monthly Revenue',
                ]}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="totalRevenue" fill="#0f172a" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* January - December Financial Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-display font-bold text-slate-900">
            Month-by-Month Revenue Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left font-medium px-5 py-3">Month</th>
                <th className="text-right font-medium px-4 py-3">Total Sales</th>
                <th className="text-right font-medium px-4 py-3">Transactions</th>
                <th className="text-right font-medium px-4 py-3">Items Sold</th>
                <th className="text-right font-medium px-4 py-3">Avg. Value</th>
                <th className="text-left font-medium px-4 py-3">Best-Selling Product</th>
                <th className="text-right font-medium px-5 py-3">MoM Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyRows.map((row) => (
                <tr key={row.monthName} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-900">{row.monthName}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatCurrency(row.totalRevenue, currency)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {row.transactionCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {row.itemsSold}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {formatCurrency(row.averageTransactionValue, currency)}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">
                    {row.bestSellingProduct ?? '—'}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">
                    {row.momDeltaPercent === null ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <span
                        className={
                          row.momDeltaPercent >= 0 ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'
                        }
                      >
                        {row.momDeltaPercent >= 0 ? '+' : ''}
                        {row.momDeltaPercent}%
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear All Revenue & Sales Data?"
        description="Monthly revenue figures are calculated directly from sales receipts. Clearing revenue data permanently deletes all recorded sales and receipts from local storage."
        confirmLabel="Clear Revenue Data"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearSalesAndReceipts();
          setSelectedYear(currentYear);
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
