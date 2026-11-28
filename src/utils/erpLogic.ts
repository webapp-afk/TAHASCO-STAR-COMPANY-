import type {
  CompanySettings,
  Expense,
  InventoryTransaction,
  InventoryTransactionType,
  PasswordResetToken,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  User,
} from '../types/erp';

// Pure-TypeScript SHA-256 implementation for deterministic, cross-environment password hashing
function sha256Hex(message: string): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const withOne = bytes.length + 1;
  const padLen = (64 - ((withOne + 8) % 64)) % 64;
  const totalLen = withOne + padLen + 8;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(totalLen - 4, bitLen >>> 0, false);

  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const W = new Uint32Array(64);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = H[0], b = H[1], c = H[2], d = H[3];
    let e = H[4], f = H[5], g = H[6], h = H[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

export function hashPassword(password: string, salt = 'tahasca-star-v1'): string {
  return `${salt}:${sha256Hex(`${salt}:${password}`)}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const colonIdx = storedHash.indexOf(':');
  if (colonIdx === -1) return false;
  const salt = storedHash.slice(0, colonIdx);
  return hashPassword(password, salt) === storedHash;
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatCurrency(amount: number, currencySymbol = 'GHS'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-${currencySymbol} ${formatted}` : `${currencySymbol} ${formatted}`;
}

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export function getStockStatus(product: Pick<Product, 'quantity' | 'minStockLevel'>, fallbackThreshold = 5): StockStatus {
  if (product.quantity <= 0) return 'out_of_stock';
  const threshold = product.minStockLevel >= 0 ? product.minStockLevel : fallbackThreshold;
  if (product.quantity <= threshold) return 'low_stock';
  return 'in_stock';
}

export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// --- Password Reset Token Logic ---

export function createPasswordResetToken(
  user: User,
  now = new Date(),
  ttlMinutes = 30
): PasswordResetToken {
  const expires = new Date(now.getTime() + ttlMinutes * 60_000);
  const tokenSeed = `${user.id}:${now.getTime()}:${Math.random()}`;
  const token = `rst_${sha256Hex(tokenSeed).slice(0, 24)}`;
  return {
    token,
    userId: user.id,
    email: user.email,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    used: false,
  };
}

export function validatePasswordResetToken(
  tokens: PasswordResetToken[],
  tokenValue: string,
  now = new Date()
): { valid: true; record: PasswordResetToken } | { valid: false; reason: string } {
  const trimmed = tokenValue.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Reset token is missing.' };
  }
  const record = tokens.find((t) => t.token === trimmed);
  if (!record) {
    return { valid: false, reason: 'Invalid password reset link or token.' };
  }
  if (record.used) {
    return { valid: false, reason: 'This password reset link has already been used.' };
  }
  if (new Date(record.expiresAt).getTime() <= now.getTime()) {
    return { valid: false, reason: 'This password reset link has expired.' };
  }
  return { valid: true, record };
}

export function consumePasswordResetToken(
  tokens: PasswordResetToken[],
  users: User[],
  tokenValue: string,
  newPassword: string,
  now = new Date()
): { ok: true; tokens: PasswordResetToken[]; users: User[]; user: User } | { ok: false; error: string } {
  if (newPassword.trim().length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters long.' };
  }
  const check = validatePasswordResetToken(tokens, tokenValue, now);
  if (check.valid === false) {
    return { ok: false, error: check.reason };
  }
  const targetUser = users.find((u) => u.id === check.record.userId);
  if (!targetUser) {
    return { ok: false, error: 'Associated user account could not be found.' };
  }
  const nextHash = hashPassword(newPassword);
  const nextUsers = users.map((u) =>
    u.id === targetUser.id ? { ...u, passwordHash: nextHash } : u
  );
  const nextTokens = tokens.map((t) =>
    t.token === check.record.token ? { ...t, used: true } : t
  );
  return {
    ok: true,
    tokens: nextTokens,
    users: nextUsers,
    user: { ...targetUser, passwordHash: nextHash },
  };
}

// --- Inventory Stock Adjustment Logic ---

export interface StockAdjustmentInput {
  productId: string;
  type: 'restock' | 'reduction' | 'adjustment';
  quantity: number;
  reason: string;
  userId: string;
  userName: string;
  referenceId?: string;
  now?: Date;
}

export function applyStockAdjustment(
  products: Product[],
  transactions: InventoryTransaction[],
  input: StockAdjustmentInput
):
  | { ok: true; products: Product[]; transactions: InventoryTransaction[]; transaction: InventoryTransaction; product: Product }
  | { ok: false; error: string } {
  const product = products.find((p) => p.id === input.productId);
  if (!product) {
    return { ok: false, error: 'Product not found.' };
  }
  if (!Number.isFinite(input.quantity) || !Number.isInteger(input.quantity) || input.quantity <= 0) {
    return { ok: false, error: 'Quantity must be a positive whole number.' };
  }
  const reason = input.reason.trim();
  if (!reason) {
    return { ok: false, error: 'Please provide a reason for this stock update.' };
  }

  const delta = input.type === 'reduction' ? -input.quantity : input.quantity;
  const newQty = product.quantity + delta;
  if (newQty < 0) {
    return {
      ok: false,
      error: `Cannot reduce stock below 0. Available quantity for ${product.name} is ${product.quantity}.`,
    };
  }

  const timestamp = (input.now ?? new Date()).toISOString();
  const updatedProduct: Product = {
    ...product,
    quantity: newQty,
    updatedAt: timestamp,
  };

  const tx: InventoryTransaction = {
    id: generateId('invtx'),
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    type: input.type as InventoryTransactionType,
    quantityDelta: delta,
    previousQty: product.quantity,
    newQty,
    reason,
    referenceId: input.referenceId,
    userId: input.userId,
    userName: input.userName,
    createdAt: timestamp,
  };

  return {
    ok: true,
    products: products.map((p) => (p.id === product.id ? updatedProduct : p)),
    transactions: [tx, ...transactions],
    transaction: tx,
    product: updatedProduct,
  };
}

// --- Sales / POS Validation & Atomic Checkout ---

export interface CartLineInput {
  productId: string;
  quantity: number;
}

export interface SaleTotals {
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  amountPaid: number;
  changeGiven: number;
  balanceDue: number;
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function calculateSaleTotals(
  items: { unitPrice: number; quantity: number }[],
  rawDiscount: number,
  rawAmountPaid: number
): SaleTotals {
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );
  const clampedDiscount = roundMoney(Math.max(0, Math.min(rawDiscount || 0, subtotal)));
  const totalAmount = roundMoney(Math.max(0, subtotal - clampedDiscount));
  const amountPaid = roundMoney(Math.max(0, rawAmountPaid || 0));
  const diff = roundMoney(amountPaid - totalAmount);
  const changeGiven = diff > 0 ? diff : 0;
  const balanceDue = diff < 0 ? Math.abs(diff) : 0;
  return {
    subtotal,
    discountAmount: clampedDiscount,
    totalAmount,
    amountPaid,
    changeGiven,
    balanceDue,
  };
}

export function validateSaleCart(
  cart: CartLineInput[],
  products: Product[]
): { valid: true } | { valid: false; error: string } {
  if (cart.length === 0) {
    return { valid: false, error: 'Add at least one product to complete a sale.' };
  }

  const aggregated = new Map<string, number>();
  for (const line of cart) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      return { valid: false, error: 'All item quantities must be positive whole numbers.' };
    }
    aggregated.set(line.productId, (aggregated.get(line.productId) ?? 0) + line.quantity);
  }

  for (const [productId, requestedQty] of aggregated.entries()) {
    const product = products.find((p) => p.id === productId);
    if (!product) {
      return { valid: false, error: 'One or more products in the cart no longer exist.' };
    }
    if (product.quantity <= 0) {
      return { valid: false, error: `${product.name} is out of stock.` };
    }
    if (requestedQty > product.quantity) {
      return {
        valid: false,
        error: `Insufficient stock for ${product.name}. Requested ${requestedQty}, available ${product.quantity}.`,
      };
    }
  }

  return { valid: true };
}

export function generateReceiptNumber(existingSales: Sale[], now = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePart = `${yyyy}${mm}${dd}`;
  const prefix = `TSC-${datePart}-`;
  const existingToday = existingSales.filter((s) => s.receiptNumber.startsWith(prefix));
  let seq = existingToday.length + 1;
  let candidate = `${prefix}${String(seq).padStart(4, '0')}`;
  const taken = new Set(existingSales.map((s) => s.receiptNumber));
  while (taken.has(candidate)) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(4, '0')}`;
  }
  return candidate;
}

export interface ExecuteSaleInput {
  cart: CartLineInput[];
  discountAmount: number;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  cashierId: string;
  cashierName: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  idempotencyKey?: string;
  now?: Date;
}

export function executeSaleTransaction(
  state: {
    products: Product[];
    sales: Sale[];
    saleItems: SaleItem[];
    inventoryTransactions: InventoryTransaction[];
  },
  input: ExecuteSaleInput
):
  | {
      ok: true;
      sale: Sale;
      items: SaleItem[];
      products: Product[];
      sales: Sale[];
      saleItems: SaleItem[];
      inventoryTransactions: InventoryTransaction[];
    }
  | { ok: false; error: string } {
  if (
    input.idempotencyKey &&
    state.sales.some((s) => s.idempotencyKey === input.idempotencyKey)
  ) {
    return { ok: false, error: 'Duplicate transaction blocked. This sale has already been saved.' };
  }

  if (input.discountAmount < 0) {
    return { ok: false, error: 'Discount cannot be negative.' };
  }

  const cartValidation = validateSaleCart(input.cart, state.products);
  if (cartValidation.valid === false) {
    return { ok: false, error: cartValidation.error };
  }

  const now = input.now ?? new Date();
  const timestamp = now.toISOString();
  const saleId = generateId('sale');
  const receiptNumber = generateReceiptNumber(state.sales, now);

  // Consolidate duplicate lines safely
  const mergedQty = new Map<string, number>();
  for (const line of input.cart) {
    mergedQty.set(line.productId, (mergedQty.get(line.productId) ?? 0) + line.quantity);
  }

  const productMap = new Map(state.products.map((p) => [p.id, { ...p }]));
  const newSaleItems: SaleItem[] = [];
  const newInvTx: InventoryTransaction[] = [];
  let totalCost = 0;

  for (const [productId, qty] of mergedQty.entries()) {
    const prod = productMap.get(productId)!;
    const prevQty = prod.quantity;
    const nextQty = prevQty - qty;
    prod.quantity = nextQty;
    prod.updatedAt = timestamp;

    const lineTotal = roundMoney(prod.sellingPrice * qty);
    totalCost = roundMoney(totalCost + prod.costPrice * qty);

    newSaleItems.push({
      id: generateId('sitem'),
      saleId,
      productId: prod.id,
      sku: prod.sku,
      productName: prod.name,
      quantity: qty,
      unitPrice: prod.sellingPrice,
      unitCost: prod.costPrice,
      lineTotal,
    });

    newInvTx.push({
      id: generateId('invtx'),
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      type: 'sale',
      quantityDelta: -qty,
      previousQty: prevQty,
      newQty: nextQty,
      reason: `POS Sale ${receiptNumber}`,
      referenceId: receiptNumber,
      userId: input.cashierId,
      userName: input.cashierName,
      createdAt: timestamp,
    });
  }

  const totals = calculateSaleTotals(
    newSaleItems.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity })),
    input.discountAmount,
    input.amountPaid
  );

  if (input.discountAmount > totals.subtotal) {
    return { ok: false, error: 'Discount cannot exceed the sale subtotal.' };
  }

  if (totals.amountPaid < totals.totalAmount) {
    return {
      ok: false,
      error: `Amount paid (${totals.amountPaid.toFixed(2)}) is less than the total due (${totals.totalAmount.toFixed(2)}).`,
    };
  }

  const sale: Sale = {
    id: saleId,
    receiptNumber,
    idempotencyKey: input.idempotencyKey,
    cashierId: input.cashierId,
    cashierName: input.cashierName,
    customerName: input.customerName?.trim() || undefined,
    customerPhone: input.customerPhone?.trim() || undefined,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    totalAmount: totals.totalAmount,
    amountPaid: totals.amountPaid,
    changeGiven: totals.changeGiven,
    balanceDue: totals.balanceDue,
    paymentMethod: input.paymentMethod,
    totalCost,
    createdAt: timestamp,
    notes: input.notes?.trim() || undefined,
  };

  return {
    ok: true,
    sale,
    items: newSaleItems,
    products: state.products.map((p) => productMap.get(p.id) ?? p),
    sales: [sale, ...state.sales],
    saleItems: [...newSaleItems, ...state.saleItems],
    inventoryTransactions: [...newInvTx, ...state.inventoryTransactions],
  };
}

// --- Reporting & Analytics Calculations ---

export interface TopProductStat {
  productId: string;
  sku: string;
  productName: string;
  unitsSold: number;
  revenue: number;
  cost: number;
  grossProfit: number;
}

export interface DailySeriesPoint {
  dateKey: string;
  label: string;
  revenue: number;
  salesCount: number;
  itemsSold: number;
}

export interface DashboardStats {
  totalInventoryItems: number;
  totalStockQuantity: number;
  inventoryRetailValue: number;
  todaySalesCount: number;
  todayRevenue: number;
  monthlyRevenue: number;
  totalTransactions: number;
  lowStockProducts: Product[];
  outOfStockProducts: Product[];
  dailySeries30: DailySeriesPoint[];
  topProducts: TopProductStat[];
  recentSales: Sale[];
}

export function calculateDashboardStats(
  products: Product[],
  sales: Sale[],
  saleItems: SaleItem[],
  settings: CompanySettings,
  now = new Date()
): DashboardStats {
  const todayKey = toLocalDateKey(now);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const totalInventoryItems = products.length;
  const totalStockQuantity = products.reduce((sum, p) => sum + p.quantity, 0);
  const inventoryRetailValue = roundMoney(
    products.reduce((sum, p) => sum + p.quantity * p.sellingPrice, 0)
  );

  const todaySales = sales.filter((s) => toLocalDateKey(s.createdAt) === todayKey);
  const todaySalesCount = todaySales.length;
  const todayRevenue = roundMoney(todaySales.reduce((sum, s) => sum + s.totalAmount, 0));

  const monthlyRevenue = roundMoney(
    sales
      .filter((s) => {
        const d = new Date(s.createdAt);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      })
      .reduce((sum, s) => sum + s.totalAmount, 0)
  );

  const lowStockProducts = products.filter(
    (p) => getStockStatus(p, settings.defaultLowStockThreshold) === 'low_stock'
  );
  const outOfStockProducts = products.filter(
    (p) => getStockStatus(p, settings.defaultLowStockThreshold) === 'out_of_stock'
  );

  const start30 = new Date(now);
  start30.setHours(0, 0, 0, 0);
  start30.setDate(start30.getDate() - 29);

  const end30 = new Date(now);
  end30.setHours(23, 59, 59, 999);

  const period = calculatePeriodReport(sales, saleItems, start30, end30);

  return {
    totalInventoryItems,
    totalStockQuantity,
    inventoryRetailValue,
    todaySalesCount,
    todayRevenue,
    monthlyRevenue,
    totalTransactions: sales.length,
    lowStockProducts,
    outOfStockProducts,
    dailySeries30: period.dailyBreakdown,
    topProducts: period.bestSellingProducts.slice(0, 6),
    recentSales: [...sales]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8),
  };
}

export interface PaymentMethodBreakdown {
  method: PaymentMethod;
  count: number;
  revenue: number;
  sharePercent: number;
}

export interface PeriodReport {
  startDate: string;
  endDate: string;
  totalRevenue: number;
  totalSalesCount: number;
  totalItemsSold: number;
  averageSaleValue: number;
  previousPeriodRevenue: number;
  previousPeriodSalesCount: number;
  revenueChangePercent: number | null;
  dailyBreakdown: DailySeriesPoint[];
  bestSellingProducts: TopProductStat[];
  paymentBreakdown: PaymentMethodBreakdown[];
  filteredSales: Sale[];
}

export function calculatePeriodReport(
  sales: Sale[],
  saleItems: SaleItem[],
  startDate: Date,
  endDate: Date
): PeriodReport {
  const startMs = new Date(startDate).setHours(0, 0, 0, 0);
  const endMs = new Date(endDate).setHours(23, 59, 59, 999);

  const durationMs = Math.max(86_400_000, endMs - startMs + 1);
  const prevEndMs = startMs - 1;
  const prevStartMs = prevEndMs - durationMs + 1;

  const filteredSales = sales.filter((s) => {
    const t = new Date(s.createdAt).getTime();
    return t >= startMs && t <= endMs;
  });

  const previousSales = sales.filter((s) => {
    const t = new Date(s.createdAt).getTime();
    return t >= prevStartMs && t <= prevEndMs;
  });

  const saleIdSet = new Set(filteredSales.map((s) => s.id));
  const filteredItems = saleItems.filter((item) => saleIdSet.has(item.saleId));

  const totalRevenue = roundMoney(filteredSales.reduce((sum, s) => sum + s.totalAmount, 0));
  const totalSalesCount = filteredSales.length;
  const totalItemsSold = filteredItems.reduce((sum, i) => sum + i.quantity, 0);
  const averageSaleValue = totalSalesCount > 0 ? roundMoney(totalRevenue / totalSalesCount) : 0;

  const previousPeriodRevenue = roundMoney(previousSales.reduce((sum, s) => sum + s.totalAmount, 0));
  const previousPeriodSalesCount = previousSales.length;
  const revenueChangePercent =
    previousPeriodRevenue > 0
      ? roundMoney(((totalRevenue - previousPeriodRevenue) / previousPeriodRevenue) * 100)
      : totalRevenue > 0
      ? 100
      : null;

  // Build day-by-day map across the range
  const dailyMap = new Map<string, DailySeriesPoint>();
  const cursor = new Date(startMs);
  while (cursor.getTime() <= endMs) {
    const key = toLocalDateKey(cursor);
    const label = cursor.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    dailyMap.set(key, {
      dateKey: key,
      label,
      revenue: 0,
      salesCount: 0,
      itemsSold: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  const saleDateById = new Map<string, string>();
  for (const s of filteredSales) {
    const key = toLocalDateKey(s.createdAt);
    saleDateById.set(s.id, key);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.revenue = roundMoney(bucket.revenue + s.totalAmount);
      bucket.salesCount += 1;
    }
  }

  const productAgg = new Map<string, TopProductStat>();
  for (const item of filteredItems) {
    const key = saleDateById.get(item.saleId);
    if (key) {
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.itemsSold += item.quantity;
      }
    }
    const existing = productAgg.get(item.productId) ?? {
      productId: item.productId,
      sku: item.sku,
      productName: item.productName,
      unitsSold: 0,
      revenue: 0,
      cost: 0,
      grossProfit: 0,
    };
    existing.unitsSold += item.quantity;
    existing.revenue = roundMoney(existing.revenue + item.lineTotal);
    existing.cost = roundMoney(existing.cost + item.unitCost * item.quantity);
    existing.grossProfit = roundMoney(existing.revenue - existing.cost);
    productAgg.set(item.productId, existing);
  }

  const bestSellingProducts = Array.from(productAgg.values()).sort(
    (a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold
  );

  const methods: PaymentMethod[] = ['Cash', 'Mobile Money', 'Bank Transfer', 'Other'];
  const paymentBreakdown: PaymentMethodBreakdown[] = methods.map((method) => {
    const matching = filteredSales.filter((s) => s.paymentMethod === method);
    const revenue = roundMoney(matching.reduce((sum, s) => sum + s.totalAmount, 0));
    return {
      method,
      count: matching.length,
      revenue,
      sharePercent: totalRevenue > 0 ? roundMoney((revenue / totalRevenue) * 100) : 0,
    };
  });

  return {
    startDate: toLocalDateKey(new Date(startMs)),
    endDate: toLocalDateKey(new Date(endMs)),
    totalRevenue,
    totalSalesCount,
    totalItemsSold,
    averageSaleValue,
    previousPeriodRevenue,
    previousPeriodSalesCount,
    revenueChangePercent,
    dailyBreakdown: Array.from(dailyMap.values()),
    bestSellingProducts,
    paymentBreakdown,
    filteredSales,
  };
}

export interface MonthlyRevenueRow {
  monthIndex: number; // 0..11
  monthName: string;
  shortMonth: string;
  totalRevenue: number;
  transactionCount: number;
  itemsSold: number;
  averageTransactionValue: number;
  bestSellingProduct: string | null;
  momDeltaPercent: number | null;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function calculateMonthlyReport(
  sales: Sale[],
  saleItems: SaleItem[],
  year: number
): MonthlyRevenueRow[] {
  const yearSales = sales.filter((s) => new Date(s.createdAt).getFullYear() === year);
  const itemsBySaleId = new Map<string, SaleItem[]>();
  for (const item of saleItems) {
    const arr = itemsBySaleId.get(item.saleId) ?? [];
    arr.push(item);
    itemsBySaleId.set(item.saleId, arr);
  }

  const rows: MonthlyRevenueRow[] = MONTH_NAMES.map((monthName, monthIndex) => {
    const monthSales = yearSales.filter(
      (s) => new Date(s.createdAt).getMonth() === monthIndex
    );
    const totalRevenue = roundMoney(monthSales.reduce((sum, s) => sum + s.totalAmount, 0));
    const transactionCount = monthSales.length;

    let itemsSold = 0;
    const productUnits = new Map<string, { name: string; qty: number; rev: number }>();

    for (const s of monthSales) {
      const items = itemsBySaleId.get(s.id) ?? [];
      for (const item of items) {
        itemsSold += item.quantity;
        const agg = productUnits.get(item.productId) ?? {
          name: item.productName,
          qty: 0,
          rev: 0,
        };
        agg.qty += item.quantity;
        agg.rev = roundMoney(agg.rev + item.lineTotal);
        productUnits.set(item.productId, agg);
      }
    }

    const topProd = Array.from(productUnits.values()).sort(
      (a, b) => b.qty - a.qty || b.rev - a.rev
    )[0];

    return {
      monthIndex,
      monthName,
      shortMonth: monthName.slice(0, 3),
      totalRevenue,
      transactionCount,
      itemsSold,
      averageTransactionValue:
        transactionCount > 0 ? roundMoney(totalRevenue / transactionCount) : 0,
      bestSellingProduct: topProd ? topProd.name : null,
      momDeltaPercent: null,
    };
  });

  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1].totalRevenue;
    const curr = rows[i].totalRevenue;
    if (prev > 0) {
      rows[i].momDeltaPercent = roundMoney(((curr - prev) / prev) * 100);
    } else if (curr > 0) {
      rows[i].momDeltaPercent = 100;
    } else {
      rows[i].momDeltaPercent = null;
    }
  }

  return rows;
}

export interface ProfitSummary {
  totalSalesRevenue: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPercent: number;
  totalExpenses: number;
  monthlyExpenses: number;
  monthlyRevenue: number;
  revenueMinusExpenses: number;
  netOperatingProfit: number;
  expensesByCategory: { category: string; amount: number; sharePercent: number }[];
}

export function calculateProfitSummary(
  sales: Sale[],
  expenses: Expense[],
  now = new Date()
): ProfitSummary {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const totalSalesRevenue = roundMoney(sales.reduce((sum, s) => sum + s.totalAmount, 0));
  const totalCogs = roundMoney(sales.reduce((sum, s) => sum + (s.totalCost ?? 0), 0));
  const grossProfit = roundMoney(totalSalesRevenue - totalCogs);
  const grossMarginPercent =
    totalSalesRevenue > 0 ? roundMoney((grossProfit / totalSalesRevenue) * 100) : 0;

  const totalExpenses = roundMoney(expenses.reduce((sum, e) => sum + e.amount, 0));
  const monthlyExpenses = roundMoney(
    expenses
      .filter((e) => {
        const d = new Date(e.date);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      })
      .reduce((sum, e) => sum + e.amount, 0)
  );

  const monthlyRevenue = roundMoney(
    sales
      .filter((s) => {
        const d = new Date(s.createdAt);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      })
      .reduce((sum, s) => sum + s.totalAmount, 0)
  );

  const revenueMinusExpenses = roundMoney(totalSalesRevenue - totalExpenses);
  const netOperatingProfit = roundMoney(grossProfit - totalExpenses);

  const catMap = new Map<string, number>();
  for (const exp of expenses) {
    const key = exp.category.trim() || 'Uncategorized';
    catMap.set(key, roundMoney((catMap.get(key) ?? 0) + exp.amount));
  }

  const expensesByCategory = Array.from(catMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      sharePercent: totalExpenses > 0 ? roundMoney((amount / totalExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalSalesRevenue,
    totalCogs,
    grossProfit,
    grossMarginPercent,
    totalExpenses,
    monthlyExpenses,
    monthlyRevenue,
    revenueMinusExpenses,
    netOperatingProfit,
    expensesByCategory,
  };
}

export function buildCsvContent(headers: string[], rows: (string | number | undefined | null)[][]): string {
  const escapeCell = (val: string | number | undefined | null): string => {
    const str = val === undefined || val === null ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}

export function clearUsersSafely(users: User[], currentUserId: string): User[] {
  const activeCurrent = users.find((u) => u.id === currentUserId && u.active);
  if (activeCurrent && activeCurrent.role === 'admin') {
    return [activeCurrent];
  }
  const fallbackAdmin = users.find((u) => u.role === 'admin' && u.active);
  return fallbackAdmin ? [fallbackAdmin] : users.slice(0, 1);
}
