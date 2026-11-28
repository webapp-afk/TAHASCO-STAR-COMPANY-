import React, { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Info,
  MailOpen,
  PackagePlus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { AppNotification, NavRoute } from '../types/erp';
import { formatCurrency, formatDateTime, getStockStatus } from '../utils/erpLogic';

interface NotificationMessageModalProps {
  notification: AppNotification | null;
  onClose: () => void;
}

const ROUTE_LABELS: Record<NavRoute, string> = {
  dashboard: 'Dashboard',
  inventory: 'Inventory',
  'add-stock': 'Add Stock',
  'new-sale': 'Point of Sale',
  'sales-history': 'Sales History',
  receipts: 'Receipts',
  'report-30': '30-Day Report',
  'monthly-revenue': 'Monthly Revenue',
  expenses: 'Expenses',
  users: 'Users',
  settings: 'Settings',
};

export function NotificationMessageModal({
  notification,
  onClose,
}: NotificationMessageModalProps) {
  const {
    db,
    currentUser,
    isAdmin,
    setActiveRoute,
    setActiveReceiptSale,
    markNotificationRead,
    markNotificationUnread,
    dismissNotification,
    openNotification,
  } = useErp();

  useEffect(() => {
    if (!notification) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notification, onClose]);

  const liveNotification = useMemo(() => {
    if (!notification) return null;
    return db.notifications.find((n) => n.id === notification.id) ?? notification;
  }, [db.notifications, notification]);

  const matchedProduct = useMemo(() => {
    if (!liveNotification || liveNotification.targetRoute === 'settings') return null;
    if (
      liveNotification.type === 'low_stock' ||
      liveNotification.type === 'out_of_stock' ||
      liveNotification.type === 'stock_update'
    ) {
      if (liveNotification.referenceId) {
        const byId = db.products.find((p) => p.id === liveNotification.referenceId);
        if (byId) return byId;
      }
      const haystack = `${liveNotification.title} ${liveNotification.message}`.toLowerCase();
      return (
        db.products.find(
          (p) =>
            haystack.includes(p.sku.toLowerCase()) ||
            haystack.includes(p.name.toLowerCase())
        ) ?? null
      );
    }
    return null;
  }, [db.products, liveNotification]);

  const matchedSale = useMemo(() => {
    if (!liveNotification || liveNotification.type !== 'sale') return null;
    const sale = liveNotification.referenceId
      ? db.sales.find((s) => s.id === liveNotification.referenceId)
      : db.sales.find((s) =>
          `${liveNotification.title} ${liveNotification.message}`.includes(s.receiptNumber)
        );
    if (!sale) return null;
    if (!isAdmin && sale.cashierId !== currentUser?.id) return null;
    return sale;
  }, [db.sales, liveNotification, isAdmin, currentUser]);

  const matchedExpense = useMemo(() => {
    if (!liveNotification || liveNotification.targetRoute !== 'expenses') return null;
    if (!isAdmin) return null;
    return liveNotification.referenceId
      ? db.expenses.find((e) => e.id === liveNotification.referenceId) ?? null
      : null;
  }, [db.expenses, liveNotification, isAdmin]);

  const matchedEmailLog = useMemo(() => {
    if (!liveNotification || !isAdmin || !liveNotification.referenceId) return null;
    return (db.emailAlertLogs ?? []).find((log) => log.id === liveNotification.referenceId) ?? null;
  }, [db.emailAlertLogs, liveNotification, isAdmin]);

  if (!liveNotification) return null;

  const currency = db.settings.currencySymbol;
  const threshold = db.settings.defaultLowStockThreshold;

  const typeMeta =
    liveNotification.type === 'out_of_stock'
      ? {
          label: 'Out of Stock Alert',
          bg: 'bg-red-50 border-red-200 text-red-800',
          icon: <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />,
        }
      : liveNotification.type === 'low_stock'
      ? {
          label: 'Low Stock Warning',
          bg: 'bg-amber-50 border-amber-200 text-amber-800',
          icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
        }
      : liveNotification.type === 'sale'
      ? {
          label: 'Sale Notification',
          bg: 'bg-emerald-50 border-emerald-200 text-emerald-800',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
        }
      : liveNotification.type === 'stock_update'
      ? {
          label: 'Inventory Activity',
          bg: 'bg-blue-50 border-blue-200 text-[#0A2259]',
          icon: <CheckCircle2 className="w-5 h-5 text-[#0A2259] shrink-0" />,
        }
      : {
          label: 'System Notice',
          bg: 'bg-slate-100 border-slate-200 text-slate-800',
          icon: <Info className="w-5 h-5 text-[#0A2259] shrink-0" />,
        };

  const targetRouteLabel = liveNotification.targetRoute
    ? ROUTE_LABELS[liveNotification.targetRoute]
    : 'Related Section';

  const handleGoToDestination = () => {
    openNotification(liveNotification);
    onClose();
  };

  const handleRestockNow = () => {
    markNotificationRead(liveNotification.id);
    setActiveRoute('add-stock');
    onClose();
  };

  const handleViewReceipt = () => {
    if (!matchedSale) return;
    markNotificationRead(liveNotification.id);
    setActiveRoute('sales-history');
    setActiveReceiptSale(matchedSale);
    onClose();
  };

  const handleToggleRead = () => {
    if (liveNotification.read) {
      markNotificationUnread(liveNotification.id);
    } else {
      markNotificationRead(liveNotification.id);
    }
  };

  const handleDismiss = () => {
    dismissNotification(liveNotification.id);
    onClose();
  };

  const productStockStatus = matchedProduct
    ? getStockStatus(matchedProduct, threshold)
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Notification Message: ${liveNotification.title}`}
      className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 max-w-lg w-full shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50">
          <div className="flex items-start gap-3 min-w-0">
            <div className="mt-0.5">{typeMeta.icon}</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-[#0A2259]">{typeMeta.label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{formatDateTime(liveNotification.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span className={liveNotification.read ? 'text-slate-500' : 'font-semibold text-[#EA580C]'}>
                  {liveNotification.read ? 'Read' : 'Unread'}
                </span>
              </div>
              <h3 className="mt-1 text-base font-display font-bold text-slate-900">
                {liveNotification.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notification message"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className={`rounded-lg border px-4 py-3 text-sm leading-relaxed ${typeMeta.bg}`}>
            {liveNotification.message}
          </div>

          {matchedProduct && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-sm">
              <p className="text-xs font-semibold text-slate-500">
                Live Inventory Status
              </p>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{matchedProduct.name}</p>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">
                    SKU: {matchedProduct.sku}
                    {matchedProduct.supplier ? ` · ${matchedProduct.supplier}` : ''}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    productStockStatus === 'out_of_stock'
                      ? 'text-red-700'
                      : productStockStatus === 'low_stock'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {productStockStatus === 'out_of_stock'
                    ? 'Out of Stock'
                    : productStockStatus === 'low_stock'
                    ? 'Low Stock'
                    : 'In Stock'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">On Hand</span>
                  <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                    {matchedProduct.quantity} units
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Min Level</span>
                  <span className="font-mono font-semibold text-slate-700 text-sm tabular-nums">
                    {matchedProduct.minStockLevel} units
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Selling Price</span>
                  <span className="font-mono font-semibold text-slate-700 text-sm tabular-nums">
                    {formatCurrency(matchedProduct.sellingPrice, currency)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {matchedSale && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
              <p className="font-semibold text-slate-500">Transaction Summary</p>
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Receipt</span>
                  <span className="font-mono font-bold text-slate-900">
                    {matchedSale.receiptNumber}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Total Paid</span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    {formatCurrency(matchedSale.totalAmount, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Cashier</span>
                  <span className="font-medium text-slate-800">{matchedSale.cashierName}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Method / Customer</span>
                  <span className="font-medium text-slate-800">
                    {matchedSale.paymentMethod}
                    {matchedSale.customerName ? ` · ${matchedSale.customerName}` : ''}
                  </span>
                </div>
              </div>
            </div>
          )}

          {matchedExpense && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-sm">
              <p className="text-xs font-semibold text-slate-500">Expense Details</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{matchedExpense.name}</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatCurrency(matchedExpense.amount, currency)}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {matchedExpense.category} · {matchedExpense.date}
              </p>
            </div>
          )}

          {matchedEmailLog && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-500">Summary Email Dispatch Details</p>
                <span
                  className={`font-semibold px-2 py-0.5 rounded border ${
                    matchedEmailLog.deliveryMode === 'smtp_sent'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : matchedEmailLog.deliveryMode === 'outbox_logged'
                      ? 'bg-blue-50 border-blue-200 text-[#0A2259]'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {matchedEmailLog.deliveryMode === 'smtp_sent'
                    ? 'Sent via SMTP'
                    : matchedEmailLog.deliveryMode === 'outbox_logged'
                    ? 'Outbox Logged'
                    : 'Delivery Failed'}
                </span>
              </div>
              <p className="text-slate-700">
                <span className="text-slate-500">Recipient:</span>{' '}
                <strong className="text-slate-900">{matchedEmailLog.recipientEmail}</strong>
              </p>
              <p className="text-slate-700">
                <span className="text-slate-500">Subject:</span> {matchedEmailLog.subject}
              </p>
              <pre className="max-h-40 overflow-y-auto rounded border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-700 whitespace-pre-wrap">
                {matchedEmailLog.bodyText}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleRead}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MailOpen className="w-3.5 h-3.5" />
              {liveNotification.read ? 'Mark Unread' : 'Mark Read'}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="h-9 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Dismiss
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {matchedSale ? (
              <button
                type="button"
                onClick={handleViewReceipt}
                className="h-9 px-3.5 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                View Receipt
              </button>
            ) : matchedProduct && isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={handleGoToDestination}
                  className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View in Inventory
                </button>
                <button
                  type="button"
                  onClick={handleRestockNow}
                  className="h-9 px-3.5 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Restock Item
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleGoToDestination}
                className="h-9 px-3.5 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open {targetRouteLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
