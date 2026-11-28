import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  History,
  X,
  AlertTriangle,
  PackageX,
  CheckCircle2,
  Package,
  RotateCcw,
  Printer,
} from 'lucide-react';
import { useErp, type ProductInput } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import type { Product } from '../types/erp';
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
  getStockStatus,
} from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

type SortField = 'name' | 'sku' | 'quantity' | 'sellingPrice' | 'createdAt';
type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';

export function InventoryView() {
  const { db, isAdmin, addProduct, updateProduct, deleteProduct, setActiveRoute, clearInventory } = useErp();
  const currency = db.settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [formError, setFormError] = useState('');

  // Form fields
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState(db.categories[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [minStockLevel, setMinStockLevel] = useState(String(db.settings.defaultLowStockThreshold));
  const [supplier, setSupplier] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const categoryNameById = useMemo(() => {
    const m = new Map<string, string>();
    db.categories.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [db.categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.products
      .filter((p) => {
        if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) {
          return false;
        }
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) {
          return false;
        }
        if (stockFilter !== 'all') {
          const st = getStockStatus(p, db.settings.defaultLowStockThreshold);
          if (st !== stockFilter) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'name') cmp = a.name.localeCompare(b.name);
        else if (sortField === 'sku') cmp = a.sku.localeCompare(b.sku);
        else if (sortField === 'quantity') cmp = a.quantity - b.quantity;
        else if (sortField === 'sellingPrice') cmp = a.sellingPrice - b.sellingPrice;
        else if (sortField === 'createdAt')
          cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [db.products, search, categoryFilter, stockFilter, sortField, sortDir, db.settings.defaultLowStockThreshold]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setSku('');
    setCategoryId(db.categories[0]?.id ?? '');
    setDescription('');
    setCostPrice('');
    setSellingPrice('');
    setQuantity('0');
    setMinStockLevel(String(db.settings.defaultLowStockThreshold));
    setSupplier('');
    setImageUrl('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setSku(product.sku);
    setCategoryId(product.categoryId);
    setDescription(product.description ?? '');
    setCostPrice(String(product.costPrice));
    setSellingPrice(String(product.sellingPrice));
    setQuantity(String(product.quantity));
    setMinStockLevel(String(product.minStockLevel));
    setSupplier(product.supplier ?? '');
    setImageUrl(product.imageUrl ?? '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsedCost = Number(costPrice);
    const parsedSelling = Number(sellingPrice);
    const parsedQty = Number(quantity);
    const parsedMin = Number(minStockLevel);

    if (Number.isNaN(parsedCost) || Number.isNaN(parsedSelling)) {
      setFormError('Enter valid numeric prices.');
      return;
    }

    if (editingProduct) {
      const res = updateProduct(editingProduct.id, {
        name,
        sku,
        categoryId,
        description,
        costPrice: parsedCost,
        sellingPrice: parsedSelling,
        minStockLevel: parsedMin,
        supplier,
        imageUrl,
      });
      if (res.ok === false) {
        setFormError(res.error);
        return;
      }
      setFormOpen(false);
    } else {
      const payload: ProductInput = {
        name,
        sku,
        categoryId,
        description,
        costPrice: parsedCost,
        sellingPrice: parsedSelling,
        quantity: parsedQty,
        minStockLevel: parsedMin,
        supplier,
        imageUrl,
      };
      const res = addProduct(payload);
      if (res.ok === false) {
        setFormError(res.error);
        return;
      }
      setFormOpen(false);
    }
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const productHistory = useMemo(() => {
    if (!historyProduct) return [];
    return db.inventoryTransactions.filter((t) => t.productId === historyProduct.id);
  }, [db.inventoryTransactions, historyProduct]);

  const lowCount = db.products.filter(
    (p) => getStockStatus(p, db.settings.defaultLowStockThreshold) === 'low_stock'
  ).length;
  const outCount = db.products.filter(
    (p) => getStockStatus(p, db.settings.defaultLowStockThreshold) === 'out_of_stock'
  ).length;

  return (
    <div className="space-y-6">
      <div className={historyProduct ? 'no-print space-y-6' : 'space-y-6'}>
        <PrintHeader
          title="Product Inventory & Stock Levels Report"
          subtitle={`${filteredProducts.length} listed items (${db.products.length} total · ${lowCount} low stock · ${outCount} out of stock)`}
        />

        {/* Header & Primary Action */}
        <div className="flex flex-wrap items-center justify-between gap-4 no-print">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
              Product Inventory
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {db.products.length} products · {lowCount} low stock · {outCount} out of stock
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => triggerPrint(`${db.settings.companyName} - Product Inventory`)}
              className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Inventory
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveRoute('add-stock')}
                  className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium cursor-pointer"
                >
                  Adjust Stock
                </button>
                {db.products.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(true)}
                    className="h-10 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear Inventory
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Product
                </button>
              </>
            )}
          </div>
        </div>

        {/* Filters Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name or SKU..."
              aria-label="Search inventory by name or SKU"
              className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {db.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as SortField)}
              aria-label="Sort inventory by"
              className="flex-1 h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="name">Sort: Name</option>
              <option value="sku">Sort: SKU</option>
              <option value="quantity">Sort: Stock Qty</option>
              <option value="sellingPrice">Sort: Price</option>
              <option value="createdAt">Sort: Date Added</option>
            </select>
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              aria-label={`Sort direction ${sortDir === 'asc' ? 'ascending' : 'descending'}`}
              className="h-10 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-mono font-semibold text-slate-700 cursor-pointer"
            >
              {sortDir === 'asc' ? 'ASC' : 'DESC'}
            </button>
          </div>
        </div>

        {/* Segmented Stock Status Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Items' },
                { id: 'in_stock', label: 'In Stock' },
                { id: 'low_stock', label: `Low Stock (${lowCount})` },
                { id: 'out_of_stock', label: `Out of Stock (${outCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  stockFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {(search || categoryFilter !== 'all' || stockFilter !== 'all' || sortField !== 'name' || sortDir !== 'asc') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
                setStockFilter('all');
                setSortField('name');
                setSortDir('asc');
              }}
              className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-700">
              No products match the current filters.
            </p>
            {isAdmin && db.products.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-3 h-9 px-4 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Add First Product
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Product &amp; SKU</th>
                  <th className="text-left font-medium px-4 py-3">Category</th>
                  {isAdmin && <th className="text-right font-medium px-4 py-3">Cost Price</th>}
                  <th className="text-right font-medium px-4 py-3">Selling Price</th>
                  <th className="text-right font-medium px-4 py-3">In Stock</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-left font-medium px-4 py-3">Date Added</th>
                  <th className="text-right font-medium px-5 py-3 no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const status = getStockStatus(p, db.settings.defaultLowStockThreshold);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="h-9 w-9 rounded-md object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate max-w-[260px]">
                              {p.name}
                            </p>
                            <p className="text-xs font-mono text-slate-500">
                              {p.sku}
                              {p.supplier ? ` · ${p.supplier}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {categoryNameById.get(p.categoryId) ?? 'Uncategorized'}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                          {formatCurrency(p.costPrice, currency)}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(p.sellingPrice, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {p.quantity}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {status === 'out_of_stock' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <PackageX className="w-3.5 h-3.5" />
                            Out of Stock
                          </span>
                        ) : status === 'low_stock' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {formatDateShort(p.createdAt)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setHistoryProduct(p)}
                            aria-label={`View stock history for ${p.name}`}
                            title="Stock History"
                            className="p-2 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                aria-label={`Edit ${p.name}`}
                                title="Edit Product"
                                className="p-2 rounded-md text-slate-600 hover:bg-slate-100 hover:text-blue-700 cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingProduct(p)}
                                aria-label={`Delete ${p.name}`}
                                title="Delete Product"
                                className="p-2 rounded-md text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit Product' : 'Add New Product'}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-slate-900">
                {editingProduct ? `Edit ${editingProduct.name}` : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close product modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="prod-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ghacem Super Rapid Cement 50kg"
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prod-sku" className="block text-sm font-medium text-slate-700 mb-1">
                    Product ID / SKU *
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="e.g. TSC-CEM-050"
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm uppercase"
                  />
                </div>

                <div>
                  <label htmlFor="prod-cat" className="block text-sm font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    id="prod-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    {db.categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-cost" className="block text-sm font-medium text-slate-700 mb-1">
                    Cost Price ({currency}) *
                  </label>
                  <input
                    id="prod-cost"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prod-sell" className="block text-sm font-medium text-slate-700 mb-1">
                    Selling Price ({currency}) *
                  </label>
                  <input
                    id="prod-sell"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>

                {!editingProduct && (
                  <div>
                    <label htmlFor="prod-qty" className="block text-sm font-medium text-slate-700 mb-1">
                      Initial Stock Quantity *
                    </label>
                    <input
                      id="prod-qty"
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="prod-min" className="block text-sm font-medium text-slate-700 mb-1">
                    Minimum Stock Level *
                  </label>
                  <input
                    id="prod-min"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={minStockLevel}
                    onChange={(e) => setMinStockLevel(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>

                <div className={editingProduct ? '' : 'sm:col-span-2'}>
                  <label htmlFor="prod-supplier" className="block text-sm font-medium text-slate-700 mb-1">
                    Supplier (Optional)
                  </label>
                  <input
                    id="prod-supplier"
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="Supplier name"
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="prod-desc" className="block text-sm font-medium text-slate-700 mb-1">
                    Description (Optional)
                  </label>
                  <textarea
                    id="prod-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Product specifications or notes"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="prod-img" className="block text-sm font-medium text-slate-700 mb-1">
                    Product Image (Optional upload)
                  </label>
                  <input
                    id="prod-img"
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-slate-50 file:text-xs file:font-medium hover:file:bg-slate-100"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm product deletion"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-display font-bold text-slate-900">
              Delete product?
            </h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to remove <strong>{deletingProduct.name}</strong> ({deletingProduct.sku}) from inventory? Historical sales records will remain intact.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProduct(deletingProduct.id);
                  setDeletingProduct(null);
                }}
                className="h-10 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stock History Modal */}
      {historyProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Stock history for ${historyProduct.name}`}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:block print:static print:inset-auto print:bg-white print:p-0"
        >
          <div
            data-print-root="modal"
            className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full overflow-hidden shadow-xl print:max-w-none print:border-none print:shadow-none"
          >
            <PrintHeader
              title={`Stock Movement History — ${historyProduct.name}`}
              subtitle={`SKU: ${historyProduct.sku} · Current Stock on Hand: ${historyProduct.quantity} units`}
            />
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between no-print">
              <div>
                <h3 className="text-base font-display font-bold text-slate-900">
                  Stock Movement History
                </h3>
                <p className="text-xs text-slate-500">
                  {historyProduct.name} · {historyProduct.sku} · Current stock: {historyProduct.quantity}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerPrint(`${db.settings.companyName} - Stock History - ${historyProduct.sku}`)}
                  className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print History
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryProduct(null)}
                  aria-label="Close stock history modal"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto print-expand">
              {productHistory.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  No stock movements recorded for this item yet.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="text-left font-medium px-5 py-2.5">Date</th>
                      <th className="text-left font-medium px-4 py-2.5">Type</th>
                      <th className="text-right font-medium px-4 py-2.5">Change</th>
                      <th className="text-right font-medium px-4 py-2.5">Balance</th>
                      <th className="text-left font-medium px-5 py-2.5">Reason / Staff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productHistory.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-5 py-2.5 text-xs font-mono text-slate-500 whitespace-nowrap">
                          {formatDateTime(tx.createdAt)}
                        </td>
                        <td className="px-4 py-2.5 capitalize text-slate-700">{tx.type}</td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                            tx.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {tx.quantityDelta >= 0 ? `+${tx.quantityDelta}` : tx.quantityDelta}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {tx.newQty}
                        </td>
                        <td className="px-5 py-2.5 text-xs text-slate-600">
                          <div>{tx.reason}</div>
                          <div className="text-slate-400">{tx.userName}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear all inventory products?"
        description="This will remove all products and stock movement records from local storage. Past sales receipts will remain preserved."
        confirmLabel="Clear Inventory"
        onConfirm={() => {
          clearInventory();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
