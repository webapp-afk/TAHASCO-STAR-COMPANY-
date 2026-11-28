import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  ShoppingCart,
  PackagePlus,
  Plus,
  BarChart3,
  AlertTriangle,
  PackageX,
  ArrowUpRight,
  Trash2,
  Printer,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import {
  calculateDashboardStats,
  formatCurrency,
  formatDateTime,
} from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';
import { BRAND_BANNER_SRC, BRAND_SECTORS, BRAND_TAGLINE } from '../constants/branding';

export function DashboardView() {
  const { db, currentUser, isAdmin, setActiveRoute, setActiveReceiptSale, clearBusinessRecords } = useErp();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const currency = db.settings.currencySymbol;

  const scopedSales = useMemo(() => {
    if (isAdmin) return db.sales;
    return db.sales.filter((s) => s.cashierId === currentUser?.id);
  }, [db.sales, isAdmin, currentUser]);

  const scopedSaleItems = useMemo(() => {
    if (isAdmin) return db.saleItems;
    const ids = new Set(scopedSales.map((s) => s.id));
    return db.saleItems.filter((item) => ids.has(item.saleId));
  }, [db.saleItems, isAdmin, scopedSales]);

  const stats = useMemo(
    () =>
      calculateDashboardStats(
        db.products,
        scopedSales,
        scopedSaleItems,
        db.settings
      ),
    [db.products, scopedSales, scopedSaleItems, db.settings]
  );

  const last7DaysSeries = useMemo(() => stats.dailySeries30.slice(-7), [stats.dailySeries30]);

  return (
    <div className="space-y-6">
      <PrintHeader
        title="Business Overview Report"
        subtitle={
          isAdmin
            ? 'Live stock levels, daily POS turnover, and monthly performance.'
            : `Personal sales summary and live inventory availability for ${currentUser?.name}.`
        }
      />

      {/* Company Brand Banner & Quick Actions Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={db.settings.logoDataUrl || BRAND_BANNER_SRC}
            alt={db.settings.companyName}
            referrerPolicy="no-referrer"
            className="h-14 sm:h-16 w-auto object-contain shrink-0 rounded-lg bg-white"
          />
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-display font-bold text-[#0A2259] truncate">
              {db.settings.companyName}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#EA580C]">
              {BRAND_TAGLINE}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {isAdmin
                ? BRAND_SECTORS
                : `Personal sales summary and live inventory availability for ${currentUser?.name}.`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => triggerPrint(`${db.settings.companyName} - Business Overview`)}
            className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            Print Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('new-sale')}
            className="h-10 px-4 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            Add New Sale
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setActiveRoute('add-stock')}
                className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <PackagePlus className="w-4 h-4 text-slate-600" />
                Add Stock
              </button>
              <button
                type="button"
                onClick={() => setActiveRoute('inventory')}
                className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 text-slate-600" />
                Add Product
              </button>
              <button
                type="button"
                onClick={() => setActiveRoute('report-30')}
                className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 text-slate-600" />
                View Reports
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="h-10 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Clear Dashboard
              </button>
            </>
          )}
        </div>
      </div>

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 print-avoid-break">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Inventory Items</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {stats.totalInventoryItems}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active SKUs in catalog</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Stock Quantity</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {stats.totalStockQuantity.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">Units on hand</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Sales</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {stats.todaySalesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Receipts issued today</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Revenue</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-emerald-700 whitespace-nowrap">
            {formatCurrency(stats.todayRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Collected today</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Monthly Revenue</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-[#0A2259] whitespace-nowrap">
            {formatCurrency(stats.monthlyRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Current month</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Transactions</p>
          <p className="mt-2 text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
            {stats.totalTransactions}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isAdmin ? 'All completed sales' : 'Your completed sales'}
          </p>
        </div>
      </div>

      {/* Charts Row: 30-Day Revenue Trend + Last 7 Days Daily Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print-avoid-break">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                30-Day Revenue Trend
              </h3>
              <p className="text-xs text-slate-500">
                Daily sales performance over the last 30 days
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveRoute('report-30')}
                className="no-print text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Full 30-day report
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.dailySeries30} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    formatCurrency(Number(value), currency),
                    'Revenue',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-display font-bold text-slate-900">
              Daily Sales (Last 7 Days)
            </h3>
            <p className="text-xs text-slate-500">
              Transaction count and daily volume
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7DaysSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => [Number(value), 'Sales Count']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="salesCount" fill="#0f172a" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top-Selling Products + Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top-Selling Products */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Top-Selling Products (30 Days)
              </h3>
              <p className="text-xs text-slate-500">Ranked by recorded revenue</p>
            </div>
          </div>
          {stats.topProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No sales recorded in the last 30 days.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Product</th>
                    <th className="text-right font-medium px-4 py-2.5">Units</th>
                    <th className="text-right font-medium px-5 py-2.5">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.topProducts.map((item) => (
                    <tr key={item.productId} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{item.productName}</div>
                        <div className="text-xs font-mono text-slate-500">{item.sku}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {item.unitsSold}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(item.revenue, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Low Stock & Out of Stock Alerts */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Inventory Stock Alerts
              </h3>
              <p className="text-xs text-slate-500">
                {stats.outOfStockProducts.length} out of stock · {stats.lowStockProducts.length} low stock
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveRoute('add-stock')}
                className="no-print text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Restock items
              </button>
            )}
          </div>

          {stats.outOfStockProducts.length === 0 && stats.lowStockProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All products are above minimum stock levels.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto print-expand">
              {stats.outOfStockProducts.map((p) => (
                <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <PackageX className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {p.sku} · Min: {p.minStockLevel}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
                    Out of stock (0)
                  </span>
                </div>
              ))}
              {stats.lowStockProducts.map((p) => (
                <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {p.sku} · Min: {p.minStockLevel}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-amber-700 font-mono tabular-nums whitespace-nowrap shrink-0">
                    Low ({p.quantity} left)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Sales Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-display font-bold text-slate-900">
              Recent Sales
            </h3>
            <p className="text-xs text-slate-500">Latest completed POS receipts</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveRoute('sales-history')}
            className="no-print text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            View all sales
          </button>
        </div>
        {stats.recentSales.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-500">No sales have been recorded yet.</p>
            <button
              type="button"
              onClick={() => setActiveRoute('new-sale')}
              className="no-print mt-3 h-9 px-4 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              Record First Sale
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left font-medium px-5 py-2.5">Receipt #</th>
                  <th className="text-left font-medium px-4 py-2.5">Date &amp; Time</th>
                  <th className="text-left font-medium px-4 py-2.5">Cashier</th>
                  <th className="text-left font-medium px-4 py-2.5">Payment</th>
                  <th className="text-right font-medium px-4 py-2.5">Total</th>
                  <th className="text-right font-medium px-5 py-2.5 no-print">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recentSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-medium text-slate-900">
                      {sale.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-600 font-mono text-xs">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{sale.cashierName}</td>
                    <td className="px-4 py-3 text-slate-700">{sale.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(sale.totalAmount, currency)}
                    </td>
                    <td className="px-5 py-3 text-right no-print">
                      <button
                        type="button"
                        onClick={() => setActiveReceiptSale(sale)}
                        className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        Receipt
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
        title="Clear all dashboard & business records?"
        description="This will remove all products, stock history, sales, receipts, and expenses from local storage while keeping user accounts and company settings."
        confirmLabel="Clear All Data"
        onConfirm={() => {
          clearBusinessRecords();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
