
import React, { useState } from 'react';
import { User, Shield, Trash2, Plus, Check, Edit2, ChevronDown, ChevronRight, ArrowLeft } from 'lucide-react';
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between bg-white border border-slate-200 rounded-3xl p-4 md:p-8 no-print gap-6 shadow-premium mb-8">
        <div className="flex items-center space-x-3 md:space-x-5">
          {/* MOBILE BACK BUTTON */}
          <button 
            onClick={() => (window as any).navigateTo('DASHBOARD')}
            className="md:hidden w-10 h-10 flex items-center justify-center bg-slate-100 rounded-xl text-slate-600 active:scale-95 transition-all"
          >
            <ArrowLeft size={20} strokeWidth={3} />
          </button>

          <div className="bg-slate-900 p-2.5 md:p-3.5 rounded-2xl text-[#9146ff] shrink-0 shadow-2xl shadow-slate-900/20">
            <Shield size={22} className="md:w-7 md:h-7" strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="text-lg md:text-3xl font-black text-slate-800 tracking-tight leading-none uppercase">Access Control Hub</h2>
            <p className="hidden md:block text-xs text-slate-400 font-bold uppercase tracking-[0.2em] mt-2 italic">System privileges & operator protocols</p>
          </div>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData({ username: '', password: '', role: 'USER', permissions: [], validDays: '30', noExpiry: false });
            setShowForm(!showForm);
          }}
          className="h-12 px-8 bg-[#9146ff] text-white rounded-full text-[10px] md:text-xs font-black uppercase tracking-[0.2em] shadow-xl shadow-[#9146ff]/30 hover:shadow-[#9146ff]/50 hover:-translate-y-0.5 active:scale-95 transition-all flex items-center justify-center gap-3 group overflow-hidden relative shrink-0"
        >
          <Plus size={20} className="group-hover:rotate-90 transition-transform duration-500" />
          <span>Initialize New Operator</span>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-primary/30 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500"></div>
        </button>
      </div>

      {showForm && (
        <div className="erp-card bg-white p-6 md:p-8 mb-6 animate-in slide-in-from-top-4 duration-300">
          <h3 className="font-extrabold mb-6 text-lg text-slate-800 flex items-center">
            <div className="w-1.5 h-6 bg-primary rounded-full mr-3"></div>
            {editingId ? `Edit Access: ${formData.username}` : 'Create New System User'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">Username</label>
              <input
                autoComplete="off"
                className="erp-input p-3 text-sm font-bold shadow-sm"
                value={formData.username}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, username: (e.target as any).value })}
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">Initial Password</label>
              <input
                type="password"
                autoComplete="new-password"
                className="erp-input p-3 text-sm font-bold shadow-sm"
                value={formData.password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, password: (e.target as any).value })}
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">System Role</label>
              <select
                className="erp-input p-3 text-sm font-bold shadow-sm appearance-none bg-white"
                value={isSuperAdmin ? 'ADMIN' : formData.role}
                disabled={isSuperAdmin}
                onChange={(e) => setFormData({ ...formData, role: (e.target as any).value as 'ADMIN' | 'USER' })}
              >
                <option value="USER">Standard User</option>
                <option value="ADMIN">Administrator</option>
              </select>
              {isSuperAdmin && <p className="text-[9px] text-primary mt-1.5 ml-1 font-black uppercase tracking-wider italic">Role Locked for Super Admin</p>}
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
                    className="w-full border p-2 rounded focus:ring-[#9146ff] outline-none bg-white font-medium"
                    value={formData.validDays}
                    onChange={(e) => setFormData({ ...formData, validDays: e.target.value })}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mb-6">
            <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
              <label className="block text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Module Permissions Grid</label>
              {!isSuperAdmin && (
                <div className="flex space-x-4 text-[10px] font-black uppercase tracking-widest">
                  <button onClick={() => setFormData(prev => ({ ...prev, permissions: [...ALL_PERMISSIONS] }))} className="text-primary hover:text-primary/80 transition-colors">Select All</button>
                  <button onClick={() => setFormData(prev => ({ ...prev, permissions: [] }))} className="text-slate-400 hover:text-slate-600 transition-colors">Clear All</button>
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
                        <div className={`w-4 h-4 rounded border mr-2.5 flex items-center justify-center transition-colors ${isMainChecked ? 'bg-[#7c3aed] border-[#7c3aed]' : 'bg-white border-gray-300'
                          }`}>
                          {isMainChecked && <Check size={10} className="text-white" />}
                        </div>
                        <span className={`text-sm font-semibold ${isMainChecked ? 'text-[#7c3aed]' : 'text-gray-700'}`}>{group.label}</span>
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

          <div className="flex justify-end gap-2 md:gap-4 pt-6 border-t border-slate-100">
            <button
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="erp-button erp-button-outline px-4 md:px-6 py-2 md:py-2.5 text-[10px] md:text-xs font-black uppercase tracking-widest"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateOrUpdate}
              className="erp-button erp-button-primary px-6 md:px-10 py-2 md:py-2.5 text-[10px] md:text-xs font-black uppercase tracking-widest active:scale-95 shadow-lg shadow-primary/30"
            >
              {editingId ? 'Save' : 'Deploy'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-4">
        {users.map((u) => (
          <div key={u.id} className="erp-card p-5">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center">
                <div className="bg-primary/10 p-3 rounded-2xl mr-4 text-primary shadow-sm">
                  <User size={22} />
                </div>
                <div>
                  <div className="font-black text-slate-900 text-lg tracking-tight">{u.username}</div>
                  <div className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-widest">ID: {u.id}</div>
                </div>
              </div>
              <div className="flex space-x-1.5">
                <button
                  onClick={() => handleEdit(u)}
                  className="p-2.5 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-xl transition-all active:scale-90"
                >
                  <Edit2 size={20} />
                </button>
                <button
                  onClick={() => handleDelete(u.id)}
                  className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all active:scale-90"
                  disabled={u.id === 'admin_001'}
                >
                  <Trash2 size={20} className={u.id === 'admin_001' ? 'opacity-20 cursor-not-allowed' : ''} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-5">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 shadow-inner">
                <span className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Role Level</span>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest ${u.role === 'ADMIN' ? 'bg-primary/20 text-primary' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                  {u.role}
                </span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 shadow-inner">
                <span className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Status Period</span>
                <div className="text-[11px] font-black">
                  {u.validUntil ? (
                    <span className="text-orange-600">
                      Expires: {new Date(u.validUntil).toLocaleDateString()}
                    </span>
                  ) : (
                    <span className="text-emerald-600 flex items-center">
                      <Check size={14} className="mr-1" strokeWidth={3} /> Permanent
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-50 pt-4">
              <span className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2.5 pl-1">Permitted Modules</span>
              <div className="flex flex-wrap gap-1.5">
                {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).slice(0, 4).map(m => (
                  <span key={m.id} className="inline-flex items-center px-2.5 py-1 rounded-lg text-[9px] font-black bg-white text-slate-600 border border-slate-200 uppercase tracking-wider shadow-sm">
                    {m.label}
                  </span>
                ))}
                {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length > 4 && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[9px] font-black bg-primary/10 text-primary border border-primary/20 uppercase tracking-wider">
                    +{MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length - 4} More
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
        {users.length === 0 && (
          <div className="p-12 text-center text-slate-400 bg-white rounded-2xl border-2 border-dashed border-slate-200">
            <User size={48} className="mx-auto mb-4 opacity-20" />
            <p className="font-extrabold text-sm uppercase tracking-widest">No users found in database.</p>
          </div>
        )}
      </div>

       <div className="hidden lg:block erp-card overflow-hidden">
         <div className="erp-table-wrapper">
           <table className="erp-table">
             <thead>
               <tr>
                 <th>User Profile</th>
                 <th>System Role</th>
                 <th>Account Validity</th>
                 <th>Permissions Summary</th>
                 <th className="text-right">Management</th>
               </tr>
             </thead>
             <tbody className="divide-y divide-slate-100">
               {users.map((u) => (
                 <tr key={u.id} className="hover:bg-slate-50 transition-colors group">
                   <td className="px-6 py-4">
                     <div className="flex items-center">
                       <div className="bg-primary/10 p-2.5 rounded-xl mr-4 text-primary shadow-sm group-hover:scale-110 transition-transform">
                         <User size={20} />
                       </div>
                       <div>
                         <div className="font-extrabold text-slate-900 tracking-tight">{u.username}</div>
                         <div className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-widest underline decoration-primary/30">ID: {u.id}</div>
                       </div>
                     </div>
                   </td>
                   <td>
                     <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${u.role === 'ADMIN' ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                       }`}>
                       {u.role === 'ADMIN' ? <Shield size={10} className="mr-1.5" /> : null}
                       {u.role}
                     </span>
                   </td>
                   <td className="text-sm font-bold">
                     {u.validUntil ? (
                       <span className="text-orange-600 bg-orange-50 px-3 py-1 rounded-lg border border-orange-100">
                         Expires: {new Date(u.validUntil).toLocaleDateString()}
                       </span>
                     ) : (
                       <span className="text-emerald-600 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-100 flex items-center w-fit">
                         <Check size={14} className="mr-1.5" strokeWidth={3} /> Permanent
                       </span>
                     )}
                   </td>
                   <td>
                     <div className="flex flex-wrap gap-1.5">
                       {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).slice(0, 4).map(m => (
                         <span key={m.id} className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-black bg-slate-100 text-slate-500 border border-slate-200 uppercase tracking-wider">
                           {m.label}
                         </span>
                       ))}
                       {MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length > 4 && (
                         <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-black bg-primary/10 text-primary border border-primary/20 uppercase">
                           +{MODULE_STRUCTURE.filter(m => u.permissions.includes(m.id)).length - 4} More
                         </span>
                       )}
                     </div>
                   </td>
                   <td className="text-right">
                     <div className="flex justify-end space-x-1.5">
                       <button
                         onClick={() => handleEdit(u)}
                         className="p-2 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-xl transition-all active:scale-90"
                         title="Edit User"
                       >
                         <Edit2 size={18} />
                       </button>
                       <button
                         onClick={() => handleDelete(u.id)}
                         className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all active:scale-90"
                         title="Delete User"
                         disabled={u.id === 'admin_001'}
                       >
                         <Trash2 size={18} className={u.id === 'admin_001' ? 'opacity-20 cursor-not-allowed' : ''} />
                       </button>
                     </div>
                   </td>
                 </tr>
               ))}
               {users.length === 0 && (
                 <tr>
                    <td colSpan={5} className="p-12 text-center text-slate-400 font-extrabold bg-slate-50/50 uppercase tracking-[0.2em] italic">
                      No Records in Domain
                    </td>
                 </tr>
               )}
             </tbody>
           </table>
         </div>
       </div>
    </div>
  );
};

export default UserManagement;
