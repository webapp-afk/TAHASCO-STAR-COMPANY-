import React, { useState } from 'react';
import { UserPlus, Pencil, X, ShieldCheck, UserCheck, AlertCircle, Trash2, Printer } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ConfirmClearModal } from './ConfirmClearModal';
import { PrintHeader } from './PrintHeader';
import type { User, UserRole } from '../types/erp';
import { formatDateShort } from '../utils/erpLogic';
import { triggerPrint } from '../utils/printHelper';

export function UsersView() {
  const { db, currentUser, createUser, updateUser, clearUsersKeepCurrent } = useErp();

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('sales_staff');
  const [active, setActive] = useState(true);
  const [password, setPassword] = useState('');

  const openCreate = () => {
    setEditingUser(null);
    setName('');
    setUsername('');
    setEmail('');
    setRole('sales_staff');
    setActive(true);
    setPassword('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (user: User) => {
    setEditingUser(user);
    setName(user.name);
    setUsername(user.username);
    setEmail(user.email);
    setRole(user.role);
    setActive(user.active);
    setPassword('');
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (editingUser) {
      const res = updateUser(editingUser.id, {
        name,
        username,
        email,
        role,
        active,
        newPassword: password.trim() || undefined,
      });
      if (res.ok === false) {
        setError(res.error);
        return;
      }
      setModalOpen(false);
    } else {
      const res = createUser({
        name,
        username,
        email,
        role,
        active,
        password,
      });
      if (res.ok === false) {
        setError(res.error);
        return;
      }
      setModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <PrintHeader
        title="Staff Accounts & Role Directory"
        subtitle={`${db.users.length} registered workspace user${db.users.length === 1 ? '' : 's'}.`}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            Users &amp; Role Access Control
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage administrator and sales staff accounts, credentials, and active status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => triggerPrint(`${db.settings.companyName} - Staff Directory`)}
            className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Staff List
          </button>
          <button
            type="button"
            disabled={db.users.length <= 1}
            onClick={() => setConfirmClearOpen(true)}
            className="h-10 px-3.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Clear Other Users
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add User
          </button>
        </div>
      </div>

      {/* Role Summary Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            <span>Administrator Role</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Full system access: add/edit/delete inventory, manage stock adjustments, view all sales and financial reports, record expenses, manage user accounts, and configure company settings.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <UserCheck className="w-4 h-4 text-emerald-700" />
            <span>Sales Staff Role</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            POS terminal access: view available stock, process customer sales, generate and print 80mm/A4 receipts, and review their own sales history. Restricted from editing inventory, expenses, users, and settings.
          </p>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left font-medium px-5 py-3">Staff Name</th>
                <th className="text-left font-medium px-4 py-3">Username &amp; Email</th>
                <th className="text-left font-medium px-4 py-3">Role</th>
                <th className="text-left font-medium px-4 py-3">Status</th>
                <th className="text-left font-medium px-4 py-3">Created</th>
                <th className="text-right font-medium px-5 py-3 no-print">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.users.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {user.name}
                    {currentUser?.id === user.id && (
                      <span className="ml-2 text-xs font-normal text-blue-700">(You)</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs text-slate-800">{user.username}</div>
                    <div className="text-xs text-slate-500">{user.email}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {user.role === 'admin' ? 'Administrator' : 'Sales Staff'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-semibold ${
                        user.active ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {user.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {formatDateShort(user.createdAt)}
                  </td>
                  <td className="px-5 py-3 text-right no-print">
                    <button
                      type="button"
                      onClick={() => openEdit(user)}
                      aria-label={`Edit user ${user.name}`}
                      className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingUser ? 'Edit User' : 'Create New User'}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">
                {editingUser ? `Edit ${editingUser.name}` : 'Create Staff Account'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close user modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="usr-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  id="usr-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="usr-username" className="block text-sm font-medium text-slate-700 mb-1">
                    Username *
                  </label>
                  <input
                    id="usr-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="usr-role" className="block text-sm font-medium text-slate-700 mb-1">
                    Role *
                  </label>
                  <select
                    id="usr-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="sales_staff">Sales Staff</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="usr-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  id="usr-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="usr-pass" className="block text-sm font-medium text-slate-700 mb-1">
                  {editingUser ? 'New Password (leave blank to keep current)' : 'Password *'}
                </label>
                <input
                  id="usr-pass"
                  type="password"
                  required={!editingUser}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>Account active (can log in)</span>
              </label>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
                >
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmClearModal
        open={confirmClearOpen}
        title="Clear Other User Accounts?"
        description={`This removes all other staff and administrator accounts (${Math.max(0, db.users.length - 1)} account${db.users.length - 1 === 1 ? '' : 's'}) while keeping your currently signed-in account (${currentUser?.name ?? 'Admin'}) active.`}
        confirmLabel="Clear Other Users"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearUsersKeepCurrent();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
