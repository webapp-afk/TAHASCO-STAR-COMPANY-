import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AppNotification,
  Category,
  CompanySettings,
  EmailAlertLog,
  EmailDeliveryMode,
  ErpDatabase,
  Expense,
  NavRoute,
  PasswordResetToken,
  PaymentMethod,
  Product,
  Sale,
  User,
  UserRole,
} from '../types/erp';
import {
  applyStockAdjustment,
  clearUsersSafely,
  consumePasswordResetToken,
  createPasswordResetToken,
  executeSaleTransaction,
  generateId,
  getStockStatus,
  hashPassword,
  verifyPassword,
  type CartLineInput,
} from '../utils/erpLogic';
import {
  collectLowStockAlertItems,
  formatLowStockSummaryText,
  resolveAdminAlertEmail,
  shouldTriggerAutomatedLowStockEmail,
  type LowStockAlertItem,
} from '../utils/lowStockEmailService';
import {
  clearSession,
  createBlankDatabase,
  loadDatabase,
  loadSession,
  resetToDemoDatabase,
  saveDatabase,
  saveSession,
} from '../services/storageService';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface ProductInput {
  name: string;
  sku: string;
  categoryId: string;
  description?: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  minStockLevel: number;
  supplier?: string;
  imageUrl?: string;
}

export interface UserInput {
  name: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
  active: boolean;
}

export interface ExpenseInput {
  name: string;
  category: string;
  amount: number;
  date: string;
  notes?: string;
}

interface ErpContextValue {
  db: ErpDatabase;
  currentUser: User | null;
  isAdmin: boolean;
  activeRoute: NavRoute;
  setActiveRoute: (route: NavRoute) => void;
  activeReceiptSale: Sale | null;
  setActiveReceiptSale: (sale: Sale | null) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;

  // Auth
  login: (identifier: string, password: string, rememberMe: boolean) => { ok: true } | { ok: false; error: string };
  logout: () => void;
  requestPasswordReset: (email: string) => { ok: true; token: PasswordResetToken; user: User } | { ok: false; error: string };
  completePasswordReset: (token: string, newPassword: string) => { ok: true } | { ok: false; error: string };

  // Inventory & Categories
  addProduct: (input: ProductInput) => { ok: true; product: Product } | { ok: false; error: string };
  updateProduct: (id: string, input: Omit<ProductInput, 'quantity'>) => { ok: true } | { ok: false; error: string };
  deleteProduct: (id: string) => { ok: true } | { ok: false; error: string };
  adjustStock: (
    productId: string,
    type: 'restock' | 'reduction' | 'adjustment',
    quantity: number,
    reason: string
  ) => { ok: true } | { ok: false; error: string };
  addCategory: (name: string, description?: string) => { ok: true; category: Category } | { ok: false; error: string };

  // Sales / POS
  completeSale: (input: {
    cart: CartLineInput[];
    discountAmount: number;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
    idempotencyKey: string;
  }) => { ok: true; sale: Sale } | { ok: false; error: string };

  // Expenses
  addExpense: (input: ExpenseInput) => { ok: true } | { ok: false; error: string };
  deleteExpense: (id: string) => void;

  // Users (Admin only)
  createUser: (input: UserInput) => { ok: true } | { ok: false; error: string };
  updateUser: (
    id: string,
    updates: { name: string; username: string; email: string; role: UserRole; active: boolean; newPassword?: string }
  ) => { ok: true } | { ok: false; error: string };

  // Settings & Data Management
  updateSettings: (settings: CompanySettings) => void;
  markNotificationRead: (id: string) => void;
  markNotificationUnread: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
  refreshStockNotifications: () => number;
  openNotification: (notification: AppNotification) => void;
  sendManualLowStockSummary: () => Promise<{ ok: boolean; message: string }>;
  clearEmailAlertLogs: () => void;
  importDatabaseJson: (jsonText: string) => { ok: true } | { ok: false; error: string };
  resetDemoData: () => void;
  clearBusinessRecords: () => void;
  clearInventory: () => void;
  clearStockHistory: () => void;
  clearSalesAndReceipts: () => void;
  clearExpenses: () => void;
  clearUsersKeepCurrent: () => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<ErpDatabase>(() => loadDatabase());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const sess = loadSession();
    return sess ? sess.userId : null;
  });
  const [activeRoute, setActiveRouteState] = useState<NavRoute>('dashboard');
  const [activeReceiptSale, setActiveReceiptSale] = useState<Sale | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const commitDb = useCallback((updater: (prev: ErpDatabase) => ErpDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      saveDatabase(next);
      return next;
    });
  }, []);

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    const found = db.users.find((u) => u.id === currentUserId && u.active);
    return found ?? null;
  }, [db.users, currentUserId]);

  const isAdmin = currentUser?.role === 'admin';

  // Ensure unauthorized session or inactive user falls back cleanly
  useEffect(() => {
    if (currentUserId && !currentUser) {
      clearSession();
      setCurrentUserId(null);
    }
  }, [currentUserId, currentUser]);

  const setActiveRoute = useCallback((route: NavRoute) => {
    setActiveRouteState(route);
  }, []);

  const login = useCallback(
    (identifier: string, password: string, rememberMe: boolean): { ok: true } | { ok: false; error: string } => {
      const cleanId = identifier.trim().toLowerCase();
      if (!cleanId || !password) {
        return { ok: false, error: 'Enter both your email/username and password.' };
      }
      const user = db.users.find(
        (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
      );
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return { ok: false, error: 'Invalid email/username or password.' };
      }
      if (!user.active) {
        return { ok: false, error: 'This account has been deactivated. Contact an administrator.' };
      }

      const loginTime = new Date().toISOString();
      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === user.id ? { ...u, lastLoginAt: loginTime } : u)),
      }));
      saveSession({ userId: user.id, rememberMe, loggedInAt: loginTime });
      setCurrentUserId(user.id);
      setActiveRouteState('dashboard');
      pushToast({
        tone: 'success',
        title: `Welcome back, ${user.name}`,
        message: user.role === 'admin' ? 'Administrator access active.' : 'Sales terminal ready.',
      });
      return { ok: true };
    },
    [db.users, commitDb, pushToast]
  );

  const logout = useCallback(() => {
    clearSession();
    setCurrentUserId(null);
    setActiveReceiptSale(null);
    setActiveRouteState('dashboard');
  }, []);

  const requestPasswordReset = useCallback(
    (email: string): { ok: true; token: PasswordResetToken; user: User } | { ok: false; error: string } => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) {
        return { ok: false, error: 'Enter your registered email address.' };
      }
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!user) {
        return { ok: false, error: 'No account found with that email address.' };
      }
      if (!user.active) {
        return { ok: false, error: 'This account is inactive. Contact your administrator.' };
      }
      const tokenRecord = createPasswordResetToken(user, new Date(), 30);
      commitDb((prev) => ({
        ...prev,
        passwordResetTokens: [tokenRecord, ...prev.passwordResetTokens],
      }));
      return { ok: true, token: tokenRecord, user };
    },
    [db.users, commitDb]
  );

  const completePasswordReset = useCallback(
    (token: string, newPassword: string): { ok: true } | { ok: false; error: string } => {
      const res = consumePasswordResetToken(db.passwordResetTokens, db.users, token, newPassword);
      if (res.ok === false) {
        return { ok: false, error: res.error };
      }
      commitDb((prev) => ({
        ...prev,
        users: res.users,
        passwordResetTokens: res.tokens,
        notifications: [
          {
            id: generateId('notif'),
            type: 'system',
            title: 'Password Updated',
            message: `Password reset completed for ${res.user.email}.`,
            createdAt: new Date().toISOString(),
            read: false,
          },
          ...prev.notifications,
        ],
      }));
      return { ok: true };
    },
    [db.passwordResetTokens, db.users, commitDb]
  );

  const buildStockNotifications = (
    productsToCheck: Product[],
    threshold: number
  ): AppNotification[] => {
    const out: AppNotification[] = [];
    for (const p of productsToCheck) {
      const status = getStockStatus(p, threshold);
      if (status === 'out_of_stock') {
        out.push({
          id: generateId('notif'),
          type: 'out_of_stock',
          title: 'Out of Stock Alert',
          message: `${p.name} (${p.sku}) is now out of stock (0 remaining).`,
          createdAt: new Date().toISOString(),
          read: false,
          targetRoute: 'inventory',
          referenceId: p.id,
        });
      } else if (status === 'low_stock') {
        out.push({
          id: generateId('notif'),
          type: 'low_stock',
          title: 'Low Stock Alert',
          message: `${p.name} (${p.sku}) is low on stock (${p.quantity} remaining).`,
          createdAt: new Date().toISOString(),
          read: false,
          targetRoute: 'inventory',
          referenceId: p.id,
        });
      }
    }
    return out;
  };

  const dispatchLowStockSummaryEmail = useCallback(
    async (params: {
      items: LowStockAlertItem[];
      settingsSnapshot: CompanySettings;
      triggerReason: string;
      signatureToPersist?: string;
    }): Promise<{ ok: boolean; deliveryMode: EmailDeliveryMode; message: string }> => {
      const { items, settingsSnapshot, triggerReason, signatureToPersist } = params;
      if (items.length === 0) {
        return { ok: false, deliveryMode: 'failed', message: 'All products are currently above minimum stock levels.' };
      }

      const fallbackAdmin = db.users.find((u) => u.role === 'admin' && u.active)?.email;
      const recipientEmail = resolveAdminAlertEmail(settingsSnapshot, fallbackAdmin);
      if (!recipientEmail) {
        return {
          ok: false,
          deliveryMode: 'failed',
          message: 'Configure a valid Administrator Alert Email in Settings first.',
        };
      }

      const generatedAt = new Date().toISOString();
      const fallbackText = formatLowStockSummaryText({
        companyName: settingsSnapshot.companyName,
        triggerReason,
        items,
        generatedAt,
      });
      const fallbackSubject = `[${settingsSnapshot.companyName}] Stock Alert Summary: ${items.length} item${
        items.length === 1 ? '' : 's'
      } below minimum threshold`;

      let deliveryMode: EmailDeliveryMode = 'outbox_logged';
      let subject = fallbackSubject;
      let bodyText = fallbackText;
      let resolvedRecipient = recipientEmail;
      let errorMessage: string | undefined;

      try {
        const response = await fetch('/api/alerts/low-stock-summary', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'tahasco-erp',
          },
          body: JSON.stringify({
            recipientEmail,
            companyName: settingsSnapshot.companyName,
            currencySymbol: settingsSnapshot.currencySymbol,
            triggerReason,
            generatedAt,
            items: items.map((item) => ({
              sku: item.sku,
              name: item.name,
              quantity: item.quantity,
              minStockLevel: item.minStockLevel,
              supplier: item.supplier,
              sellingPrice: item.sellingPrice,
              status: item.status,
            })),
          }),
        });

        const data = (await response.json()) as {
          ok?: boolean;
          deliveryMode?: EmailDeliveryMode;
          recipientEmail?: string;
          subject?: string;
          text?: string;
          error?: string;
          errorMessage?: string;
        };

        if (!response.ok) {
          deliveryMode = 'failed';
          errorMessage = data.error || `Server rejected request (${response.status}).`;
        } else {
          deliveryMode = data.deliveryMode ?? (data.ok ? 'outbox_logged' : 'failed');
          subject = data.subject || fallbackSubject;
          bodyText = data.text || fallbackText;
          resolvedRecipient = data.recipientEmail || recipientEmail;
          errorMessage = data.errorMessage;
        }
      } catch (err) {
        deliveryMode = 'failed';
        errorMessage = err instanceof Error ? err.message : 'Unable to reach email alert service.';
      }

      const logEntry: EmailAlertLog = {
        id: generateId('email'),
        recipientEmail: resolvedRecipient,
        subject,
        bodyText,
        triggerReason,
        itemCount: items.length,
        skus: items.map((i) => i.sku),
        deliveryMode,
        errorMessage,
        createdAt: generatedAt,
      };

      const statusText =
        deliveryMode === 'smtp_sent'
          ? `Summary email sent to ${resolvedRecipient} (${items.length} item${items.length === 1 ? '' : 's'} flagged).`
          : deliveryMode === 'outbox_logged'
          ? `Summary email prepared for ${resolvedRecipient} (${items.length} item${items.length === 1 ? '' : 's'} below threshold). Configure SMTP env variables to dispatch externally.`
          : `Failed to deliver low-stock email to ${resolvedRecipient}: ${errorMessage || 'Unknown error'}.`;

      const alertNotif: AppNotification = {
        id: generateId('notif'),
        type: deliveryMode === 'failed' ? 'system' : 'low_stock',
        title:
          deliveryMode === 'smtp_sent'
            ? 'Admin Low-Stock Email Sent'
            : deliveryMode === 'outbox_logged'
            ? 'Low-Stock Summary Email Logged'
            : 'Low-Stock Email Delivery Issue',
        message: statusText,
        createdAt: generatedAt,
        read: false,
        targetRoute: 'settings',
        referenceId: logEntry.id,
      };

      commitDb((prev) => ({
        ...prev,
        settings: signatureToPersist
          ? { ...prev.settings, lastLowStockEmailSignature: signatureToPersist }
          : prev.settings,
        emailAlertLogs: [logEntry, ...(prev.emailAlertLogs ?? [])].slice(0, 50),
        notifications: [alertNotif, ...prev.notifications].slice(0, 60),
      }));

      pushToast({
        tone: deliveryMode === 'smtp_sent' ? 'success' : deliveryMode === 'outbox_logged' ? 'info' : 'warning',
        title:
          deliveryMode === 'smtp_sent'
            ? 'Administrator alert email sent'
            : deliveryMode === 'outbox_logged'
            ? 'Low-stock summary email logged'
            : 'Email alert dispatch failed',
        message: statusText,
      });

      return { ok: deliveryMode !== 'failed', deliveryMode, message: statusText };
    },
    [db.users, commitDb, pushToast]
  );

  const triggerAutomatedLowStockCheck = useCallback(
    (params: {
      prevProducts: Product[];
      nextProducts: Product[];
      prevSettings: CompanySettings;
      nextSettings: CompanySettings;
      triggerKind: 'inventory_change' | 'settings_update';
      triggerReason: string;
    }) => {
      const check = shouldTriggerAutomatedLowStockEmail(params);
      if (!check.shouldSend) return;

      const reasonWithSkus =
        check.newlyFlaggedSkus.length > 0
          ? `${params.triggerReason} (Newly flagged: ${check.newlyFlaggedSkus.join(', ')})`
          : params.triggerReason;

      commitDb((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          lastLowStockEmailSignature: check.signature,
        },
      }));

      void dispatchLowStockSummaryEmail({
        items: check.items,
        settingsSnapshot: params.nextSettings,
        triggerReason: reasonWithSkus,
        signatureToPersist: check.signature,
      });
    },
    [commitDb, dispatchLowStockSummaryEmail]
  );

  const addProduct = useCallback(
    (input: ProductInput): { ok: true; product: Product } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can add products.' };
      const name = input.name.trim();
      const sku = input.sku.trim().toUpperCase();
      if (!name || !sku) {
        return { ok: false, error: 'Product name and SKU are required.' };
      }
      if (db.products.some((p) => p.sku.toLowerCase() === sku.toLowerCase())) {
        return { ok: false, error: `SKU "${sku}" already exists in inventory.` };
      }
      if (input.costPrice < 0 || input.sellingPrice <= 0) {
        return { ok: false, error: 'Selling price must be greater than 0 and cost price cannot be negative.' };
      }
      if (!Number.isInteger(input.quantity) || input.quantity < 0) {
        return { ok: false, error: 'Initial quantity must be a whole number of 0 or greater.' };
      }
      if (!Number.isInteger(input.minStockLevel) || input.minStockLevel < 0) {
        return { ok: false, error: 'Minimum stock level must be 0 or greater.' };
      }

      const nowIso = new Date().toISOString();
      const product: Product = {
        id: generateId('prod'),
        sku,
        name,
        categoryId: input.categoryId,
        description: input.description?.trim() || undefined,
        costPrice: input.costPrice,
        sellingPrice: input.sellingPrice,
        quantity: input.quantity,
        minStockLevel: input.minStockLevel,
        supplier: input.supplier?.trim() || undefined,
        imageUrl: input.imageUrl?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const initTx = {
        id: generateId('invtx'),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: 'initial' as const,
        quantityDelta: product.quantity,
        previousQty: 0,
        newQty: product.quantity,
        reason: 'Product created with opening stock',
        userId: currentUser?.id ?? 'system',
        userName: currentUser?.name ?? 'System',
        createdAt: nowIso,
      };

      const alerts = buildStockNotifications([product], db.settings.defaultLowStockThreshold);

      const productNotif: AppNotification = {
        id: generateId('notif'),
        type: 'stock_update',
        title: 'Product Added',
        message: `${product.name} (${product.sku}) added with ${product.quantity} units.`,
        createdAt: nowIso,
        read: false,
        targetRoute: 'inventory',
        referenceId: product.id,
      };

      const nextProducts = [product, ...db.products];
      commitDb((prev) => ({
        ...prev,
        products: [product, ...prev.products],
        inventoryTransactions: [initTx, ...prev.inventoryTransactions],
        notifications: [
          ...alerts,
          productNotif,
          ...prev.notifications,
        ].slice(0, 60),
      }));

      triggerAutomatedLowStockCheck({
        prevProducts: db.products,
        nextProducts,
        prevSettings: db.settings,
        nextSettings: db.settings,
        triggerKind: 'inventory_change',
        triggerReason: `New product ${product.name} (${product.sku}) added below minimum stock level`,
      });

      pushToast({ tone: 'success', title: 'Product created', message: `${product.name} added to inventory.` });
      return { ok: true, product };
    },
    [isAdmin, db.products, db.settings, currentUser, commitDb, triggerAutomatedLowStockCheck, pushToast]
  );

  const updateProduct = useCallback(
    (id: string, input: Omit<ProductInput, 'quantity'>): { ok: true } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can edit products.' };
      const existing = db.products.find((p) => p.id === id);
      if (!existing) return { ok: false, error: 'Product not found.' };
      const name = input.name.trim();
      const sku = input.sku.trim().toUpperCase();
      if (!name || !sku) return { ok: false, error: 'Product name and SKU are required.' };
      if (db.products.some((p) => p.id !== id && p.sku.toLowerCase() === sku.toLowerCase())) {
        return { ok: false, error: `SKU "${sku}" is already used by another product.` };
      }
      if (input.costPrice < 0 || input.sellingPrice <= 0) {
        return { ok: false, error: 'Selling price must be positive and cost cannot be negative.' };
      }

      const updatedAt = new Date().toISOString();
      const updated: Product = {
        ...existing,
        name,
        sku,
        categoryId: input.categoryId,
        description: input.description?.trim() || undefined,
        costPrice: input.costPrice,
        sellingPrice: input.sellingPrice,
        minStockLevel: input.minStockLevel,
        supplier: input.supplier?.trim() || undefined,
        imageUrl: input.imageUrl?.trim() || undefined,
        updatedAt,
      };

      const alerts = buildStockNotifications([updated], db.settings.defaultLowStockThreshold);
      const editNotif: AppNotification = {
        id: generateId('notif'),
        type: 'stock_update',
        title: 'Product Updated',
        message: `${updated.name} (${updated.sku}) details saved.`,
        createdAt: updatedAt,
        read: false,
        targetRoute: 'inventory',
        referenceId: updated.id,
      };

      const nextProducts = db.products.map((p) => (p.id === id ? updated : p));
      commitDb((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? updated : p)),
        notifications: [...alerts, editNotif, ...prev.notifications].slice(0, 60),
      }));

      triggerAutomatedLowStockCheck({
        prevProducts: db.products,
        nextProducts,
        prevSettings: db.settings,
        nextSettings: db.settings,
        triggerKind: 'inventory_change',
        triggerReason: `Product threshold updated for ${updated.name} (${updated.sku})`,
      });

      pushToast({ tone: 'success', title: 'Product updated', message: `${updated.name} saved.` });
      return { ok: true };
    },
    [isAdmin, db.products, db.settings, commitDb, triggerAutomatedLowStockCheck, pushToast]
  );

  const deleteProduct = useCallback(
    (id: string): { ok: true } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can delete products.' };
      const existing = db.products.find((p) => p.id === id);
      if (!existing) return { ok: false, error: 'Product not found.' };

      commitDb((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      pushToast({ tone: 'info', title: 'Product removed', message: `${existing.name} deleted from catalog.` });
      return { ok: true };
    },
    [isAdmin, db.products, commitDb, pushToast]
  );

  const adjustStock = useCallback(
    (
      productId: string,
      type: 'restock' | 'reduction' | 'adjustment',
      quantity: number,
      reason: string
    ): { ok: true } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can adjust inventory stock.' };
      if (!currentUser) return { ok: false, error: 'Authentication required.' };

      const result = applyStockAdjustment(db.products, db.inventoryTransactions, {
        productId,
        type,
        quantity,
        reason,
        userId: currentUser.id,
        userName: currentUser.name,
      });

      if (result.ok === false) {
        return { ok: false, error: result.error };
      }

      const alerts = buildStockNotifications([result.product], db.settings.defaultLowStockThreshold);
      const stockNotif: AppNotification = {
        id: generateId('notif'),
        type: 'stock_update',
        title: type === 'reduction' ? 'Stock Reduced' : 'Stock Replenished',
        message: `${result.product.name} updated from ${result.transaction.previousQty} to ${result.transaction.newQty} units.`,
        createdAt: result.transaction.createdAt,
        read: false,
        targetRoute: 'add-stock',
        referenceId: result.product.id,
      };

      commitDb((prev) => ({
        ...prev,
        products: result.products,
        inventoryTransactions: result.transactions,
        notifications: [...alerts, stockNotif, ...prev.notifications].slice(0, 60),
      }));

      triggerAutomatedLowStockCheck({
        prevProducts: db.products,
        nextProducts: result.products,
        prevSettings: db.settings,
        nextSettings: db.settings,
        triggerKind: 'inventory_change',
        triggerReason: `Stock ${type} for ${result.product.name} (${result.transaction.previousQty} -> ${result.transaction.newQty})`,
      });

      pushToast({
        tone: 'success',
        title: 'Stock updated immediately',
        message: `${result.product.name}: ${result.transaction.newQty} units now in stock.`,
      });
      return { ok: true };
    },
    [isAdmin, currentUser, db.products, db.inventoryTransactions, db.settings, commitDb, triggerAutomatedLowStockCheck, pushToast]
  );

  const addCategory = useCallback(
    (name: string, description?: string): { ok: true; category: Category } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can manage categories.' };
      const clean = name.trim();
      if (!clean) return { ok: false, error: 'Category name is required.' };
      if (db.categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: 'That category already exists.' };
      }
      const category: Category = {
        id: generateId('cat'),
        name: clean,
        description: description?.trim() || undefined,
      };
      commitDb((prev) => ({
        ...prev,
        categories: [...prev.categories, category],
      }));
      pushToast({ tone: 'success', title: 'Category created', message: clean });
      return { ok: true, category };
    },
    [isAdmin, db.categories, commitDb, pushToast]
  );

  const completeSale = useCallback(
    (input: {
      cart: CartLineInput[];
      discountAmount: number;
      amountPaid: number;
      paymentMethod: PaymentMethod;
      customerName?: string;
      customerPhone?: string;
      notes?: string;
      idempotencyKey: string;
    }): { ok: true; sale: Sale } | { ok: false; error: string } => {
      if (!currentUser) return { ok: false, error: 'You must be signed in to record a sale.' };

      const result = executeSaleTransaction(
        {
          products: db.products,
          sales: db.sales,
          saleItems: db.saleItems,
          inventoryTransactions: db.inventoryTransactions,
        },
        {
          ...input,
          cashierId: currentUser.id,
          cashierName: currentUser.name,
        }
      );

      if (result.ok === false) {
        return { ok: false, error: result.error };
      }

      const soldIds = new Set(result.items.map((i) => i.productId));
      const touchedProducts = result.products.filter((p) => soldIds.has(p.id));
      const stockAlerts = buildStockNotifications(touchedProducts, db.settings.defaultLowStockThreshold);

      const saleNotif: AppNotification = {
        id: generateId('notif'),
        type: 'sale',
        title: `Sale Completed (${result.sale.receiptNumber})`,
        message: `${db.settings.currencySymbol} ${result.sale.totalAmount.toFixed(2)} via ${result.sale.paymentMethod}.`,
        createdAt: result.sale.createdAt,
        read: false,
        targetRoute: 'sales-history',
        referenceId: result.sale.id,
      };

      commitDb((prev) => ({
        ...prev,
        products: result.products,
        sales: result.sales,
        saleItems: result.saleItems,
        inventoryTransactions: result.inventoryTransactions,
        notifications: [...stockAlerts, saleNotif, ...prev.notifications].slice(0, 60),
      }));

      triggerAutomatedLowStockCheck({
        prevProducts: db.products,
        nextProducts: result.products,
        prevSettings: db.settings,
        nextSettings: db.settings,
        triggerKind: 'inventory_change',
        triggerReason: `POS sale ${result.sale.receiptNumber} reduced inventory`,
      });

      setActiveReceiptSale(result.sale);
      pushToast({
        tone: 'success',
        title: 'Sale completed & inventory updated',
        message: `Receipt ${result.sale.receiptNumber} generated.`,
      });
      return { ok: true, sale: result.sale };
    },
    [
      currentUser,
      db.products,
      db.sales,
      db.saleItems,
      db.inventoryTransactions,
      db.settings,
      commitDb,
      triggerAutomatedLowStockCheck,
      pushToast,
    ]
  );

  const addExpense = useCallback(
    (input: ExpenseInput): { ok: true } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can record business expenses.' };
      if (!currentUser) return { ok: false, error: 'Authentication required.' };
      const name = input.name.trim();
      const category = input.category.trim();
      if (!name || !category) return { ok: false, error: 'Expense name and category are required.' };
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'Amount must be greater than zero.' };
      }
      if (!input.date) return { ok: false, error: 'Expense date is required.' };

      const expense: Expense = {
        id: generateId('exp'),
        name,
        category,
        amount: input.amount,
        date: input.date,
        notes: input.notes?.trim() || undefined,
        recordedById: currentUser.id,
        recordedByName: currentUser.name,
        createdAt: new Date().toISOString(),
      };

      const expenseNotif: AppNotification = {
        id: generateId('notif'),
        type: 'system',
        title: 'Expense Logged',
        message: `${name} (${category}) — ${db.settings.currencySymbol} ${input.amount.toFixed(2)}.`,
        createdAt: expense.createdAt,
        read: false,
        targetRoute: 'expenses',
        referenceId: expense.id,
      };

      commitDb((prev) => ({
        ...prev,
        expenses: [expense, ...prev.expenses],
        notifications: [expenseNotif, ...prev.notifications].slice(0, 60),
      }));
      pushToast({ tone: 'success', title: 'Expense recorded', message: `${name} saved.` });
      return { ok: true };
    },
    [isAdmin, currentUser, db.settings.currencySymbol, commitDb, pushToast]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      if (!isAdmin) return;
      commitDb((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
      pushToast({ tone: 'info', title: 'Expense deleted' });
    },
    [isAdmin, commitDb, pushToast]
  );

  const createUser = useCallback(
    (input: UserInput): { ok: true } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can add users.' };
      const name = input.name.trim();
      const username = input.username.trim().toLowerCase();
      const email = input.email.trim().toLowerCase();
      if (!name || !username || !email) {
        return { ok: false, error: 'Full name, username, and email are required.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      if (db.users.some((u) => u.username.toLowerCase() === username)) {
        return { ok: false, error: 'This username is already taken.' };
      }

      const user: User = {
        id: generateId('usr'),
        name,
        username,
        email,
        passwordHash: hashPassword(input.password),
        role: input.role,
        active: input.active,
        createdAt: new Date().toISOString(),
      };

      const userNotif: AppNotification = {
        id: generateId('notif'),
        type: 'system',
        title: 'Staff Account Created',
        message: `${name} added as ${user.role === 'admin' ? 'Administrator' : 'Sales Staff'}.`,
        createdAt: user.createdAt,
        read: false,
        targetRoute: 'users',
        referenceId: user.id,
      };

      commitDb((prev) => ({
        ...prev,
        users: [...prev.users, user],
        notifications: [userNotif, ...prev.notifications].slice(0, 60),
      }));
      pushToast({ tone: 'success', title: 'User created', message: `${name} (${user.role === 'admin' ? 'Admin' : 'Sales Staff'}) added.` });
      return { ok: true };
    },
    [isAdmin, db.users, commitDb, pushToast]
  );

  const updateUser = useCallback(
    (
      id: string,
      updates: { name: string; username: string; email: string; role: UserRole; active: boolean; newPassword?: string }
    ): { ok: true } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can edit user accounts.' };
      const target = db.users.find((u) => u.id === id);
      if (!target) return { ok: false, error: 'User not found.' };
      const email = updates.email.trim().toLowerCase();
      const username = updates.username.trim().toLowerCase();
      if (!updates.name.trim() || !username || !email) {
        return { ok: false, error: 'Name, username, and email are required.' };
      }
      if (db.users.some((u) => u.id !== id && u.email.toLowerCase() === email)) {
        return { ok: false, error: 'Email is already in use by another account.' };
      }
      if (db.users.some((u) => u.id !== id && u.username.toLowerCase() === username)) {
        return { ok: false, error: 'Username is already in use by another account.' };
      }
      if (updates.newPassword && updates.newPassword.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      // Prevent disabling or demoting the last active admin
      const activeAdmins = db.users.filter((u) => u.role === 'admin' && u.active);
      if (
        target.role === 'admin' &&
        activeAdmins.length === 1 &&
        activeAdmins[0].id === target.id &&
        (updates.role !== 'admin' || !updates.active)
      ) {
        return { ok: false, error: 'Cannot deactivate or demote the only active administrator.' };
      }

      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === id
            ? {
                ...u,
                name: updates.name.trim(),
                username,
                email,
                role: updates.role,
                active: updates.active,
                passwordHash: updates.newPassword ? hashPassword(updates.newPassword) : u.passwordHash,
              }
            : u
        ),
      }));
      pushToast({ tone: 'success', title: 'User account updated' });
      return { ok: true };
    },
    [isAdmin, db.users, commitDb, pushToast]
  );

  const updateSettings = useCallback(
    (settings: CompanySettings) => {
      if (!isAdmin) return;
      const prevSettings = db.settings;
      const alerts = buildStockNotifications(db.products, settings.defaultLowStockThreshold);
      const settingsNotif: AppNotification = {
        id: generateId('notif'),
        type: 'system',
        title: 'Company Settings Updated',
        message: 'Company profile and low-stock alert threshold saved.',
        createdAt: new Date().toISOString(),
        read: false,
        targetRoute: 'settings',
      };
      commitDb((prev) => ({
        ...prev,
        settings,
        notifications: [...alerts, settingsNotif, ...prev.notifications].slice(0, 60),
      }));

      triggerAutomatedLowStockCheck({
        prevProducts: db.products,
        nextProducts: db.products,
        prevSettings,
        nextSettings: settings,
        triggerKind: 'settings_update',
        triggerReason: 'Low-stock alert settings updated by administrator',
      });

      pushToast({ tone: 'success', title: 'Company settings saved' });
    },
    [isAdmin, db.products, db.settings, commitDb, triggerAutomatedLowStockCheck, pushToast]
  );

  const sendManualLowStockSummary = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!isAdmin) return { ok: false, message: 'Only administrators can send summary emails.' };
    const items = collectLowStockAlertItems(db.products, db.settings.defaultLowStockThreshold);
    const res = await dispatchLowStockSummaryEmail({
      items,
      settingsSnapshot: db.settings,
      triggerReason: `Manual low-stock summary requested by ${currentUser?.name ?? 'Administrator'}`,
    });
    return { ok: res.ok, message: res.message };
  }, [isAdmin, db.products, db.settings, currentUser, dispatchLowStockSummaryEmail]);

  const clearEmailAlertLogs = useCallback(() => {
    if (!isAdmin) return;
    commitDb((prev) => ({
      ...prev,
      emailAlertLogs: [],
    }));
    pushToast({ tone: 'info', title: 'Email alert log cleared' });
  }, [isAdmin, commitDb, pushToast]);

  const markNotificationRead = useCallback(
    (id: string) => {
      commitDb((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },
    [commitDb]
  );

  const markNotificationUnread = useCallback(
    (id: string) => {
      commitDb((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: false } : n)),
      }));
    },
    [commitDb]
  );

  const markAllNotificationsRead = useCallback(() => {
    commitDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    pushToast({ tone: 'info', title: 'All notifications marked as read' });
  }, [commitDb, pushToast]);

  const dismissNotification = useCallback(
    (id: string) => {
      commitDb((prev) => ({
        ...prev,
        notifications: prev.notifications.filter((n) => n.id !== id),
      }));
    },
    [commitDb]
  );

  const clearNotifications = useCallback(() => {
    commitDb((prev) => ({
      ...prev,
      notifications: [],
    }));
    pushToast({ tone: 'info', title: 'Notifications cleared' });
  }, [commitDb, pushToast]);

  const refreshStockNotifications = useCallback((): number => {
    const existingKeys = new Set(
      db.notifications
        .filter((n) => !n.read && (n.type === 'low_stock' || n.type === 'out_of_stock'))
        .map((n) => `${n.type}:${n.referenceId ?? n.message}`)
    );
    const candidates = buildStockNotifications(db.products, db.settings.defaultLowStockThreshold);
    const fresh = candidates.filter(
      (n) => !existingKeys.has(`${n.type}:${n.referenceId ?? n.message}`)
    );
    if (fresh.length > 0) {
      commitDb((prev) => ({
        ...prev,
        notifications: [...fresh, ...prev.notifications].slice(0, 60),
      }));
      pushToast({
        tone: 'warning',
        title: `${fresh.length} stock alert${fresh.length === 1 ? '' : 's'} found`,
        message: 'Low or out-of-stock items added to notifications.',
      });
    } else {
      pushToast({
        tone: candidates.length > 0 ? 'info' : 'success',
        title: candidates.length > 0 ? 'Stock alerts up to date' : 'All stock levels healthy',
        message:
          candidates.length > 0
            ? `${candidates.length} active stock alert${candidates.length === 1 ? '' : 's'} already listed.`
            : 'No low-stock or out-of-stock products detected.',
      });
    }
    return fresh.length;
  }, [db.notifications, db.products, db.settings.defaultLowStockThreshold, commitDb, pushToast]);

  const openNotification = useCallback(
    (notification: AppNotification) => {
      markNotificationRead(notification.id);

      if (notification.type === 'sale' && notification.referenceId) {
        const matchedSale = db.sales.find((s) => s.id === notification.referenceId);
        if (matchedSale && (isAdmin || matchedSale.cashierId === currentUser?.id)) {
          setActiveRouteState('sales-history');
          setActiveReceiptSale(matchedSale);
          return;
        }
      }

      const adminOnly = new Set<NavRoute>([
        'add-stock',
        'report-30',
        'monthly-revenue',
        'expenses',
        'users',
        'settings',
      ]);

      let destination: NavRoute =
        notification.targetRoute ??
        (notification.type === 'sale'
          ? 'sales-history'
          : notification.type === 'low_stock' ||
            notification.type === 'out_of_stock' ||
            notification.type === 'stock_update'
          ? 'inventory'
          : 'dashboard');

      if (!isAdmin && adminOnly.has(destination)) {
        destination =
          notification.type === 'low_stock' ||
          notification.type === 'out_of_stock' ||
          notification.type === 'stock_update'
            ? 'inventory'
            : 'dashboard';
      }

      setActiveRouteState(destination);
    },
    [markNotificationRead, db.sales, isAdmin, currentUser]
  );

  const importDatabaseJson = useCallback(
    (jsonText: string): { ok: true } | { ok: false; error: string } => {
      if (!isAdmin) return { ok: false, error: 'Only administrators can restore database backups.' };
      try {
        const parsed = JSON.parse(jsonText) as ErpDatabase;
        if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.products) || !parsed.settings) {
          return { ok: false, error: 'Invalid backup file format.' };
        }
        saveDatabase(parsed);
        setDb(parsed);
        pushToast({ tone: 'success', title: 'Backup restored', message: 'All local data has been loaded.' });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse backup JSON file.' };
      }
    },
    [isAdmin, pushToast]
  );

  const resetDemoData = useCallback(() => {
    if (!isAdmin) return;
    const fresh = resetToDemoDatabase();
    setDb(fresh);
    pushToast({ tone: 'info', title: 'Demo data restored', message: 'Sample records reloaded in local storage.' });
  }, [isAdmin, pushToast]);

  const clearBusinessRecords = useCallback(() => {
    if (!isAdmin) return;
    setActiveReceiptSale(null);
    const blank = createBlankDatabase(db.users, db.settings);
    setDb(blank);
    pushToast({ tone: 'info', title: 'All dashboard & ledger records cleared', message: 'Ready for fresh live business entry.' });
  }, [isAdmin, db.users, db.settings, pushToast]);

  const clearInventory = useCallback(() => {
    if (!isAdmin) return;
    const nowIso = new Date().toISOString();
    commitDb((prev) => ({
      ...prev,
      products: [],
      inventoryTransactions: [],
      notifications: [
        {
          id: generateId('notif'),
          type: 'system' as const,
          title: 'Inventory Cleared',
          message: 'All products and stock movement records were cleared.',
          createdAt: nowIso,
          read: false,
        },
        ...prev.notifications.filter((n) => n.type !== 'low_stock' && n.type !== 'out_of_stock'),
      ].slice(0, 60),
    }));
    pushToast({ tone: 'info', title: 'Inventory cleared', message: 'All products and stock records removed.' });
  }, [isAdmin, commitDb, pushToast]);

  const clearStockHistory = useCallback(() => {
    if (!isAdmin) return;
    const nowIso = new Date().toISOString();
    commitDb((prev) => ({
      ...prev,
      inventoryTransactions: [],
      notifications: [
        {
          id: generateId('notif'),
          type: 'system' as const,
          title: 'Stock History Cleared',
          message: 'Stock adjustment history log was cleared.',
          createdAt: nowIso,
          read: false,
        },
        ...prev.notifications,
      ].slice(0, 60),
    }));
    pushToast({ tone: 'info', title: 'Stock history cleared', message: 'Product quantities remain unchanged.' });
  }, [isAdmin, commitDb, pushToast]);

  const clearSalesAndReceipts = useCallback(() => {
    if (!isAdmin) return;
    setActiveReceiptSale(null);
    const nowIso = new Date().toISOString();
    commitDb((prev) => ({
      ...prev,
      sales: [],
      saleItems: [],
      notifications: [
        {
          id: generateId('notif'),
          type: 'system' as const,
          title: 'Sales & Receipts Cleared',
          message: 'All sales history, receipts, and revenue report records were cleared.',
          createdAt: nowIso,
          read: false,
        },
        ...prev.notifications,
      ].slice(0, 60),
    }));
    pushToast({ tone: 'info', title: 'Sales & receipts cleared', message: 'Revenue reports reset to 0.' });
  }, [isAdmin, commitDb, pushToast]);

  const clearExpenses = useCallback(() => {
    if (!isAdmin) return;
    const nowIso = new Date().toISOString();
    commitDb((prev) => ({
      ...prev,
      expenses: [],
      notifications: [
        {
          id: generateId('notif'),
          type: 'system' as const,
          title: 'Expenses Cleared',
          message: 'All recorded expenses were removed.',
          createdAt: nowIso,
          read: false,
        },
        ...prev.notifications,
      ].slice(0, 60),
    }));
    pushToast({ tone: 'info', title: 'Expenses cleared' });
  }, [isAdmin, commitDb, pushToast]);

  const clearUsersKeepCurrent = useCallback(() => {
    if (!isAdmin || !currentUser) return;
    const nowIso = new Date().toISOString();
    commitDb((prev) => ({
      ...prev,
      users: clearUsersSafely(prev.users, currentUser.id),
      passwordResetTokens: [],
      notifications: [
        {
          id: generateId('notif'),
          type: 'system' as const,
          title: 'Other User Accounts Cleared',
          message: `Removed all other user accounts. Active session kept for ${currentUser.name}.`,
          createdAt: nowIso,
          read: false,
        },
        ...prev.notifications,
      ].slice(0, 60),
    }));
    pushToast({ tone: 'info', title: 'Other user accounts cleared', message: 'Your active administrator account was preserved.' });
  }, [isAdmin, currentUser, commitDb, pushToast]);

  const value: ErpContextValue = {
    db,
    currentUser,
    isAdmin,
    activeRoute,
    setActiveRoute,
    activeReceiptSale,
    setActiveReceiptSale,
    toasts,
    dismissToast,
    pushToast,
    login,
    logout,
    requestPasswordReset,
    completePasswordReset,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    addCategory,
    completeSale,
    addExpense,
    deleteExpense,
    createUser,
    updateUser,
    updateSettings,
    markNotificationRead,
    markNotificationUnread,
    markAllNotificationsRead,
    dismissNotification,
    clearNotifications,
    refreshStockNotifications,
    openNotification,
    sendManualLowStockSummary,
    clearEmailAlertLogs,
    importDatabaseJson,
    resetDemoData,
    clearBusinessRecords,
    clearInventory,
    clearStockHistory,
    clearSalesAndReceipts,
    clearExpenses,
    clearUsersKeepCurrent,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
