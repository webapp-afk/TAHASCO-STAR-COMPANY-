import type { ErpDatabase } from '../types/erp';
import { createSeedDatabase } from '../data/seedData';

const DB_STORAGE_KEY = 'tahasca_star_company_erp_db_v1';
const SESSION_KEY_LOCAL = 'tahasca_star_company_session_v1';
const SESSION_KEY_TEMP = 'tahasca_star_company_session_temp_v1';
export const DEFAULT_RECEIPT_FOOTER = 'Thank you for doing business with TAHASCO STAR COMPANY';
const LEGACY_SEED_RECEIPT_FOOTER =
  'Thank you for doing business with TAHASCO STAR COMPANY. Goods sold in good condition are not returnable after 7 days.';

export interface StoredSession {
  userId: string;
  rememberMe: boolean;
  loggedInAt: string;
}

export function loadDatabase(): ErpDatabase {
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<ErpDatabase>;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.products) || !parsed.settings) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    const rawFooter = parsed.settings.receiptFooter?.trim();
    const normalizedFooter =
      !rawFooter || rawFooter === LEGACY_SEED_RECEIPT_FOOTER
        ? DEFAULT_RECEIPT_FOOTER
        : parsed.settings.receiptFooter;

    return {
      schemaVersion: parsed.schemaVersion ?? 1,
      users: parsed.users,
      categories: parsed.categories ?? [],
      products: parsed.products,
      inventoryTransactions: parsed.inventoryTransactions ?? [],
      sales: parsed.sales ?? [],
      saleItems: parsed.saleItems ?? [],
      expenses: parsed.expenses ?? [],
      settings: {
        ...parsed.settings,
        receiptFooter: normalizedFooter,
        lowStockEmailEnabled: parsed.settings.lowStockEmailEnabled ?? true,
        adminAlertEmail: parsed.settings.adminAlertEmail ?? parsed.settings.email,
      },
      passwordResetTokens: parsed.passwordResetTokens ?? [],
      notifications: parsed.notifications ?? [],
      emailAlertLogs: parsed.emailAlertLogs ?? [],
    };
  } catch {
    const seed = createSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
}

export function saveDatabase(db: ErpDatabase): void {
  try {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to persist ERP database to localStorage:', err);
  }
}

export function resetToDemoDatabase(): ErpDatabase {
  const seed = createSeedDatabase();
  saveDatabase(seed);
  return seed;
}

export function createBlankDatabase(currentUsers: ErpDatabase['users'], settings: ErpDatabase['settings']): ErpDatabase {
  const blank: ErpDatabase = {
    schemaVersion: 1,
    users: currentUsers,
    categories: [
      { id: 'cat_general', name: 'General Merchandise', description: 'Default product category' },
    ],
    products: [],
    inventoryTransactions: [],
    sales: [],
    saleItems: [],
    expenses: [],
    settings: {
      ...settings,
      receiptFooter: settings.receiptFooter?.trim() || DEFAULT_RECEIPT_FOOTER,
      lastLowStockEmailSignature: undefined,
    },
    passwordResetTokens: [],
    notifications: [
      {
        id: `notif_sys_${Date.now()}`,
        type: 'system',
        title: 'Clean Ledger Initialized',
        message: 'All products, sales, and expenses have been cleared for fresh production use.',
        createdAt: new Date().toISOString(),
        read: false,
      },
    ],
    emailAlertLogs: [],
  };
  saveDatabase(blank);
  return blank;
}

export function loadSession(): StoredSession | null {
  try {
    const tempRaw = window.sessionStorage.getItem(SESSION_KEY_TEMP);
    if (tempRaw) {
      return JSON.parse(tempRaw) as StoredSession;
    }
    const localRaw = window.localStorage.getItem(SESSION_KEY_LOCAL);
    if (localRaw) {
      return JSON.parse(localRaw) as StoredSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  try {
    clearSession();
    if (session.rememberMe) {
      window.localStorage.setItem(SESSION_KEY_LOCAL, JSON.stringify(session));
    } else {
      window.sessionStorage.setItem(SESSION_KEY_TEMP, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY_LOCAL);
    window.sessionStorage.removeItem(SESSION_KEY_TEMP);
  } catch {
    // ignore storage errors
  }
}
