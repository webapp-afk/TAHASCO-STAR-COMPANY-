import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  AlertCircle,
  CheckCircle2,
  Package,
  Printer,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { PrintHeader } from './PrintHeader';
import type { PaymentMethod, Product } from '../types/erp';
import {
  calculateSaleTotals,
  formatCurrency,
  generateId,
  getStockStatus,
} from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

interface CartLine {
  productId: string;
  quantity: number;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'Mobile Money',
  'Bank Transfer',
  'Other',
];

export function PosView() {
  const { db, isAdmin, completeSale } = useErp();
  const currency = db.settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountInput, setDiscountInput] = useState('0');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateId('pos'));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const productById = useMemo(
    () => new Map(db.products.map((p) => [p.id, p])),
    [db.products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) {
        return false;
      }
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [db.products, search, categoryFilter]);

  const cartItemsResolved = useMemo(() => {
    return cart
      .map((line) => {
        const product = productById.get(line.productId);
        if (!product) return null;
        return {
          product,
          quantity: line.quantity,
          lineTotal: product.sellingPrice * line.quantity,
        };
      })
      .filter((x): x is { product: Product; quantity: number; lineTotal: number } => x !== null);
  }, [cart, productById]);

  const parsedDiscount = Math.max(0, Number(discountInput) || 0);
  const parsedAmountPaid = Math.max(0, Number(amountPaidInput) || 0);

  const totals = useMemo(() => {
    return calculateSaleTotals(
      cartItemsResolved.map((i) => ({
        unitPrice: i.product.sellingPrice,
        quantity: i.quantity,
      })),
      isAdmin ? parsedDiscount : 0,
      parsedAmountPaid
    );
  }, [cartItemsResolved, isAdmin, parsedDiscount, parsedAmountPaid]);

  const addToCart = (product: Product) => {
    setCheckoutError('');
    if (product.quantity <= 0) {
      setCheckoutError(`${product.name} is currently out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.quantity) {
          setCheckoutError(
            `Cannot exceed available stock (${product.quantity}) for ${product.name}.`
          );
          return prev;
        }
        return prev.map((c) =>
          c.productId === product.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const updateLineQty = (productId: string, nextQty: number) => {
    setCheckoutError('');
    const prod = productById.get(productId);
    if (!prod) return;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      return;
    }
    if (nextQty > prod.quantity) {
      setCheckoutError(
        `Only ${prod.quantity} units of ${prod.name} are available in stock.`
      );
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c))
    );
  };

  const removeLine = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  };

  const fillExactAmount = () => {
    setAmountPaidInput(totals.totalAmount.toFixed(2));
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setCheckoutError('');

    if (cart.length === 0) {
      setCheckoutError('Add at least one product to the sale.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = completeSale({
        cart,
        discountAmount: isAdmin ? parsedDiscount : 0,
        amountPaid: parsedAmountPaid,
        paymentMethod,
        customerName,
        customerPhone,
        notes,
        idempotencyKey,
      });

      if (res.ok === false) {
        setCheckoutError(res.error);
        return;
      }

      // Reset POS terminal cleanly for the next customer
      setCart([]);
      setDiscountInput('0');
      setAmountPaidInput('');
      setCustomerName('');
      setCustomerPhone('');
      setNotes('');
      setIdempotencyKey(generateId('pos'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <PrintHeader
        title={cartItemsResolved.length > 0 ? 'Proforma Sale / Quote Summary' : 'POS Product Price & Stock List'}
        subtitle={
          cartItemsResolved.length > 0
            ? `Customer: ${customerName.trim() || 'Walk-in Customer'} · Payment Method: ${paymentMethod}`
            : `${filteredProducts.length} products listed for point-of-sale reference.`
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Product Picker */}
        <div className={`xl:col-span-7 space-y-4 ${cartItemsResolved.length > 0 ? 'no-print' : 'print:col-span-12'}`}>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products by name or SKU..."
                aria-label="Search POS products"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter POS products by category"
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            >
              <option value="all">All Categories</option>
              {db.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredProducts.length === 0 ? (
            <div className="sm:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No products match your search.
            </div>
          ) : (
            filteredProducts.map((product) => {
              const outOfStock = product.quantity <= 0;
              const status = getStockStatus(product, db.settings.defaultLowStockThreshold);
              const inCartQty = cart.find((c) => c.productId === product.id)?.quantity ?? 0;

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`text-left bg-white border rounded-xl p-4 transition-colors flex items-start justify-between gap-3 ${
                    outOfStock
                      ? 'border-slate-200 opacity-55 cursor-not-allowed'
                      : inCartQty > 0
                      ? 'border-blue-600 bg-blue-50/20 cursor-pointer'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60 cursor-pointer'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 rounded object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {product.name}
                        </p>
                        <p className="text-xs font-mono text-slate-500">{product.sku}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          status === 'out_of_stock'
                            ? 'text-red-700'
                            : status === 'low_stock'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {outOfStock
                          ? 'Out of stock'
                          : `${product.quantity} available`}
                      </span>
                      {inCartQty > 0 && (
                        <span className="font-mono font-semibold text-blue-700">
                          {inCartQty} in cart
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      {formatCurrency(product.sellingPrice, currency)}
                    </p>
                    {!outOfStock && (
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Checkout Cart */}
      <div className={`xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden sticky top-20 print:static print:border-none ${cartItemsResolved.length === 0 ? 'no-print' : 'print:col-span-12'}`}>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-blue-700 no-print" />
            <h2 className="text-base font-display font-bold text-slate-900">
              {cartItemsResolved.length > 0 ? 'Current Sale Cart' : 'Current Sale Cart'}
            </h2>
          </div>
          <div className="flex items-center gap-3 no-print">
            <button
              type="button"
              onClick={() =>
                triggerPrint(
                  cartItemsResolved.length > 0
                    ? `${db.settings.companyName} - Sale Quote`
                    : `${db.settings.companyName} - POS Price List`
                )
              }
              className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {cartItemsResolved.length > 0 ? 'Print Quote' : 'Print Price List'}
            </button>
            {(cart.length > 0 || customerName || customerPhone || amountPaidInput || discountInput !== '0' || checkoutError) && (
              <button
                type="button"
                onClick={() => {
                  setCart([]);
                  setDiscountInput('0');
                  setAmountPaidInput('');
                  setPaymentMethod('Cash');
                  setCustomerName('');
                  setCustomerPhone('');
                  setNotes('');
                  setCheckoutError('');
                }}
                className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
              >
                Clear sale
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleCheckout} className="p-5 space-y-5">
          {checkoutError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{checkoutError}</span>
            </div>
          )}

          {/* Cart Items */}
          {cartItemsResolved.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm text-slate-500">
                Select products from the list to build a receipt.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1 print-expand">
              {cartItemsResolved.map(({ product, quantity, lineTotal }) => (
                <div key={product.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {product.name}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      {formatCurrency(product.sellingPrice, currency)} × {quantity} <span className="no-print">· Stock: {product.quantity}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => updateLineQty(product.id, quantity - 1)}
                      aria-label={`Decrease quantity for ${product.name}`}
                      className="h-8 w-8 rounded border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={product.quantity}
                      value={quantity}
                      aria-label={`Quantity for ${product.name}`}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!Number.isNaN(val)) updateLineQty(product.id, val);
                      }}
                      className="h-8 w-14 rounded border border-slate-300 text-center font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => updateLineQty(product.id, quantity + 1)}
                      aria-label={`Increase quantity for ${product.name}`}
                      className="h-8 w-8 rounded border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLine(product.id)}
                      aria-label={`Remove ${product.name} from cart`}
                      className="h-8 w-8 rounded text-slate-400 hover:text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="w-24 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatCurrency(lineTotal, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Customer Details (Optional) */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 no-print">
            <div>
              <label htmlFor="pos-cust-name" className="block text-xs font-medium text-slate-600 mb-1">
                Customer Name (Optional)
              </label>
              <input
                id="pos-cust-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in customer"
                className="w-full h-9 rounded-lg border border-slate-300 px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="pos-cust-phone" className="block text-xs font-medium text-slate-600 mb-1">
                Phone (Optional)
              </label>
              <input
                id="pos-cust-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="024 XXX XXXX"
                className="w-full h-9 rounded-lg border border-slate-300 px-3 text-xs font-mono"
              />
            </div>
          </div>

          {/* Payment Method & Totals */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="no-print">
              <label htmlFor="pos-pay-method" className="block text-xs font-medium text-slate-700 mb-1.5">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`h-9 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      paymentMethod === method
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-sm pt-2">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(totals.subtotal, currency)}
                </span>
              </div>

              {isAdmin && (
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="pos-discount" className="text-slate-600">
                    Discount ({currency})
                  </label>
                  <input
                    id="pos-discount"
                    type="number"
                    min="0"
                    step="0.01"
                    max={totals.subtotal}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    className="w-32 h-8 rounded border border-slate-300 px-2.5 text-right font-mono text-sm"
                  />
                </div>
              )}

              <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Amount</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(totals.totalAmount, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <label htmlFor="pos-paid" className="text-slate-700 font-medium">
                  Amount Paid ({currency})
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={fillExactAmount}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 cursor-pointer"
                  >
                    Exact
                  </button>
                  <input
                    id="pos-paid"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                    placeholder={totals.totalAmount.toFixed(2)}
                    className="w-32 h-9 rounded-lg border border-slate-300 px-2.5 text-right font-mono text-sm font-semibold"
                  />
                </div>
              </div>

              {parsedAmountPaid > 0 && (
                <div className="flex justify-between text-sm pt-1">
                  <span className={totals.balanceDue > 0 ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
                    {totals.balanceDue > 0 ? 'Balance Due' : 'Change Due'}
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      totals.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatCurrency(
                      totals.balanceDue > 0 ? totals.balanceDue : totals.changeGiven,
                      currency
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={cartItemsResolved.length === 0 || isSubmitting}
            className="no-print w-full h-11 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Complete Sale &amp; Generate Receipt
          </button>
        </form>
      </div>
      </div>
    </div>
  );
}
