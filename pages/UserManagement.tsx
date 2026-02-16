
import React, { useState } from 'react';
import { User, Shield, Trash2, Plus, Check, Edit2, ChevronDown, ChevronRight } from 'lucide-react';
import { getUsers, createUser, deleteUser, updateUser } from '../services/erpService';
import { User as UserType, ModuleType } from '../types';
import { useNotification } from '../contexts/NotificationContext';

const MODULE_STRUCTURE = [
  {
    id: 'DASHBOARD',
    label: 'Dashboard',
    subModules: []
  },
  {
    id: 'SALES',
    label: 'Sales',
    subModules: [
      { id: 'SALES_PARTNERS', label: 'Customers' },
      { id: 'SALES_INVOICES', label: 'Invoices' },
      { id: 'SALES_QUOTATIONS', label: 'Quotations' },
      { id: 'SALES_LEDGER', label: 'Customer Ledger' },
      { id: 'SALES_DAILY_REPORT', label: 'Daily Sales Report' }
    ]
  },
  {
    id: 'PURCHASE',
    label: 'Purchase',
    subModules: [
      { id: 'PURCHASE_PARTNERS', label: 'Suppliers' },
      { id: 'PURCHASE_INVOICES', label: 'Bills' },
      { id: 'PURCHASE_LEDGER', label: 'Supplier Ledger' },
      { id: 'PURCHASE_DAILY_REPORT', label: 'Daily Purchase Report' }
    ]
  },
  {
    id: 'CLAIM',
    label: 'Claims',
    subModules: [
      { id: 'CLAIM_ACCOUNTS', label: 'Claim Accounts' },
      { id: 'CLAIM_CUSTOMER', label: 'Customer Claims' },
      { id: 'CLAIM_RECEIVED', label: 'Company Received' },
      { id: 'CLAIM_REPORT', label: 'Reports' }
    ]
  },
  {
    id: 'INVENTORY',
    label: 'Inventory',
    subModules: [
      { id: 'INVENTORY_LIST', label: 'Stock List' },
      { id: 'INVENTORY_REPORT', label: 'Reports' },
      { id: 'INVENTORY_LEDGER', label: 'Item Ledger' },
      { id: 'INVENTORY_BRANDS', label: 'Brands' }
    ]
  },
  {
    id: 'ACCOUNTING',
    label: 'Accounting',
    subModules: [
      { id: 'ACCOUNTING_GL', label: 'General Ledger' }
    ]
  },
  {
    id: 'FINANCIAL',
    label: 'Financial',
    subModules: [
      { id: 'FINANCIAL_CASH', label: 'Cash Book' },
      { id: 'FINANCIAL_BANK', label: 'Bank Book' }
    ]
  },
  {
    id: 'REPORTS',
    label: 'Reports',
    subModules: [
      { id: 'REPORTS_BS', label: 'Balance Sheet' },
      { id: 'REPORTS_PL', label: 'Profit & Loss' },
      { id: 'REPORTS_RECONCILIATION', label: 'Reconciliation' }
    ]
  },
  { id: 'USERS', label: 'User Management', subModules: [] },
  { id: 'COMPANY_PROFILE', label: 'Company Profile', subModules: [] },
  { id: 'SYNC_SETTINGS', label: 'Sync Settings', subModules: [] }
];

// Flatten for utility usage
const ALL_PERMISSIONS = MODULE_STRUCTURE.flatMap(m => [m.id, ...m.subModules.map(s => s.id)]);

const UserManagement = () => {
  const [users, setUsers] = useState<UserType[]>(getUsers());
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { showNotification } = useNotification();

  const isSuperAdmin = editingId === 'admin_001';

  // Form State
  const [formData, setFormData] = useState<{
    username: string;
    password: string;
    role: 'ADMIN' | 'USER';
    permissions: ModuleType[];
    validDays: string;
    noExpiry: boolean;
  }>({
    username: '',
    password: '',
    role: 'USER',
    permissions: [],
    validDays: '30',
    noExpiry: false
  });

  const handleCreateOrUpdate = async () => {
    if (!formData.username || !formData.password) {
      showNotification('Username and password are required', 'ERROR');
      return;
    }

    let validUntil: string | undefined = undefined;
    const isSuperAdmin = editingId === 'admin_001';

    if (!isSuperAdmin && !formData.noExpiry && formData.validDays) {
      const days = parseInt(formData.validDays);
      if (!isNaN(days) && days > 0) {
        validUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      }
    }

    try {
      const userData = {
        username: formData.username,
        password: formData.password,
        role: formData.role,
        permissions: isSuperAdmin ? [...ALL_PERMISSIONS] : formData.permissions,
        validUntil
      };

      if (editingId) {
        await updateUser({ ...userData, id: editingId } as UserType);
        showNotification('User updated successfully', 'SUCCESS');
      } else {
        await createUser(userData);
        showNotification('User created successfully', 'SUCCESS');
      }
      setUsers([...getUsers()]);
      setShowForm(false);
      setEditingId(null);
      setFormData({ username: '', password: '', role: 'USER', permissions: [], validDays: '30', noExpiry: false });
    } catch (err: any) {
      showNotification(err.message, 'ERROR');
    }
  };

  const handleEdit = (user: UserType) => {
    let days = '30';
    let noExp = true;

    if (user.validUntil) {
      const diff = new Date(user.validUntil).getTime() - Date.now();
      const d = Math.ceil(diff / (1000 * 60 * 60 * 24));
      days = d > 0 ? d.toString() : '0';
      noExp = false;
    }

    setFormData({
      username: user.username,
      password: user.password,
      role: user.role,
      permissions: [...user.permissions],
      validDays: days,
      noExpiry: noExp
    });
    setEditingId(user.id);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    try {
      if ((window as any).confirm('Are you sure you want to delete this user?')) {
        deleteUser(id);
        setUsers([...getUsers()]);
        showNotification('User deleted successfully', 'SUCCESS');
      }
    } catch (err: any) {
      showNotification(err.message, 'ERROR');
    }
  };

  const togglePermission = (module: ModuleType) => {
    setFormData(prev => {
      const perms = prev.permissions.includes(module)
        ? prev.permissions.filter(p => p !== module)
        : [...prev.permissions, module];
      return { ...prev, permissions: perms };
    });
  };

  const toggleGroup = (mainModuleId: string, subIds: string[]) => {
    const isMainChecked = formData.permissions.includes(mainModuleId);

    setFormData(prev => {
      let newPerms = [...prev.permissions];

      if (isMainChecked) {
        // Uncheck Main -> Uncheck All Sub
        newPerms = newPerms.filter(p => p !== mainModuleId && !subIds.includes(p));
      } else {
        // Check Main -> Check All Sub (Optional convenience)
        // Or just check Main. Let's check Main + All Sub for convenience
        newPerms.push(mainModuleId);
        subIds.forEach(s => {
          if (!newPerms.includes(s)) newPerms.push(s);
        });
      }
      return { ...prev, permissions: newPerms };
    });
  };

  const toggleSelectAll = () => {
    if (formData.permissions.length === ALL_PERMISSIONS.length) {
      setFormData(prev => ({ ...prev, permissions: [] }));
    } else {
      setFormData(prev => ({ ...prev, permissions: [...ALL_PERMISSIONS] }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">User Management</h2>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData({ username: '', password: '', role: 'USER', permissions: [], validDays: '30', noExpiry: false });
            setShowForm(!showForm);
          }}
          className="flex items-center bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus size={18} className="mr-2" />
          Add User
        </button>
      </div>

      {showForm && (
        <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-6">
          <h3 className="font-semibold mb-4 text-lg text-gray-800">{editingId ? 'Edit User' : 'Create New User'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input
                autoComplete="off"
                className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                value={formData.username}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, username: (e.target as any).value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                autoComplete="new-password"
                className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                value={formData.password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, password: (e.target as any).value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <select
                className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none bg-white disabled:opacity-50 disabled:bg-gray-50"
                value={isSuperAdmin ? 'ADMIN' : formData.role}
                disabled={isSuperAdmin}
                onChange={(e) => setFormData({ ...formData, role: (e.target as any).value })}
              >
                <option value="USER">Standard User</option>
                <option value="ADMIN">Administrator</option>
              </select>
              {isSuperAdmin && <p className="text-[10px] text-blue-600 mt-1 font-medium">Role is locked for Super Admin</p>}
            </div>

            {/* Validity Settings */}
            <div className="flex flex-col justify-center">
              <div className="flex items-center mb-2">
                <input
                  type="checkbox"
                  id="noExpiry"
                  checked={editingId === 'admin_001' ? true : formData.noExpiry}
                  disabled={editingId === 'admin_001'}
                  onChange={(e) => setFormData({ ...formData, noExpiry: e.target.checked })}
                  className="mr-2 h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 disabled:opacity-50"
                />
                <label htmlFor="noExpiry" className={`text-sm font-medium ${editingId === 'admin_001' ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>
                  Can't Expire (Permanent) {editingId === 'admin_001' && <span className="text-[10px] text-slate-400 font-normal ml-1">(Enforced for Super Admin)</span>}
                </label>
              </div>

              {!(editingId === 'admin_001' ? true : formData.noExpiry) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Valid For (Days)</label>
                  <input
                    type="number"
                    min="1"
                    className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                    value={formData.validDays}
                    onChange={(e) => setFormData({ ...formData, validDays: e.target.value })}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mb-6">
            <div className="flex justify-between items-center mb-3 border-b border-gray-100 pb-2">
              <label className="block text-sm font-bold text-gray-700">Module Permissions</label>
              {!isSuperAdmin && (
                <div className="flex space-x-4 text-xs">
                  <button onClick={() => setFormData(prev => ({ ...prev, permissions: [...ALL_PERMISSIONS] }))} className="text-blue-600 hover:underline">Select All</button>
                  <button onClick={() => setFormData(prev => ({ ...prev, permissions: [] }))} className="text-gray-500 hover:underline">Clear All</button>
                </div>
              )}
            </div>

            <div className={`grid grid-cols-1 lg:grid-cols-2 gap-3 max-h-[350px] overflow-y-auto pr-1 custom-scrollbar ${isSuperAdmin ? 'opacity-70 pointer-events-none' : ''}`}>
              {MODULE_STRUCTURE.map(group => {
                const isMainChecked = isSuperAdmin ? true : formData.permissions.includes(group.id);
                const subModules = group.subModules;
                const activeSubCount = isSuperAdmin ? subModules.length : subModules.filter(s => formData.permissions.includes(s.id)).length;

                return (
                  <div key={group.id} className={`border rounded-md overflow-hidden transition-all ${isMainChecked ? 'border-blue-200 bg-blue-50/30' : 'border-gray-200 bg-white'}`}>
                    {/* Main Module Header */}
                    <div
                      className="flex items-center justify-between p-2.5 cursor-pointer hover:bg-gray-50/80 transition-colors"
                      onClick={() => toggleGroup(group.id, subModules.map(s => s.id))}
                    >
                      <div className="flex items-center flex-1">
                        <div className={`w-4 h-4 rounded border mr-2.5 flex items-center justify-center transition-colors ${isMainChecked ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'
                          }`}>
                          {isMainChecked && <Check size={10} className="text-white" />}
                        </div>
                        <span className={`text-sm font-semibold ${isMainChecked ? 'text-blue-800' : 'text-gray-700'}`}>{group.label}</span>
                      </div>
                      {subModules.length > 0 && (
                        <div className="flex items-center">
                          {activeSubCount > 0 && (
                            <span className="text-[10px] font-medium bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full mr-2">
                              {activeSubCount}/{subModules.length}
                            </span>
                          )}
                          <ChevronDown size={14} className={`text-gray-400 transition-transform ${isMainChecked ? 'rotate-180' : ''}`} />
                        </div>
                      )}
                    </div>

                    {/* Sub Modules */}
                    {subModules.length > 0 && isMainChecked && (
                      <div className="px-3 pb-3 pt-1 grid grid-cols-2 gap-2 animate-in slide-in-from-top-1 duration-200">
                        {subModules.map(sub => {
                          const isSubChecked = isSuperAdmin ? true : formData.permissions.includes(sub.id);
                          return (
                            <div
                              key={sub.id}
                              onClick={(e) => { e.stopPropagation(); !isSuperAdmin && togglePermission(sub.id); }}
                              className={`flex items-center cursor-pointer p-1.5 rounded border transition-all ${isSubChecked ? 'bg-white border-blue-200 shadow-sm' : 'border-transparent hover:bg-gray-100'
                                }`}
                            >
                              <div className={`w-3.5 h-3.5 rounded border mr-2 flex items-center justify-center flex-shrink-0 ${isSubChecked ? 'bg-blue-500 border-blue-500' : 'bg-white border-gray-300'
                                }`}>
                                {isSubChecked && <Check size={8} className="text-white" />}
                              </div>
                              <span className={`text-xs ${isSubChecked ? 'text-blue-900 font-medium' : 'text-gray-600'}`}>{sub.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateOrUpdate}
              className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 shadow-sm"
            >
              {editingId ? 'Update User' : 'Save User'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-4">
        {users.map((u) => (
          <div key={u.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center">
                <div className="bg-blue-100 p-2.5 rounded-full mr-3 text-blue-600">
                  <User size={20} />
                </div>
                <div>
                  <div className="font-bold text-slate-900">{u.username}</div>
                  <div className="text-[10px] text-slate-500 font-mono uppercase tracking-tighter">ID: {u.id}</div>
                </div>
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => handleEdit(u)}
                  className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                >
                  <Edit2 size={18} />
                </button>
                <button
                  onClick={() => handleDelete(u.id)}
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  disabled={u.id === 'admin_001'}
                >
                  <Trash2 size={18} className={u.id === 'admin_001' ? 'opacity-30' : ''} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Role</span>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${u.role === 'ADMIN' ? 'bg-purple-100 text-purple-800' : 'bg-green-100 text-green-800'
                  }`}>
                  {u.role}
                </span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Validity</span>
                <div className="text-xs">
                  {u.validUntil ? (
                    <span className="text-orange-600 font-bold">
                      {new Date(u.validUntil).toLocaleDateString()}
                    </span>
                  ) : (
                    <span className="text-emerald-600 font-bold flex items-center">
                      <Check size={12} className="mr-1" /> Permanent
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Permissions Summary</span>
              <div className="flex flex-wrap gap-1.5">
                {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).slice(0, 5).map(m => (
                  <span key={m.id} className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 uppercase">
                    {m.label}
                  </span>
                ))}
                {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length > 5 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 uppercase">
                    +{MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length - 5}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
        {users.length === 0 && (
          <div className="p-8 text-center text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
            No users found.
          </div>
        )}
      </div>

      <div className="hidden lg:block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-white text-gray-500 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-xs font-medium uppercase">User</th>
                <th className="px-6 py-3 text-xs font-medium uppercase">Role</th>
                <th className="px-6 py-3 text-xs font-medium uppercase">Validity</th>
                <th className="px-6 py-3 text-xs font-medium uppercase">Permissions Summary</th>
                <th className="px-6 py-3 text-xs font-medium uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50/50">
                  <td className="px-6 py-4">
                    <div className="flex items-center">
                      <div className="bg-blue-100 p-2 rounded-full mr-3 text-blue-600">
                        <User size={18} />
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">{u.username}</div>
                        <div className="text-xs text-gray-500 font-mono">ID: {u.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${u.role === 'ADMIN' ? 'bg-purple-100 text-purple-800' : 'bg-green-100 text-green-800'
                      }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {u.validUntil ? (
                      <span className="text-orange-600 font-medium">
                        Expires: {new Date(u.validUntil).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="text-green-600 font-medium flex items-center">
                        <Check size={14} className="mr-1" /> Permanent
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).slice(0, 4).map(m => (
                        <span key={m.id} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                          {m.label}
                        </span>
                      ))}
                      {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length > 4 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                          +{MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length - 4} more
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => handleEdit(u)}
                        className="text-gray-400 hover:text-blue-600 transition-colors"
                        title="Edit User"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button
                        onClick={() => handleDelete(u.id)}
                        className="text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete User"
                        disabled={u.id === 'admin_001'}
                      >
                        <Trash2 size={18} className={u.id === 'admin_001' ? 'opacity-30 cursor-not-allowed' : ''} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UserManagement;
