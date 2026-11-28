import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyStockAdjustment,
  buildCsvContent,
  calculateMonthlyReport,
  calculatePeriodReport,
  calculateProfitSummary,
  calculateSaleTotals,
  clearUsersSafely,
  consumePasswordResetToken,
  createPasswordResetToken,
  executeSaleTransaction,
  hashPassword,
  validatePasswordResetToken,
  verifyPassword,
} from './erpLogic';
import {
  buildLowStockSignature,
  collectLowStockAlertItems,
  formatLowStockSummaryText,
  isValidEmailAddress,
  shouldTriggerAutomatedLowStockEmail,
} from './lowStockEmailService';
import type { CompanySettings, Expense, InventoryTransaction, Product, Sale, SaleItem, User } from '../types/erp';

const sampleProducts: Product[] = [
  {
    id: 'prod_1',
    sku: 'TSC-CEM-050',
    name: 'Diamond Cement 50kg',
    categoryId: 'cat_1',
    costPrice: 80,
    sellingPrice: 105,
    quantity: 20,
    minStockLevel: 5,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'prod_2',
    sku: 'TSC-IRN-12M',
    name: 'Iron Rod 12mm High-Tensile',
    categoryId: 'cat_1',
    costPrice: 60,
    sellingPrice: 78,
    quantity: 0,
    minStockLevel: 10,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
];

test('password hashing and verification work deterministically', () => {
  const hash = hashPassword('Admin@2026');
  assert.equal(verifyPassword('Admin@2026', hash), true);
  assert.equal(verifyPassword('WrongPassword', hash), false);
});

test('password reset token enforces expiration and single-use', () => {
  const user: User = {
    id: 'u1',
    name: 'Admin User',
    username: 'admin',
    email: 'admin@tahascostar.com',
    passwordHash: hashPassword('OldPass123'),
    role: 'admin',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const issuedAt = new Date('2026-11-27T10:00:00.000Z');
  const token = createPasswordResetToken(user, issuedAt, 30);

  // Valid within 30 minutes
  const validCheck = validatePasswordResetToken([token], token.token, new Date('2026-11-27T10:15:00.000Z'));
  assert.equal(validCheck.valid, true);

  // Expired after 31 minutes
  const expiredCheck = validatePasswordResetToken([token], token.token, new Date('2026-11-27T10:31:00.000Z'));
  assert.equal(expiredCheck.valid, false);

  // Consuming token updates password and invalidates reuse
  const consumed = consumePasswordResetToken(
    [token],
    [user],
    token.token,
    'NewSecure99',
    new Date('2026-11-27T10:15:00.000Z')
  );
  assert.equal(consumed.ok, true);
  if (consumed.ok) {
    assert.equal(verifyPassword('NewSecure99', consumed.user.passwordHash), true);
    const reuse = consumePasswordResetToken(
      consumed.tokens,
      consumed.users,
      token.token,
      'AnotherPass99',
      new Date('2026-11-27T10:16:00.000Z')
    );
    assert.equal(reuse.ok, false);
  }
});

test('stock adjustment prevents negative inventory and records audit trail', () => {
  const restock = applyStockAdjustment(sampleProducts, [], {
    productId: 'prod_1',
    type: 'restock',
    quantity: 15,
    reason: 'Warehouse restock #104',
    userId: 'u1',
    userName: 'Admin',
  });
  assert.equal(restock.ok, true);
  if (restock.ok) {
    assert.equal(restock.product.quantity, 35);
    assert.equal(restock.transactions.length, 1);
    assert.equal(restock.transactions[0].quantityDelta, 15);

    const overReduce = applyStockAdjustment(restock.products, restock.transactions, {
      productId: 'prod_1',
      type: 'reduction',
      quantity: 40,
      reason: 'Damaged stock',
      userId: 'u1',
      userName: 'Admin',
    });
    assert.equal(overReduce.ok, false);
  }
});

test('POS sale execution validates stock, computes change, updates inventory, and blocks duplicates', () => {
  const totals = calculateSaleTotals([{ unitPrice: 105, quantity: 3 }], 15, 350);
  assert.equal(totals.subtotal, 315);
  assert.equal(totals.discountAmount, 15);
  assert.equal(totals.totalAmount, 300);
  assert.equal(totals.changeGiven, 50);
  assert.equal(totals.balanceDue, 0);

  // Insufficient stock fails
  const failOutOfStock = executeSaleTransaction(
    { products: sampleProducts, sales: [], saleItems: [], inventoryTransactions: [] },
    {
      cart: [{ productId: 'prod_2', quantity: 1 }],
      discountAmount: 0,
      amountPaid: 100,
      paymentMethod: 'Cash',
      cashierId: 'u2',
      cashierName: 'Staff',
    }
  );
  assert.equal(failOutOfStock.ok, false);

  // Valid sale succeeds atomically
  const okSale = executeSaleTransaction(
    { products: sampleProducts, sales: [], saleItems: [], inventoryTransactions: [] },
    {
      cart: [{ productId: 'prod_1', quantity: 4 }],
      discountAmount: 20,
      amountPaid: 450,
      paymentMethod: 'Mobile Money',
      cashierId: 'u2',
      cashierName: 'Ama Mensah',
      idempotencyKey: 'tx-key-001',
      now: new Date('2026-11-27T12:00:00.000Z'),
    }
  );
  assert.equal(okSale.ok, true);
  if (okSale.ok) {
    assert.equal(okSale.sale.totalAmount, 400);
    assert.equal(okSale.sale.changeGiven, 50);
    assert.equal(okSale.sale.totalCost, 320);
    assert.equal(okSale.products[0].quantity, 16);
    assert.equal(okSale.inventoryTransactions.length, 1);
    assert.match(okSale.sale.receiptNumber, /^TSC-20261127-0001$/);

    // Duplicate idempotency key is rejected
    const duplicate = executeSaleTransaction(
      {
        products: okSale.products,
        sales: okSale.sales,
        saleItems: okSale.saleItems,
        inventoryTransactions: okSale.inventoryTransactions,
      },
      {
        cart: [{ productId: 'prod_1', quantity: 1 }],
        discountAmount: 0,
        amountPaid: 105,
        paymentMethod: 'Cash',
        cashierId: 'u2',
        cashierName: 'Ama Mensah',
        idempotencyKey: 'tx-key-001',
      }
    );
    assert.equal(duplicate.ok, false);
  }
});

test('monthly report, 30-day report, and gross profit calculate strictly from recorded sales', () => {
  const sales: Sale[] = [
    {
      id: 's1',
      receiptNumber: 'TSC-20260115-0001',
      cashierId: 'u1',
      cashierName: 'Admin',
      subtotal: 500,
      discountAmount: 0,
      totalAmount: 500,
      amountPaid: 500,
      changeGiven: 0,
      balanceDue: 0,
      paymentMethod: 'Cash',
      totalCost: 350,
      createdAt: '2026-01-15T10:00:00.000Z',
    },
    {
      id: 's2',
      receiptNumber: 'TSC-20261120-0001',
      cashierId: 'u1',
      cashierName: 'Admin',
      subtotal: 1000,
      discountAmount: 100,
      totalAmount: 900,
      amountPaid: 900,
      changeGiven: 0,
      balanceDue: 0,
      paymentMethod: 'Bank Transfer',
      totalCost: 600,
      createdAt: '2026-11-20T14:00:00.000Z',
    },
  ];
  const saleItems: SaleItem[] = [
    {
      id: 'si1',
      saleId: 's1',
      productId: 'prod_1',
      sku: 'TSC-CEM-050',
      productName: 'Diamond Cement 50kg',
      quantity: 5,
      unitPrice: 100,
      unitCost: 70,
      lineTotal: 500,
    },
    {
      id: 'si2',
      saleId: 's2',
      productId: 'prod_1',
      sku: 'TSC-CEM-050',
      productName: 'Diamond Cement 50kg',
      quantity: 10,
      unitPrice: 100,
      unitCost: 60,
      lineTotal: 1000,
    },
  ];
  const expenses: Expense[] = [
    {
      id: 'e1',
      name: 'Shop Electricity',
      category: 'Utilities',
      amount: 150,
      date: '2026-11-10',
      recordedById: 'u1',
      recordedByName: 'Admin',
      createdAt: '2026-11-10T09:00:00.000Z',
    },
  ];

  const monthly = calculateMonthlyReport(sales, saleItems, 2026);
  assert.equal(monthly.length, 12);
  assert.equal(monthly[0].totalRevenue, 500);
  assert.equal(monthly[0].bestSellingProduct, 'Diamond Cement 50kg');
  assert.equal(monthly[1].totalRevenue, 0);
  assert.equal(monthly[10].totalRevenue, 900);
  assert.equal(monthly[10].itemsSold, 10);

  const period = calculatePeriodReport(
    sales,
    saleItems,
    new Date('2026-11-01T00:00:00.000Z'),
    new Date('2026-11-30T23:59:59.000Z')
  );
  assert.equal(period.totalRevenue, 900);
  assert.equal(period.totalSalesCount, 1);

  const profit = calculateProfitSummary(sales, expenses, new Date('2026-11-27T12:00:00.000Z'));
  assert.equal(profit.totalSalesRevenue, 1400);
  assert.equal(profit.totalCogs, 950);
  assert.equal(profit.grossProfit, 450);
  assert.equal(profit.totalExpenses, 150);
  assert.equal(profit.revenueMinusExpenses, 1250);
  assert.equal(profit.netOperatingProfit, 300);

  const csv = buildCsvContent(['Receipt', 'Amount'], [['TSC-1,A', 500]]);
  assert.equal(csv, 'Receipt,Amount\r\n"TSC-1,A",500');
});

test('clearUsersSafely removes other accounts while preserving active admin', () => {
  const users: User[] = [
    {
      id: 'adm1',
      name: 'Admin One',
      username: 'admin',
      email: 'admin@tahascostar.com',
      passwordHash: hashPassword('Pass123'),
      role: 'admin',
      active: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'stf1',
      name: 'Staff One',
      username: 'staff1',
      email: 'staff1@tahascostar.com',
      passwordHash: hashPassword('Pass123'),
      role: 'sales_staff',
      active: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  const remaining = clearUsersSafely(users, 'adm1');
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, 'adm1');
});

test('automated low-stock email service detects threshold crossings and prevents duplicate alerts', () => {
  const settings: CompanySettings = {
    companyName: 'TAHASCO STAR COMPANY',
    phone: '+233 30 281 4920',
    email: 'accounts@tahascostar.com',
    address: 'Accra',
    currencyCode: 'GHS',
    currencySymbol: 'GHS',
    receiptFooter: 'Thanks',
    defaultLowStockThreshold: 10,
    lowStockEmailEnabled: true,
    adminAlertEmail: 'admin@tahascostar.com',
  };

  assert.equal(isValidEmailAddress('admin@tahascostar.com'), true);
  assert.equal(isValidEmailAddress('invalid-email'), false);

  // Healthy edit on product 1 while product 2 is already out of stock should NOT trigger
  const healthyDrop = sampleProducts.map((p) =>
    p.id === 'prod_1' ? { ...p, quantity: 12 } : p
  );
  const checkHealthy = shouldTriggerAutomatedLowStockEmail({
    prevProducts: sampleProducts,
    nextProducts: healthyDrop,
    prevSettings: settings,
    nextSettings: settings,
    triggerKind: 'inventory_change',
  });
  assert.equal(checkHealthy.shouldSend, false);
  assert.equal(checkHealthy.items.length, 1);

  // Dropping prod_1 from 12 down to 4 (below minStockLevel 5) MUST trigger
  const crossedThreshold = healthyDrop.map((p) =>
    p.id === 'prod_1' ? { ...p, quantity: 4 } : p
  );
  const checkCrossed = shouldTriggerAutomatedLowStockEmail({
    prevProducts: healthyDrop,
    nextProducts: crossedThreshold,
    prevSettings: settings,
    nextSettings: settings,
    triggerKind: 'inventory_change',
  });
  assert.equal(checkCrossed.shouldSend, true);
  assert.equal(checkCrossed.items.length, 2);
  assert.deepEqual(checkCrossed.newlyFlaggedSkus, ['TSC-CEM-050']);

  // Duplicate check with same signature persisted should NOT trigger again
  const settingsWithSig: CompanySettings = {
    ...settings,
    lastLowStockEmailSignature: checkCrossed.signature,
  };
  const duplicateCheck = shouldTriggerAutomatedLowStockEmail({
    prevProducts: healthyDrop,
    nextProducts: crossedThreshold,
    prevSettings: settingsWithSig,
    nextSettings: settingsWithSig,
    triggerKind: 'inventory_change',
  });
  assert.equal(duplicateCheck.shouldSend, false);

  // Disabling automated email alerts suppresses trigger even when dropping further
  const disabledSettings: CompanySettings = {
    ...settingsWithSig,
    lowStockEmailEnabled: false,
  };
  const zeroedOut = crossedThreshold.map((p) =>
    p.id === 'prod_1' ? { ...p, quantity: 0 } : p
  );
  const disabledCheck = shouldTriggerAutomatedLowStockEmail({
    prevProducts: crossedThreshold,
    nextProducts: zeroedOut,
    prevSettings: settingsWithSig,
    nextSettings: disabledSettings,
    triggerKind: 'inventory_change',
  });
  assert.equal(disabledCheck.shouldSend, false);

  const summary = formatLowStockSummaryText({
    companyName: 'TAHASCO STAR COMPANY',
    triggerReason: 'POS sale reduced inventory',
    items: collectLowStockAlertItems(crossedThreshold, 10),
    generatedAt: '2026-11-27T14:00:00.000Z',
  });
  assert.match(summary, /TSC-CEM-050/);
  assert.match(summary, /TSC-IRN-12M/);
  assert.equal(buildLowStockSignature(checkCrossed.items), checkCrossed.signature);
});

