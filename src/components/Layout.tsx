import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  PackagePlus,
  ShoppingCart,
  History,
  Receipt,
  TrendingUp,
  CalendarRange,
  Wallet,
  Users,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
  CheckCheck,
  AlertTriangle,
  CheckCircle2,
  Info,
  Printer,
  RefreshCw,
  Trash2,
  ChevronRight,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { AppNotification, NavRoute } from '../types/erp';
import { BrandMark } from './BrandMark';
import { NotificationMessageModal } from './NotificationMessageModal';
import { formatDateTime } from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

interface NavItem {
  route: NavRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'inventory', label: 'Inventory', icon: Package },
  { route: 'add-stock', label: 'Add Stock', icon: PackagePlus, adminOnly: true },
  { route: 'new-sale', label: 'New Sale', icon: ShoppingCart },
  { route: 'sales-history', label: 'Sales History', icon: History },
  { route: 'receipts', label: 'Receipts', icon: Receipt },
  { route: 'report-30', label: '30-Day Report', icon: TrendingUp, adminOnly: true },
  { route: 'monthly-revenue', label: 'Monthly Revenue', icon: CalendarRange, adminOnly: true },
  { route: 'expenses', label: 'Expenses', icon: Wallet, adminOnly: true },
  { route: 'users', label: 'Users', icon: Users, adminOnly: true },
  { route: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
];

const ROUTE_TITLES: Record<NavRoute, string> = {
  dashboard: 'Business Overview',
  inventory: 'Inventory Management',
  'add-stock': 'Stock Adjustments & Replenishment',
  'new-sale': 'Point of Sale (New Sale)',
  'sales-history': 'Sales History & Ledger',
  receipts: 'Receipts & Reprints',
  'report-30': '30-Day Sales & Revenue Report',
  'monthly-revenue': 'Monthly Revenue Report',
  expenses: 'Expenses & Profit Tracking',
  users: 'User Accounts & Roles',
  settings: 'Company Settings',
};

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    db,
    currentUser,
    isAdmin,
    activeRoute,
    setActiveRoute,
    logout,
    toasts,
    dismissToast,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    clearNotifications,
    refreshStockNotifications,
  } = useErp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'stock' | 'sales'>('all');
  const [selectedNotification, setSelectedNotification] = useState<AppNotification | null>(null);

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const roleScopedNotifications = React.useMemo(() => {
    if (isAdmin) return db.notifications;
    const mySaleIds = new Set(
      db.sales.filter((s) => s.cashierId === currentUser?.id).map((s) => s.id)
    );
    return db.notifications.filter((n) => {
      if (n.type === 'low_stock' || n.type === 'out_of_stock' || n.type === 'stock_update') {
        return true;
      }
      if (n.type === 'sale') {
        return !n.referenceId || mySaleIds.has(n.referenceId);
      }
      return n.targetRoute === 'dashboard' || n.targetRoute === 'inventory' || !n.targetRoute;
    });
  }, [db.notifications, db.sales, isAdmin, currentUser]);

  const unreadCount = roleScopedNotifications.filter((n) => !n.read).length;

  const filteredNotifications = React.useMemo(() => {
    return roleScopedNotifications.filter((n) => {
      if (notifFilter === 'unread') return !n.read;
      if (notifFilter === 'stock') {
        return n.type === 'low_stock' || n.type === 'out_of_stock' || n.type === 'stock_update';
      }
      if (notifFilter === 'sales') return n.type === 'sale';
      return true;
    });
  }, [roleScopedNotifications, notifFilter]);

  React.useEffect(() => {
    if (!notifOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notifOpen]);

  const handleOpenNotifItem = (n: AppNotification) => {
    markNotificationRead(n.id);
    setSelectedNotification(n);
    setNotifOpen(false);
  };

  const handleNavClick = (route: NavRoute) => {
    setActiveRoute(route);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 print:block print:min-h-0 print:bg-white">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[272px] shrink-0 bg-[#0A2259] text-slate-100 flex flex-col transition-transform duration-200 ease-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#16347A] shrink-0">
          <BrandMark
            companyName={db.settings.companyName}
            logoDataUrl={db.settings.logoDataUrl}
            size="sm"
            tone="light"
          />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#EA580C] text-white'
                    : 'text-slate-200 hover:bg-[#132E6E] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#16347A] shrink-0 space-y-2">
          {currentUser && (
            <div className="px-3 py-2 rounded-lg bg-[#0F2C6E]">
              <p className="text-sm font-medium text-white truncate">{currentUser.name}</p>
              <p className="text-xs text-slate-300 truncate">
                {currentUser.role === 'admin' ? 'Administrator' : 'Sales Staff'} · {currentUser.username}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-red-600/20 hover:text-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col print:block">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-display font-bold text-slate-900 truncate">
                {ROUTE_TITLES[activeRoute]}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Notifications Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notifOpen}
                className={`relative h-10 w-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  notifOpen
                    ? 'border-[#0A2259] bg-slate-100 text-[#0A2259]'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded bg-[#EA580C] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="region"
                    aria-label="Notifications panel"
                    className="absolute right-0 mt-2 w-[340px] sm:w-[410px] z-50 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-[#0A2259]">
                          Notifications
                        </span>
                        <span className="ml-2 text-xs text-slate-500 tabular-nums">
                          {unreadCount} unread
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={refreshStockNotifications}
                          title="Scan inventory for low or out-of-stock items"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0A2259] hover:underline cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Scan Stock
                        </button>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#EA580C] hover:underline cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Mark read
                          </button>
                        )}
                        {roleScopedNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearNotifications}
                            aria-label="Clear all notifications"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Filter Tabs */}
                    <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70">
                      <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'unread', label: 'Unread' },
                            { id: 'stock', label: 'Stock' },
                            { id: 'sales', label: 'Sales' },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setNotifFilter(tab.id)}
                            className={`h-7 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              notifFilter === tab.id
                                ? 'bg-white text-[#0A2259] shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {filteredNotifications.length === 0 ? (
                        <div className="p-6 text-center space-y-2.5">
                          <p className="text-sm text-slate-500">
                            {roleScopedNotifications.length === 0
                              ? 'No notifications yet.'
                              : 'No notifications match this filter.'}
                          </p>
                          <button
                            type="button"
                            onClick={refreshStockNotifications}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0A2259] cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Scan Inventory Alerts
                          </button>
                        </div>
                      ) : (
                        filteredNotifications.slice(0, 25).map((n) => (
                          <div
                            key={n.id}
                            className={`flex items-start gap-2 px-4 py-3 hover:bg-slate-50 transition-colors ${
                              n.read ? 'opacity-75' : 'bg-orange-50/40'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleOpenNotifItem(n)}
                              className="flex-1 min-w-0 text-left flex items-start gap-2.5 cursor-pointer"
                            >
                              {n.type === 'out_of_stock' ? (
                                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                              ) : n.type === 'low_stock' ? (
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              ) : n.type === 'sale' || n.type === 'stock_update' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <Info className="w-4 h-4 text-[#0A2259] shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-900 truncate">
                                    {n.title}
                                  </span>
                                  {!n.read && (
                                    <span className="text-[10px] font-semibold text-[#EA580C] shrink-0">
                                      New
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                                  {n.message}
                                </p>
                                <div className="flex items-center justify-between gap-2 mt-1">
                                  <span className="text-[11px] text-slate-400">
                                    {formatDateTime(n.createdAt)}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0A2259]">
                                    Open message
                                    <ChevronRight className="w-3 h-3" />
                                  </span>
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => dismissNotification(n.id)}
                              aria-label={`Dismiss notification: ${n.title}`}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => triggerPrint(`${db.settings.companyName} - ${ROUTE_TITLES[activeRoute]}`)}
              aria-label="Print current view"
              className="h-10 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Print</span>
            </button>

            {activeRoute !== 'new-sale' && (
              <button
                type="button"
                onClick={() => setActiveRoute('new-sale')}
                className="h-10 px-4 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>New Sale</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Viewport */}
        <main
          data-print-root="page"
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto print:p-0 print:max-w-none"
        >
          {children}
        </main>
      </div>

      {/* Live Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-lg border px-4 py-3 shadow-md bg-white flex items-start justify-between gap-3 ${
                t.tone === 'error'
                  ? 'border-red-200'
                  : t.tone === 'warning'
                  ? 'border-amber-200'
                  : t.tone === 'success'
                  ? 'border-emerald-200'
                  : 'border-slate-200'
              }`}
            >
              <div className="min-w-0">
                <p
                  className={`text-sm font-semibold ${
                    t.tone === 'error'
                      ? 'text-red-800'
                      : t.tone === 'warning'
                      ? 'text-amber-800'
                      : t.tone === 'success'
                      ? 'text-emerald-800'
                      : 'text-slate-900'
                  }`}
                >
                  {t.title}
                </p>
                {t.message && (
                  <p className="text-xs text-slate-600 mt-0.5">{t.message}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
      {/* Notification Message Modal */}
      <NotificationMessageModal
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
      />
    </div>
  );
}
