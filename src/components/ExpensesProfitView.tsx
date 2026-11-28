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
import { Plus, Trash2, AlertCircle, RotateCcw, Printer } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import {
  calculateProfitSummary,
  formatCurrency,
  toLocalDateKey,
} from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

const EXPENSE_CATEGORIES = [
  'Rent & Facilities',
  'Utilities',
  'Logistics & Transport',
  'Payroll & Allowances',
  'Office Supplies',
  'Marketing & Sales',
  'Taxes & Permits',
  'Other',
];

export function ExpensesProfitView() {
  const { db, isAdmin, addExpense, deleteExpense, clearExpenses } = useErp();
  const currency = db.settings.currencySymbol;

  const [name, setName] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(toLocalDateKey(new Date()));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleClearForm = () => {
    setName('');
    setCategory(EXPENSE_CATEGORIES[0]);
    setAmount('');
    setDate(toLocalDateKey(new Date()));
    setNotes('');
    setError('');
  };

  const summary = useMemo(
    () => calculateProfitSummary(db.sales, db.expenses),
    [db.sales, db.expenses]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = addExpense({
      name,
      category,
      amount: Number(amount),
      date,
      notes,
    });
    if (res.ok === false) {
      setError(res.error);
      return;
    }
    setName('');
    setAmount('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <PrintHeader
        title="Expenses & Profit Analysis Report"
        subtitle={`${db.expenses.length} recorded expenses · Net Operating Profit: ${formatCurrency(summary.netOperatingProfit, currency)}`}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            Expenses &amp; Profit Analysis
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Separates sales revenue, Cost of Goods Sold (COGS), gross profit, and operating expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => triggerPrint(`${db.settings.companyName} - Expenses & Profit Report`)}
            className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>

          {isAdmin && (
            <button
              type="button"
              disabled={db.expenses.length === 0}
              onClick={() => setConfirmClearOpen(true)}
              className="h-10 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear Expenses
            </button>
          )}
        </div>
      </div>

      {/* Profit & Expense Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 print-avoid-break">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Sales Revenue</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900 whitespace-nowrap">
            {formatCurrency(summary.totalSalesRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">All recorded sales</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Est. Cost of Goods (COGS)</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-700 whitespace-nowrap">
            {formatCurrency(summary.totalCogs, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Product cost basis</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Est. Gross Profit</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-emerald-700 whitespace-nowrap">
            {formatCurrency(summary.grossProfit, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Revenue − COGS ({summary.grossMarginPercent}% margin)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Expenses</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-red-700 whitespace-nowrap">
            {formatCurrency(summary.totalExpenses, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            This month: {formatCurrency(summary.monthlyExpenses, currency)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Revenue − Expenses</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-blue-700 whitespace-nowrap">
            {formatCurrency(summary.revenueMinusExpenses, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Cashflow after expenses</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Net Operating Profit</p>
          <p
            className={`mt-2 text-2xl font-display font-bold font-mono tabular-nums whitespace-nowrap ${
              summary.netOperatingProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCurrency(summary.netOperatingProfit, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Gross profit − expenses</p>
        </div>
      </div>

      {/* Add Expense + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 no-print">
          <h2 className="text-base font-display font-bold text-slate-900 mb-4">
            Record New Expense
          </h2>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="exp-name" className="block text-sm font-medium text-slate-700 mb-1">
                Expense Name *
              </label>
              <input
                id="exp-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Delivery Van Diesel"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-cat" className="block text-sm font-medium text-slate-700 mb-1">
                  Category *
                </label>
                <select
                  id="exp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="exp-amt" className="block text-sm font-medium text-slate-700 mb-1">
                  Amount ({currency}) *
                </label>
                <input
                  id="exp-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="exp-date" className="block text-sm font-medium text-slate-700 mb-1">
                Date *
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="exp-notes" className="block text-sm font-medium text-slate-700 mb-1">
                Notes (Optional)
              </label>
              <textarea
                id="exp-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Voucher or vendor reference"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleClearForm}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Clear
              </button>
              <button
                type="submit"
                className="flex-1 h-10 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Save Expense
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-3 print:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between print-avoid-break">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 mb-1">
              Expense Breakdown by Category
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Distribution of recorded operating expenses
            </p>
          </div>

          {summary.expensesByCategory.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No expenses recorded yet.
            </div>
          ) : (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={summary.expensesByCategory}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={135}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [
                        formatCurrency(Number(val), currency),
                        'Spent',
                      ]}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    />
                    <Bar dataKey="amount" fill="#dc2626" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {summary.expensesByCategory.map((c) => (
                  <div key={c.category} className="flex justify-between py-1">
                    <span className="text-slate-600 truncate pr-2">
                      {c.category} ({c.sharePercent}%)
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(c.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Expense Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-display font-bold text-slate-900">
            Recorded Expenses
          </h3>
        </div>
        {db.expenses.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No expenses have been logged yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Date</th>
                  <th className="text-left font-medium px-4 py-3">Expense Name</th>
                  <th className="text-left font-medium px-4 py-3">Category</th>
                  <th className="text-left font-medium px-4 py-3">Notes / Recorded By</th>
                  <th className="text-right font-medium px-4 py-3">Amount</th>
                  <th className="text-right font-medium px-5 py-3 no-print">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {exp.date}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{exp.name}</td>
                    <td className="px-4 py-3 text-slate-700">{exp.category}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <div>{exp.notes || '—'}</div>
                      <div className="text-slate-400">By {exp.recordedByName}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-red-700">
                      {formatCurrency(exp.amount, currency)}
                    </td>
                    <td className="px-5 py-3 text-right no-print">
                      <button
                        type="button"
                        onClick={() => deleteExpense(exp.id)}
                        aria-label={`Delete expense ${exp.name}`}
                        className="p-2 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear All Recorded Expenses?"
        description="This permanently removes all logged operating expenses from local storage and updates your profit figures to reflect zero expenses."
        confirmLabel="Clear Expenses"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearExpenses();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
