import type { CompanySettings, Product } from '../types/erp';
import { getStockStatus } from './erpLogic';

export interface LowStockAlertItem {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  minStockLevel: number;
  supplier?: string;
  sellingPrice: number;
  status: 'low_stock' | 'out_of_stock';
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailAddress(email: string | undefined): boolean {
  if (!email) return false;
  return EMAIL_REGEX.test(email.trim());
}

export function resolveAdminAlertEmail(
  settings: Pick<CompanySettings, 'adminAlertEmail' | 'email'>,
  fallbackAdminEmail?: string
): string {
  const candidates = [settings.adminAlertEmail, settings.email, fallbackAdminEmail];
  for (const c of candidates) {
    if (c && isValidEmailAddress(c)) {
      return c.trim();
    }
  }
  return '';
}

export function collectLowStockAlertItems(
  products: Product[],
  defaultThreshold = 5
): LowStockAlertItem[] {
  const flagged: LowStockAlertItem[] = [];
  for (const p of products) {
    const status = getStockStatus(p, defaultThreshold);
    if (status === 'low_stock' || status === 'out_of_stock') {
      const effectiveMin = p.minStockLevel >= 0 ? p.minStockLevel : defaultThreshold;
      flagged.push({
        productId: p.id,
        sku: p.sku,
        name: p.name,
        quantity: p.quantity,
        minStockLevel: effectiveMin,
        supplier: p.supplier,
        sellingPrice: p.sellingPrice,
        status,
      });
    }
  }
  flagged.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'out_of_stock' ? -1 : 1;
    if (a.quantity !== b.quantity) return a.quantity - b.quantity;
    return a.sku.localeCompare(b.sku);
  });
  return flagged;
}

export function buildLowStockSignature(items: LowStockAlertItem[]): string {
  if (items.length === 0) return '';
  return [...items]
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map((item) => `${item.sku}:${item.quantity}:${item.minStockLevel}:${item.status}`)
    .join('|');
}

export function shouldTriggerAutomatedLowStockEmail(params: {
  prevProducts: Product[];
  nextProducts: Product[];
  prevSettings: CompanySettings;
  nextSettings: CompanySettings;
  triggerKind: 'inventory_change' | 'settings_update';
}): {
  shouldSend: boolean;
  items: LowStockAlertItem[];
  signature: string;
  newlyFlaggedSkus: string[];
} {
  const { prevProducts, nextProducts, prevSettings, nextSettings, triggerKind } = params;
  const enabled = nextSettings.lowStockEmailEnabled !== false;
  const nextItems = collectLowStockAlertItems(nextProducts, nextSettings.defaultLowStockThreshold);
  const signature = buildLowStockSignature(nextItems);

  if (!enabled || nextItems.length === 0) {
    return { shouldSend: false, items: nextItems, signature, newlyFlaggedSkus: [] };
  }

  const prevItems = collectLowStockAlertItems(prevProducts, prevSettings.defaultLowStockThreshold);
  const prevBySku = new Map(prevItems.map((item) => [item.sku, item]));

  const newlyFlaggedSkus = nextItems
    .filter((nextItem) => {
      const prior = prevBySku.get(nextItem.sku);
      if (!prior) return true; // newly crossed below threshold or newly created low
      if (nextItem.quantity < prior.quantity) return true; // dropped further
      if (nextItem.minStockLevel > prior.minStockLevel) return true; // threshold raised
      return false;
    })
    .map((item) => item.sku);

  const lastSentSig = prevSettings.lastLowStockEmailSignature || '';

  if (triggerKind === 'settings_update') {
    const justEnabled = prevSettings.lowStockEmailEnabled === false && nextSettings.lowStockEmailEnabled !== false;
    const thresholdIncreased =
      nextSettings.defaultLowStockThreshold > prevSettings.defaultLowStockThreshold;
    const shouldSend =
      signature !== lastSentSig && (justEnabled || thresholdIncreased || newlyFlaggedSkus.length > 0);
    return { shouldSend, items: nextItems, signature, newlyFlaggedSkus };
  }

  // inventory_change: only trigger automatically when at least one SKU newly crossed below threshold or worsened
  const shouldSend = newlyFlaggedSkus.length > 0 && signature !== lastSentSig;
  return { shouldSend, items: nextItems, signature, newlyFlaggedSkus };
}

export function formatLowStockSummaryText(params: {
  companyName: string;
  triggerReason: string;
  items: LowStockAlertItem[];
  generatedAt?: string;
}): string {
  const { companyName, triggerReason, items, generatedAt = new Date().toISOString() } = params;
  const outCount = items.filter((i) => i.status === 'out_of_stock').length;
  const lowCount = items.length - outCount;

  const lines = [
    `${companyName} — Automated Low-Stock Summary`,
    `Trigger: ${triggerReason}`,
    `Generated: ${generatedAt}`,
    `Out of Stock: ${outCount} | Low Stock: ${lowCount} | Total Flagged: ${items.length}`,
    '',
    ...items.map(
      (item, idx) =>
        `${idx + 1}. [${item.status === 'out_of_stock' ? 'OUT OF STOCK' : 'LOW STOCK'}] ${item.name} (${
          item.sku
        }) — On Hand: ${item.quantity}, Minimum: ${item.minStockLevel}${
          item.supplier ? ` | Supplier: ${item.supplier}` : ''
        }`
    ),
  ];

  return lines.join('\n');
}
