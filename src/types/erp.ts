export type UserRole = 'admin' | 'sales_staff';

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  description?: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  minStockLevel: number;
  supplier?: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type InventoryTransactionType =
  | 'initial'
  | 'restock'
  | 'reduction'
  | 'sale'
  | 'adjustment';

export interface InventoryTransaction {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: InventoryTransactionType;
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  reason: string;
  referenceId?: string;
  userId: string;
  userName: string;
  createdAt: string;
}

export type PaymentMethod = 'Cash' | 'Mobile Money' | 'Bank Transfer' | 'Other';

export interface Sale {
  id: string;
  receiptNumber: string;
  idempotencyKey?: string;
  cashierId: string;
  cashierName: string;
  customerName?: string;
  customerPhone?: string;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  amountPaid: number;
  changeGiven: number;
  balanceDue: number;
  paymentMethod: PaymentMethod;
  totalCost: number;
  createdAt: string;
  notes?: string;
}

export interface SaleItem {
  id: string;
  saleId: string;
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
}

export interface Expense {
  id: string;
  name: string;
  category: string;
  amount: number;
  date: string;
  notes?: string;
  recordedById: string;
  recordedByName: string;
  createdAt: string;
}

export interface CompanySettings {
  companyName: string;
  logoDataUrl?: string;
  phone: string;
  email: string;
  address: string;
  currencyCode: string;
  currencySymbol: string;
  receiptFooter: string;
  defaultLowStockThreshold: number;
  lowStockEmailEnabled?: boolean;
  adminAlertEmail?: string;
  lastLowStockEmailSignature?: string;
}

export type EmailDeliveryMode = 'smtp_sent' | 'outbox_logged' | 'failed';

export interface EmailAlertLog {
  id: string;
  recipientEmail: string;
  subject: string;
  bodyText: string;
  triggerReason: string;
  itemCount: number;
  skus: string[];
  deliveryMode: EmailDeliveryMode;
  errorMessage?: string;
  createdAt: string;
}

export interface PasswordResetToken {
  token: string;
  userId: string;
  email: string;
  createdAt: string;
  expiresAt: string;
  used: boolean;
}

export type NotificationType =
  | 'low_stock'
  | 'out_of_stock'
  | 'sale'
  | 'stock_update'
  | 'system';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  targetRoute?: NavRoute;
  referenceId?: string;
}

export interface ErpDatabase {
  schemaVersion: number;
  users: User[];
  categories: Category[];
  products: Product[];
  inventoryTransactions: InventoryTransaction[];
  sales: Sale[];
  saleItems: SaleItem[];
  expenses: Expense[];
  settings: CompanySettings;
  passwordResetTokens: PasswordResetToken[];
  notifications: AppNotification[];
  emailAlertLogs: EmailAlertLog[];
}

export type NavRoute =
  | 'dashboard'
  | 'inventory'
  | 'add-stock'
  | 'new-sale'
  | 'sales-history'
  | 'receipts'
  | 'report-30'
  | 'monthly-revenue'
  | 'expenses'
  | 'users'
  | 'settings';
