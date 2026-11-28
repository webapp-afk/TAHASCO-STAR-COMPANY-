import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  Plus,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Printer,
  Mail,
  Send,
  AlertTriangle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { PrintHeader } from './PrintHeader';
import type { CompanySettings, EmailAlertLog } from '../types/erp';
import { formatDateTime, toLocalDateKey } from '../utils/erpLogic';
import { collectLowStockAlertItems, isValidEmailAddress } from '../utils/lowStockEmailService';
import { DEFAULT_RECEIPT_FOOTER } from '../services/storageService';
import { triggerPrint } from '../utils/printHelper';

interface EmailServiceStatus {
  configured: boolean;
  smtpHostSet: boolean;
  smtpPort: number;
  fromConfigured: boolean;
  adminOverrideSet: boolean;
}

export function SettingsView() {
  const {
    db,
    updateSettings,
    addCategory,
    sendManualLowStockSummary,
    clearEmailAlertLogs,
    importDatabaseJson,
    resetDemoData,
    clearBusinessRecords,
    pushToast,
  } = useErp();

  const [form, setForm] = useState<CompanySettings>({
    ...db.settings,
    lowStockEmailEnabled: db.settings.lowStockEmailEnabled ?? true,
    adminAlertEmail: db.settings.adminAlertEmail ?? db.settings.email,
  });
  const [savedBanner, setSavedBanner] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailServiceStatus | null>(null);
  const [sendingSummary, setSendingSummary] = useState(false);
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [catError, setCatError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/alerts/email-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: EmailServiceStatus | null) => {
        if (active && data) setEmailStatus(data);
      })
      .catch(() => {
        // leave status null if server probe unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const flaggedLowStockItems = useMemo(
    () => collectLowStockAlertItems(db.products, form.defaultLowStockThreshold),
    [db.products, form.defaultLowStockThreshold]
  );

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedAlertEmail = (form.adminAlertEmail || '').trim();
    if (form.lowStockEmailEnabled !== false && cleanedAlertEmail && !isValidEmailAddress(cleanedAlertEmail)) {
      pushToast({
        tone: 'error',
        title: 'Invalid alert email',
        message: 'Enter a valid administrator email address for low-stock alerts.',
      });
      return;
    }
    updateSettings({
      ...form,
      lastLowStockEmailSignature: db.settings.lastLowStockEmailSignature,
      companyName: form.companyName.trim() || 'TAHASCO STAR COMPANY',
      currencySymbol: form.currencySymbol.trim() || 'GHS',
      currencyCode: form.currencyCode.trim() || 'GHS',
      receiptFooter: form.receiptFooter.trim() || DEFAULT_RECEIPT_FOOTER,
      adminAlertEmail: cleanedAlertEmail || form.email.trim(),
    });
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleSendManualSummary = async () => {
    setSendingSummary(true);
    try {
      await sendManualLowStockSummary();
    } finally {
      setSendingSummary(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');
    const res = addCategory(newCategoryName, newCategoryDesc);
    if (res.ok === false) {
      setCatError(res.error);
      return;
    }
    setNewCategoryName('');
    setNewCategoryDesc('');
  };

  const handleExportBackup = () => {
    const json = JSON.stringify(db, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tahasca-erp-backup-${toLocalDateKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ tone: 'success', title: 'Backup exported', message: 'Local storage snapshot downloaded.' });
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = importDatabaseJson(reader.result);
        if (res.ok === false) {
          pushToast({ tone: 'error', title: 'Restore failed', message: res.error });
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <PrintHeader
        title="Company Configuration & Product Categories"
        subtitle={`${db.categories.length} configured categories · Currency: ${db.settings.currencyCode}`}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            Company Settings &amp; Storage
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure company identity, receipt contact details, inventory categories, and local backup.
          </p>
        </div>

        <button
          type="button"
          onClick={() => triggerPrint(`${db.settings.companyName} - Company Configuration`)}
          className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print Summary
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Company Profile & Receipt Settings */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-display font-bold text-slate-900 mb-4">
            Company Profile &amp; Receipt Details
          </h2>

          {savedBanner && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Settings saved to local storage.</span>
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="set-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Company Name
                </label>
                <input
                  id="set-name"
                  type="text"
                  required
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold"
                />
              </div>

              <div>
                <label htmlFor="set-phone" className="block text-sm font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="set-phone"
                  type="text"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>

              <div>
                <label htmlFor="set-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Company Email
                </label>
                <input
                  id="set-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="set-addr" className="block text-sm font-medium text-slate-700 mb-1">
                  Business Address
                </label>
                <input
                  id="set-addr"
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="set-curr" className="block text-sm font-medium text-slate-700 mb-1">
                  Currency Symbol (Default: GHS)
                </label>
                <input
                  id="set-curr"
                  type="text"
                  required
                  value={form.currencySymbol}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      currencySymbol: e.target.value,
                      currencyCode: e.target.value,
                    })
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>

              <div>
                <label htmlFor="set-thresh" className="block text-sm font-medium text-slate-700 mb-1">
                  Default Low-Stock Threshold
                </label>
                <input
                  id="set-thresh"
                  type="number"
                  min="1"
                  required
                  value={form.defaultLowStockThreshold}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      defaultLowStockThreshold: Math.max(1, Number(e.target.value) || 5),
                    })
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>

              <div className="sm:col-span-2 no-print">
                <label htmlFor="set-logo" className="block text-sm font-medium text-slate-700 mb-1">
                  Company Logo (Optional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    id="set-logo"
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-slate-50 file:text-xs file:font-medium"
                  />
                  {form.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, logoDataUrl: undefined })}
                      className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                    >
                      Remove custom logo
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="set-footer" className="block text-sm font-medium text-slate-700 mb-1">
                  Receipt Footer Message
                </label>
                <textarea
                  id="set-footer"
                  rows={2}
                  value={form.receiptFooter}
                  placeholder={DEFAULT_RECEIPT_FOOTER}
                  onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#0A2259]" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Automated Low-Stock Email Alerts
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                      emailStatus?.configured
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    {emailStatus?.configured
                      ? 'SMTP Transport Ready'
                      : 'Outbox Mode (Set SMTP_* env vars for external email)'}
                  </span>
                </div>

                <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    id="set-lowstock-email-enabled"
                    type="checkbox"
                    checked={form.lowStockEmailEnabled !== false}
                    onChange={(e) =>
                      setForm({ ...form, lowStockEmailEnabled: e.target.checked })
                    }
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0A2259]"
                  />
                  <span>
                    Automatically send a summary email to the administrator whenever products fall below their minimum stock threshold.
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label htmlFor="set-admin-alert-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Administrator Alert Email
                    </label>
                    <input
                      id="set-admin-alert-email"
                      type="email"
                      value={form.adminAlertEmail ?? ''}
                      onChange={(e) => setForm({ ...form, adminAlertEmail: e.target.value })}
                      placeholder={form.email}
                      className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                  <div className="no-print">
                    <button
                      type="button"
                      onClick={handleSendManualSummary}
                      disabled={sendingSummary || flaggedLowStockItems.length === 0}
                      className="w-full h-9 px-3.5 rounded-lg bg-[#0A2259] hover:bg-[#081B47] disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingSummary
                        ? 'Sending Summary...'
                        : `Send Summary Email Now (${flaggedLowStockItems.length})`}
                    </button>
                  </div>
                </div>

                {flaggedLowStockItems.length > 0 ? (
                  <p className="text-xs text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {flaggedLowStockItems.length} item{flaggedLowStockItems.length === 1 ? '' : 's'} currently at or below minimum stock threshold.
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-emerald-700">
                    All inventory items are currently above minimum stock levels.
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2 no-print">
              <button
                type="submit"
                className="h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Save Company Settings
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Categories + Local Storage Backup */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-display font-bold text-slate-900 mb-3">
              Product Categories
            </h2>

            {catError && (
              <p className="mb-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2">
                {catError}
              </p>
            )}

            <form onSubmit={handleAddCategory} className="space-y-2.5 mb-4 no-print">
              <input
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category name"
                aria-label="New category name"
                className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
              />
              <input
                type="text"
                value={newCategoryDesc}
                onChange={(e) => setNewCategoryDesc(e.target.value)}
                placeholder="Description (optional)"
                aria-label="Category description"
                className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
              />
              <button
                type="submit"
                className="w-full h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Category
              </button>
            </form>

            <ul className="divide-y divide-slate-100 text-sm max-h-48 overflow-y-auto print-expand">
              {db.categories.map((cat) => (
                <li key={cat.id} className="py-2">
                  <p className="font-medium text-slate-900">{cat.name}</p>
                  {cat.description && (
                    <p className="text-xs text-slate-500">{cat.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 no-print">
            <h2 className="text-base font-display font-bold text-slate-900">
              Local Storage Backup &amp; Data
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              All inventory, sales, receipts, expenses, and user accounts are persisted automatically in browser local storage. Export a JSON snapshot anytime for safekeeping.
            </p>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleExportBackup}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Full Backup (.json)
              </button>

              <label className="w-full h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Restore From Backup (.json)
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={resetDemoData}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Sample Business Data
              </button>

              <button
                type="button"
                onClick={clearBusinessRecords}
                className="w-full h-9 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Products, Sales &amp; Expenses
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Low-Stock Summary Email Dispatch & Outbox Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              Low-Stock Alert Email Log
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Automated and manual low-stock summary emails dispatched to the administrator.
            </p>
          </div>
          {db.emailAlertLogs.length > 0 && (
            <button
              type="button"
              onClick={clearEmailAlertLogs}
              className="no-print h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Email Log
            </button>
          )}
        </div>

        {db.emailAlertLogs.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-500">
            No low-stock summary emails dispatched yet. An automated summary email triggers whenever a product drops below its minimum stock threshold.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {db.emailAlertLogs.map((log: EmailAlertLog) => {
              const isExpanded = expandedEmailId === log.id;
              return (
                <div key={log.id} className="px-6 py-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            log.deliveryMode === 'smtp_sent'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : log.deliveryMode === 'outbox_logged'
                              ? 'bg-blue-50 border-blue-200 text-[#0A2259]'
                              : 'bg-red-50 border-red-200 text-red-700'
                          }`}
                        >
                          {log.deliveryMode === 'smtp_sent'
                            ? 'Sent via SMTP'
                            : log.deliveryMode === 'outbox_logged'
                            ? 'Outbox Logged'
                            : 'Delivery Failed'}
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          {formatDateTime(log.createdAt)}
                        </span>
                        <span className="text-xs text-slate-500">
                          To: <strong className="text-slate-800">{log.recipientEmail}</strong>
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{log.subject}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {log.triggerReason} · {log.itemCount} item{log.itemCount === 1 ? '' : 's'} ({log.skus.join(', ')})
                      </p>
                      {log.errorMessage && (
                        <p className="text-xs text-red-600 mt-1">{log.errorMessage}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedEmailId(isExpanded ? null : log.id)}
                      className="no-print h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer shrink-0"
                    >
                      {isExpanded ? 'Hide Email Body' : 'View Email Body'}
                    </button>
                  </div>
                  {isExpanded && (
                    <pre className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 whitespace-pre-wrap overflow-x-auto">
                      {log.bodyText}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
