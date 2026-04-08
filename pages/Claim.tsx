import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
   ClipboardList, Search, Plus, Save, Printer, ArrowLeft,
   Trash2, FileText, MapPin, Calendar, User, Zap, CheckCircle2,
   Briefcase, History, Paperclip, Truck, Edit2, Download, BarChart3, Filter, ChevronDown
} from 'lucide-react';
import {
   getPartners, getProducts, getCustomerClaims,
   createCustomerClaim, updateCustomerClaim,
   getCompanyProfile,
   getCompanyReceived, createCompanyReceived, updateCompanyReceived,
   createPartner, updatePartner, getPartnerBalance, getEntityLedger, deletePartner,
   getSessionUser
} from '../services/erpService';
import { CustomerClaim, CustomerClaimItem, Product, CompanyReceived, CompanyReceivedItem, BusinessPartner } from '../types';
import { useNotification } from '../contexts/NotificationContext';

const Claim = ({ activeTab, setIsDirty }: { activeTab?: 'ACCOUNTS' | 'CUSTOMER' | 'COMPANY' | 'RECEIVED' | 'REPORT' | 'LEDGER', setIsDirty: (d: boolean) => void }) => {
   const [mode, setMode] = useState(activeTab || 'CUSTOMER');
   const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

   useEffect(() => {
      if (activeTab) {
         setMode(activeTab);
         // Reset selected account if switching to other main tabs
         if (activeTab !== 'LEDGER') setSelectedAccountId(null);
      }
      setIsDirty(false);
   }, [activeTab]);

   const handleViewLedger = (id: string) => {
      setSelectedAccountId(id);
      setMode('LEDGER');
   };

   return (
      <div className="h-full flex flex-col animate-in fade-in duration-300">
         {mode === 'ACCOUNTS' ? <ClaimAccountManager onViewLedger={handleViewLedger} setIsDirty={setIsDirty} /> :
            mode === 'CUSTOMER' ? <CustomerClaimManager setIsDirty={setIsDirty} /> :
               mode === 'RECEIVED' ? <CompanyReceivedManager setIsDirty={setIsDirty} /> :
                  mode === 'REPORT' ? <ClaimReport /> :
                     <ClaimAccountLedger initialAccountId={selectedAccountId} onBack={() => setMode('ACCOUNTS')} />}
      </div>
   );
};

// ==========================================
// SHARED UI COMPONENTS
// ==========================================

const ItemSelect = ({ products, value, onChange, disabled }: { products: Product[], value: string, onChange: (val: string) => void, disabled?: boolean }) => {
   const [isOpen, setIsOpen] = useState(false);
   const [searchTerm, setSearchTerm] = useState('');
   const [coords, setCoords] = useState({ top: 0, left: 0, width: 320 });
   const wrapperRef = useRef<HTMLDivElement>(null);
   const dropdownRef = useRef<HTMLDivElement>(null);
   const inputRef = useRef<HTMLInputElement>(null);

   const selectedProduct = products.find(p => p.id === value);

   useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
         const target = event.target as Node;
         if (wrapperRef.current && !wrapperRef.current.contains(target) && dropdownRef.current && !dropdownRef.current.contains(target)) {
            setIsOpen(false);
         }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
   }, []);

   useEffect(() => {
      if (selectedProduct) setSearchTerm(selectedProduct.name);
      else if (!isOpen) setSearchTerm('');
   }, [selectedProduct, isOpen]);

   const updateCoords = () => {
      if (inputRef.current) {
         const rect = inputRef.current.getBoundingClientRect();
         setCoords({ top: rect.bottom + window.scrollY + 4, left: rect.left + window.scrollX, width: 320 });
      }
   };

   const handleOpen = () => {
      if (disabled) return;
      updateCoords();
      setIsOpen(true);
      if (selectedProduct && searchTerm === selectedProduct.name) setSearchTerm('');
   };

   const filtered = products.filter(p => {
      const term = searchTerm.toLowerCase();
      return p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term) || (p.brand && p.brand.toLowerCase().includes(term));
   });

   return (
      <div className="relative w-full h-full" ref={wrapperRef}>
         <input
            ref={inputRef}
            type="text"
            className={`erp-input w-full h-10 px-3 bg-transparent outline-none font-medium text-slate-700 placeholder-slate-400 text-sm ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
            placeholder={disabled ? '' : "Select Item..."}
            value={isOpen ? searchTerm : (selectedProduct?.name || '')}
            onChange={e => { setSearchTerm(e.target.value); if (!isOpen) handleOpen(); }}
            onClick={handleOpen}
            onFocus={handleOpen}
            readOnly={disabled}
         />
         {!isOpen && !value && !disabled && <ChevronDown className="absolute right-3 top-3 text-slate-300 pointer-events-none" size={14} />}
         {isOpen && createPortal(
            <div ref={dropdownRef} className="fixed bg-white border border-slate-200 rounded-lg shadow-2xl max-h-72 overflow-y-auto z-[9999] animate-in fade-in zoom-in-95 duration-100" style={{ top: coords.top - window.scrollY, left: coords.left, width: coords.width }}>
               <div className="sticky top-0 bg-slate-50 px-3 py-2 border-b border-slate-100 text-[10px] font-bold text-slate-500 flex justify-between uppercase tracking-wide">
                  <span>Item Details</span>
                  <span>Stock</span>
               </div>
               {filtered.length > 0 ? filtered.map(p => (
                  <div key={p.id} className="px-3 py-2 text-sm cursor-pointer hover:bg-orange-50 flex justify-between items-center border-b border-slate-50 last:border-0 transition-colors" onMouseDown={(e) => { e.preventDefault(); onChange(p.id); setIsOpen(false); setSearchTerm(p.name); }}>
                     <div className="flex flex-col">
                        <span className="font-bold text-slate-700">{p.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{p.sku} • {p.brand}</span>
                     </div>
                     <span className={`text-xs font-bold px-2 py-0.5 rounded ${p.stockQuantity > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {p.stockQuantity}
                     </span>
                  </div>
               )) : <div className="p-3 text-xs text-slate-400 text-center italic">No items found</div>}
            </div>, document.body
         )}
      </div>
   );
};

const PartnerSelect = ({ partners, value, onChange, placeholder, icon: Icon, disabled }: { partners: BusinessPartner[], value: string, onChange: (val: string) => void, placeholder?: string, icon?: any, disabled?: boolean }) => {
   const [isOpen, setIsOpen] = useState(false);
   const [searchTerm, setSearchTerm] = useState('');
   const [coords, setCoords] = useState({ top: 0, left: 0, width: 320 });
   const wrapperRef = useRef<HTMLDivElement>(null);
   const dropdownRef = useRef<HTMLDivElement>(null);
   const inputRef = useRef<HTMLInputElement>(null);

   const selectedPartner = partners.find(p => p.id === value);

   useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
         const target = event.target as Node;
         if (wrapperRef.current && !wrapperRef.current.contains(target) && dropdownRef.current && !dropdownRef.current.contains(target)) {
            setIsOpen(false);
         }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
   }, []);

   useEffect(() => {
      if (selectedPartner) setSearchTerm(selectedPartner.name);
      else if (!isOpen) setSearchTerm('');
   }, [selectedPartner, isOpen]);

   const updateCoords = () => {
      if (inputRef.current) {
         const rect = inputRef.current.getBoundingClientRect();
         setCoords({ top: rect.bottom + window.scrollY + 4, left: rect.left + window.scrollX, width: rect.width > 320 ? rect.width : 320 });
      }
   };

   const handleOpen = () => {
      if (disabled) return;
      updateCoords();
      setIsOpen(true);
      if (selectedPartner && searchTerm === selectedPartner.name) setSearchTerm('');
   };

   const filtered = partners.filter(p => {
      const term = searchTerm.toLowerCase();
      return p.name.toLowerCase().includes(term) || (p.city && p.city.toLowerCase().includes(term)) || (p.phone && p.phone.includes(term));
   });

   return (
      <div className="relative w-full" ref={wrapperRef}>
         <div className="relative">
            {Icon && <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />}
            <input
               ref={inputRef}
               type="text"
               className={`erp-input w-full h-10 ${Icon ? 'pl-10' : 'px-3'} pr-10 bg-white outline-none font-medium text-slate-700 placeholder-slate-400 text-sm ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
               placeholder={placeholder || "Select Partner..."}
               value={isOpen ? searchTerm : (selectedPartner?.name || '')}
               onChange={e => { setSearchTerm(e.target.value); if (!isOpen) handleOpen(); }}
               onClick={handleOpen}
               onFocus={handleOpen}
               readOnly={disabled}
            />
            {!isOpen && <ChevronDown className="absolute right-3 top-3 text-slate-300 pointer-events-none" size={14} />}
         </div>
         {isOpen && createPortal(
            <div ref={dropdownRef} className="fixed bg-white border border-slate-200 rounded-lg shadow-2xl max-h-72 overflow-y-auto z-[9999] animate-in fade-in zoom-in-95 duration-100" style={{ top: coords.top - window.scrollY, left: coords.left, width: coords.width }}>
               {filtered.length > 0 ? filtered.map(p => (
                  <div
                     key={p.id}
                     className={`px-3 py-2 text-sm cursor-pointer flex flex-col border-b border-slate-50 last:border-0 transition-colors ${selectedPartner?.id === p.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                     onMouseDown={(e) => { e.preventDefault(); onChange(p.id); setIsOpen(false); setSearchTerm(p.name); }}
                  >
                     <div className="flex justify-between items-center">
                        <span className={`font-bold ${selectedPartner?.id === p.id ? 'text-blue-700' : 'text-slate-700'}`}>{p.name}</span>
                        {selectedPartner?.id === p.id && <CheckCircle2 size={14} className="text-blue-600" />}
                     </div>
                     <span className="text-[10px] text-slate-400 font-mono">{p.city} {p.phone ? `• ${p.phone}` : ''}</span>
                  </div>
               )) : <div className="p-3 text-xs text-slate-400 text-center italic">No partners found</div>}
            </div>, document.body
         )}
      </div>
   );
};

// ==========================================
// 0️⃣ CLAIM ACCOUNT MANAGER
// ==========================================

const ClaimAccountManager = ({ onViewLedger, setIsDirty }: { onViewLedger: (id: string) => void, setIsDirty: (d: boolean) => void }) => {
   const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
   const [accounts, setAccounts] = useState(getPartners('CLAIM' as any));
   const [editingId, setEditingId] = useState<string | null>(null);
   const [searchTerm, setSearchTerm] = useState('');
   const { showNotification } = useNotification();

   useEffect(() => {
      setAccounts(getPartners('CLAIM' as any));
      setIsDirty(false);
   }, [view]);

   const handleDelete = async (id: string) => {
      // ... existing delete logic ...
      if (!window.confirm('Are you sure you want to delete this claim account?')) return;
      try {
         await deletePartner(id);
         setAccounts(getPartners('CLAIM' as any));
         showNotification('Account Deleted Successfully', 'SUCCESS');
      } catch (e: any) {
         showNotification(e.message, 'ERROR');
      }
   };

   const filtered = accounts.filter(a =>
      a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.phone && a.phone.includes(searchTerm)) ||
      (a.companyName && a.companyName.toLowerCase().includes(searchTerm.toLowerCase()))
   );

   return view === 'LIST' ? (
      <div className="space-y-4">
         <div className="flex flex-col md:flex-row md:items-center justify-between bg-white border border-slate-200 rounded-3xl p-6 md:p-8 no-print gap-6 shadow-premium">
            <div className="flex items-center space-x-5">
               <div className="bg-slate-900 p-3.5 rounded-2xl text-[#9146ff] shrink-0 shadow-2xl shadow-slate-900/20">
                  <User size={28} strokeWidth={2.5} />
               </div>
               <div>
                  <h2 className="text-xl md:text-3xl font-black text-slate-800 tracking-tight leading-none">Claim Entity Registry</h2>
                  <p className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">Counterparty Lifecycle Management</p>
               </div>
            </div>
            <button
               onClick={() => { setEditingId(null); setView('FORM'); }}
               className="h-12 px-8 bg-[#9146ff] text-white rounded-2xl text-[10px] md:text-xs font-black uppercase tracking-[0.2em] shadow-xl shadow-[#9146ff]/20 hover:shadow-[#9146ff]/40 hover:-translate-y-0.5 active:scale-95 transition-all flex items-center justify-center gap-3 group overflow-hidden relative"
            >
               <Plus size={20} className="group-hover:rotate-90 transition-transform duration-500" /> 
               <span>Establish New Account</span>
               <div className="absolute inset-x-0 bottom-0 h-1 bg-white/30 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500"></div>
            </button>
         </div>

         <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center">
               <div className="relative w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                     type="text"
                     placeholder="Search Claim Accounts..."
                     className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-purple-500"
                     value={searchTerm}
                     onChange={e => setSearchTerm(e.target.value)}
                  />
               </div>
            </div>

            <div className="flex-1 overflow-auto custom-scrollbar">
               {/* Mobile Card View */}
               <div className="lg:hidden divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                     <div className="p-8 text-center text-slate-400 italic text-sm">No claim accounts found.</div>
                  ) : filtered.map(acc => {
                     const bal = getPartnerBalance(acc.id);
                     return (
                        <div key={acc.id} className="p-4 hover:bg-purple-50/30 transition-colors">
                           <div className="flex justify-between items-start mb-2">
                              <div>
                                 <div className="font-bold text-slate-800">{acc.name}</div>
                                 {acc.companyName && <div className="text-xs text-slate-500 font-medium">{acc.companyName}</div>}
                              </div>
                              <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide border ${acc.claimAccountType === 'RECEIVABLE' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                                 'bg-rose-100 text-rose-700 border-rose-200'
                                 }`}>
                                 {acc.claimAccountType}
                              </span>
                           </div>
                           <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                              <div>
                                 <span className="text-slate-400 block uppercase font-bold text-[9px]">Phone</span>
                                 <span className="text-slate-600 font-mono">{acc.phone || '-'}</span>
                              </div>
                              <div>
                                 <span className="text-slate-400 block uppercase font-bold text-[9px]">City</span>
                                 <span className="text-slate-600">{acc.city || '-'}</span>
                              </div>
                           </div>
                           <div className="flex justify-between items-end">
                              <div>
                                 <span className="text-slate-400 block uppercase font-bold text-[9px]">Balance</span>
                                 <div className="font-mono font-bold text-slate-700 text-sm">
                                    {bal !== 0 ? Math.abs(bal).toLocaleString() : '-'} <span className="text-[10px] text-slate-400 font-normal">{bal > 0 ? 'Dr' : bal < 0 ? 'Cr' : ''}</span>
                                 </div>
                              </div>
                              <div className="flex space-x-2">
                                 <button onClick={() => { setEditingId(acc.id); setView('FORM'); }} className="p-2 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors">
                                    <Edit2 size={16} />
                                 </button>
                                 <button onClick={() => onViewLedger(acc.id)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                    <FileText size={16} />
                                 </button>
                                 <button onClick={() => handleDelete(acc.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                    <Trash2 size={16} />
                                 </button>
                              </div>
                           </div>
                        </div>
                     );
                  })}
               </div>

               {/* Desktop Table View */}
               <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                     <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-xs sticky top-0 z-10">
                        <tr>
                           <th className="px-6 py-4">Claim Account</th>
                           <th className="px-6 py-4">Phone</th>
                           <th className="px-6 py-4">City</th>
                           <th className="px-6 py-4 text-center">Claim Type</th>
                           <th className="px-6 py-4 text-right">Balance</th>
                           <th className="px-6 py-4 text-center">Action</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {filtered.length === 0 ? (
                           <tr><td colSpan={6} className="text-center py-12 text-slate-400 italic">No claim accounts found.</td></tr>
                        ) : filtered.map(acc => {
                           const bal = getPartnerBalance(acc.id);
                           return (
                              <tr key={acc.id} className="hover:bg-purple-50/30 transition-colors group">
                                 <td className="px-6 py-4 text-slate-800">
                                    <div className="font-bold">{acc.name}</div>
                                    {acc.companyName && <div className="text-xs text-slate-500 font-medium">{acc.companyName}</div>}
                                 </td>
                                 <td className="px-6 py-4 font-mono text-slate-500">{acc.phone || '-'}</td>
                                 <td className="px-6 py-4 text-slate-600">{acc.city || '-'}</td>
                                 <td className="px-6 py-4 text-center">
                                    <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide border ${acc.claimAccountType === 'RECEIVABLE' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                                       'bg-rose-100 text-rose-700 border-rose-200'
                                       }`}>
                                       {acc.claimAccountType}
                                    </span>
                                 </td>
                                 <td className="px-6 py-4 text-right font-mono font-bold text-slate-700">
                                    {bal !== 0 ? Math.abs(bal).toLocaleString() : '-'} <span className="text-[10px] text-slate-400 font-normal">{bal > 0 ? 'Dr' : bal < 0 ? 'Cr' : ''}</span>
                                 </td>
                                 <td className="px-6 py-4 text-center">
                                    <div className="flex justify-center space-x-2">
                                       <button onClick={() => { setEditingId(acc.id); setView('FORM'); }} className="p-2 text-slate-400 hover:text-purple-600 transition-colors hover:bg-purple-50 rounded-lg" title="Edit Account">
                                          <Edit2 size={16} />
                                       </button>
                                       <button onClick={() => onViewLedger(acc.id)} className="p-2 text-slate-400 hover:text-blue-600 transition-colors hover:bg-blue-50 rounded-lg" title="View Ledger">
                                          <FileText size={16} />
                                       </button>
                                       <button onClick={() => handleDelete(acc.id)} className="p-2 text-slate-400 hover:text-red-600 transition-colors hover:bg-red-50 rounded-lg" title="Delete Account">
                                          <Trash2 size={16} />
                                       </button>
                                    </div>
                                 </td>
                              </tr>
                           );
                        })}
                     </tbody>
                  </table>
               </div>
            </div>
         </div>
      </div>
   ) : (
      <ClaimAccountForm
         editId={editingId}
         onCancel={() => { setIsDirty(false); setView('LIST'); }}
         onSuccess={() => { setIsDirty(false); setView('LIST'); }}
         setIsDirty={setIsDirty}
      />
   );
};

const ClaimAccountForm = ({ editId, onCancel, onSuccess, setIsDirty }: { editId: string | null, onCancel: () => void, onSuccess: () => void, setIsDirty: (d: boolean) => void }) => {
   const [form, setForm] = useState<Partial<BusinessPartner>>({
      name: '', companyName: '', ownerName: '', phone: '', city: '', address: '', type: 'CLAIM', openingBalance: 0, claimAccountType: undefined
   });
   const { showNotification } = useNotification();

   const currentUser = getSessionUser();
   const isAdmin = currentUser?.role === 'ADMIN';
   const isOpeningBalanceDisabled = !!editId && !isAdmin;

   useEffect(() => {
      if (editId) {
         const p = getPartners('CLAIM' as any).find(x => x.id === editId);
         if (p) setForm(p);
      }
   }, [editId]);

   const updateField = (updates: any) => {
      setForm(prev => ({ ...prev, ...updates }));
      setIsDirty(true);
   };

   const handleSave = async () => {
      if (!form.name) return showNotification('Claim Account Name is required', 'ERROR');
      if (!form.claimAccountType) return showNotification('Claim Type must be selected', 'ERROR');

      try {
         if (editId) await updatePartner({ ...form, id: editId } as BusinessPartner);
         else await createPartner(form as any);
         showNotification('Claim Account Saved Successfully', 'SUCCESS');
         setIsDirty(false);
         onSuccess();
      } catch (e: any) {
         showNotification(e.message, 'ERROR');
      }
   };

   return (
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-8 max-w-2xl mx-auto mt-8">
         <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
            {editId ? 'Edit' : 'Create'} Claim Account
         </h3>

         <div className="space-y-5">
            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Claim Account Name <span className="text-red-500">*</span></label>
               <input type="text" value={form.name} onChange={e => updateField({ name: (e.target as any).value })} className="erp-input p-3 font-bold text-sm" placeholder="e.g. Account - 001" />
            </div>

            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Claim Type <span className="text-red-500">*</span></label>
               <select
                  value={form.claimAccountType || ''}
                  onChange={e => updateField({ claimAccountType: (e.target as any).value })}
                  className="erp-input p-3 bg-white font-medium text-sm"
                  disabled={!!editId}
               >
                  <option value="">-- Select Type --</option>
                  <option value="RECEIVABLE">Claim Receivable (We claim from them)</option>
                  <option value="PAYABLE">Claim Payable (They claim from us)</option>
               </select>
               <p className="text-xs text-slate-400 mt-1">Determines if this account behaves like a Customer (Receivable) or Supplier (Payable).</p>
            </div>

            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Company Name</label>
               <input type="text" value={form.companyName || ''} onChange={e => updateField({ companyName: (e.target as any).value })} className="erp-input p-3 font-medium text-sm" placeholder="e.g. Atlas Battery Limited" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Phone Number</label>
                  <input type="text" value={form.phone} onChange={e => updateField({ phone: (e.target as any).value })} className="erp-input p-3 text-sm" placeholder="0300-1234567" />
               </div>
               <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">City</label>
                  <input type="text" value={form.city} onChange={e => updateField({ city: (e.target as any).value })} className="erp-input p-3 text-sm" placeholder="Lahore" />
               </div>
            </div>

            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Address</label>
               <input type="text" value={form.address} onChange={e => updateField({ address: e.target.value })} className="erp-input p-3 text-sm" placeholder="Full Address" />
            </div>

            {(!editId || isAdmin) && (
               <div className="pt-4 mt-4 border-t border-slate-100">
                  <div className="flex justify-between items-center mb-1.5">
                     <label className="block text-xs font-bold text-slate-500 uppercase">Opening Balance</label>
                     {isOpeningBalanceDisabled && (
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 px-2 py-0.5 rounded border border-slate-200">Locked</span>
                     )}
                  </div>
                  <div className="relative">
                     <input
                        disabled={isOpeningBalanceDisabled}
                        type="number"
                        value={form.openingBalance}
                        onChange={e => updateField({ openingBalance: parseFloat(e.target.value) || 0 })}
                        className={`w-full border border-slate-300 rounded-lg p-3 pl-8 font-mono font-bold text-slate-700 focus:ring-2 focus:ring-purple-500 outline-none ${isOpeningBalanceDisabled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : ''}`}
                        placeholder="0"
                     />
                     <span className={`absolute left-3 top-1/2 -translate-y-1/2 font-bold ${isOpeningBalanceDisabled ? 'text-slate-300' : 'text-slate-400'}`}>Rs.</span>
                  </div>
               </div>
            )}
         </div>

         <div className="flex justify-end gap-3 mt-8">
            <button onClick={() => { setIsDirty(false); onCancel(); }} className="erp-button erp-button-secondary px-6 py-2.5">Cancel</button>
            <button onClick={handleSave} className="erp-button erp-button-primary px-10 py-3 active:scale-95 shadow-lg shadow-primary/20">Save Account</button>
         </div>
      </div>
   );
};

// ==========================================
// CUSTOMER CLAIM MANAGER
// ==========================================

const CustomerClaimManager = ({ setIsDirty }: { setIsDirty: (d: boolean) => void }) => {
   const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
   const [editingClaim, setEditingClaim] = useState<CustomerClaim | null>(null);
   const [claims, setClaims] = useState(getCustomerClaims());

   const refreshList = () => {
      setClaims([...getCustomerClaims()]);
      setView('LIST');
      setEditingClaim(null);
      setIsDirty(false);
   };

   return (
      <>
         {view === 'LIST' ? (
            <CustomerClaimList
               claims={claims}
               onCreate={() => { setEditingClaim(null); setView('FORM'); }}
               onEdit={(claim) => { setEditingClaim(claim); setView('FORM'); }}
            />
         ) : (<ClaimForm
            initialData={editingClaim}
            onBack={() => { setIsDirty(false); refreshList(); }}
            onSuccess={refreshList}
            setIsDirty={setIsDirty}
         />
         )}
      </>
   );
};

const CustomerClaimList = ({ claims, onCreate, onEdit }: { claims: CustomerClaim[], onCreate: () => void, onEdit: (c: CustomerClaim) => void }) => {
   const [searchTerm, setSearchTerm] = useState('');

   const filtered = claims.filter(c =>
      c.transactionNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.status.toLowerCase().includes(searchTerm.toLowerCase())
   );

   return (
      <div className="space-y-4">
         <div className="flex flex-col md:flex-row md:items-center justify-between erp-card p-4 no-print gap-4">
            <div className="flex items-center gap-3 w-full md:w-auto">
               {/* MOBILE BACK BUTTON */}
               <button 
                  onClick={() => (window as any).navigateTo('DASHBOARD')}
                  className="md:hidden w-10 h-10 flex items-center justify-center bg-slate-100 rounded-xl text-slate-600 active:scale-95 transition-all"
               >
                  <ArrowLeft size={20} strokeWidth={3} />
               </button>

               <div className="flex items-center space-x-3">
                  <div className="bg-orange-100 bg-opacity-20 p-2.5 rounded-xl text-orange-600 shrink-0 shadow-sm">
                     <Zap size={24} fill="currentColor" className="text-orange-500" />
                  </div>
                  <div>
                     <h2 className="text-lg md:text-xl font-extrabold text-slate-800 tracking-tight">Customer Claims</h2>
                     <p className="hidden md:block text-[10px] md:text-xs text-slate-500 font-bold uppercase tracking-wider">Warranty Returns & Replacements</p>
                  </div>
               </div>
            </div>
            <button
               onClick={onCreate}
               className="erp-button erp-button-primary w-full md:w-auto px-6 py-2.5 text-xs md:text-sm active:scale-95"
            >
               <Plus size={18} className="mr-2" /> New Claim
            </button>
         </div>

         <div className="erp-card overflow-hidden flex-1 flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center">
               <div className="relative w-full md:w-80">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                     type="text"
                     placeholder="Search Claim No, Customer..."
                     className="erp-input w-full pl-10 pr-4 py-2 text-sm"
                     value={searchTerm}
                     onChange={e => setSearchTerm(e.target.value)}
                  />
               </div>
            </div>

            <div className="flex-1 overflow-auto custom-scrollbar">
               {/* Mobile Card View */}
               <div className="lg:hidden divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                     <div className="p-8 text-center text-slate-400 italic text-sm">No claims found.</div>
                  ) : filtered.map(claim => (
                     <div
                        key={claim.id}
                        className="p-4 hover:bg-orange-50/30 transition-colors"
                        onClick={() => onEdit(claim)}
                     >
                        <div className="flex justify-between items-start mb-2">
                           <div>
                              <span className="text-[10px] font-mono font-bold text-orange-600 block">{claim.transactionNo}</span>
                              <div className="font-bold text-slate-800">{claim.customerName}</div>
                           </div>
                           <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide border ${claim.status === 'Approved' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                              claim.status === 'Rejected' ? 'bg-red-100 text-red-700 border-red-200' :
                                 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}>
                              {claim.status}
                           </span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                           <div className="flex items-center space-x-3 text-slate-500">
                              <span className="flex items-center"><Calendar size={12} className="mr-1" /> {claim.claimDate}</span>
                              <span className="flex items-center font-bold text-slate-700">{claim.items.length} Items</span>
                           </div>
                           <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${claim.claimType === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                              {claim.claimType}
                           </span>
                        </div>
                     </div>
                  ))}
               </div>

               {/* Desktop Table View */}
               <div className="erp-table-wrapper flex-1 custom-scrollbar">
                  <table className="erp-table">
                     <thead>
                        <tr>
                           <th>Trans No</th>
                           <th>Date</th>
                           <th>Customer</th>
                           <th>Type</th>
                           <th className="text-center">Items</th>
                           <th className="text-center">Status</th>
                           <th className="text-right">Action</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {filtered.length === 0 ? (
                           <tr><td colSpan={7} className="text-center py-12 text-slate-400 italic">No claims found.</td></tr>
                        ) : filtered.map(claim => (
                           <tr key={claim.id} className="hover:bg-orange-50/10 transition-colors group cursor-pointer" onClick={() => onEdit(claim)}>
                              <td className="font-mono font-bold text-primary">{claim.transactionNo}</td>
                              <td>{claim.claimDate}</td>
                              <td className="font-bold">{claim.customerName}</td>
                              <td>
                                 <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${claim.claimType === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                                    {claim.claimType}
                                 </span>
                              </td>
                              <td className="text-center font-bold text-slate-700">{claim.items.length}</td>
                              <td className="text-center">
                                 <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${claim.status === 'Approved' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                                    claim.status === 'Rejected' ? 'bg-red-100 text-red-700 border-red-200' :
                                       'bg-slate-100 text-slate-600 border-slate-200'
                                    }`}>
                                    {claim.status}
                                 </span>
                              </td>
                              <td className="text-right">
                                 <button className="text-slate-400 hover:text-primary p-2 rounded-lg hover:bg-primary/10 transition-all">
                                    <FileText size={16} />
                                 </button>
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </div>
         </div>
      </div>
   );
};

const ClaimForm = ({ initialData, onBack, onSuccess, setIsDirty }: { initialData: CustomerClaim | null, onBack: () => void, onSuccess: () => void, setIsDirty: (d: boolean) => void }) => {
   const { showNotification } = useNotification();

   const [header, setHeader] = useState({
      transactionNo: initialData?.transactionNo || 'AUTO-GEN',
      transactionDate: initialData?.transactionDate || new Date().toISOString().split('T')[0],
      claimDate: initialData?.claimDate || new Date().toISOString().split('T')[0],
      customerId: initialData?.customerId || '',
      billNo: initialData?.billNo || '',
      claimType: (initialData?.claimType || 'Battery') as 'Battery' | 'Paid',
      memo: initialData?.memo || '',
      locationId: initialData?.locationId || '',
      status: initialData?.status || 'Pending'
   });

   const [items, setItems] = useState<CustomerClaimItem[]>(initialData?.items || []);
   const [customers] = useState(getPartners('CUSTOMER'));
   const [claimAccounts] = useState(getPartners('CLAIM' as any)); // ADDED: Fetch Claim Accounts
   const [products] = useState(getProducts());
   const [currentBalance, setCurrentBalance] = useState(0);

   useEffect(() => {
      if (items.length === 0) addItem();
      if (header.customerId) setCurrentBalance(getPartnerBalance(header.customerId));
      setIsDirty(false);
   }, []);

   const updateHeader = (updates: any) => {
      setHeader(prev => ({ ...prev, ...updates }));
      setIsDirty(true);
   };

   const getCustomerName = (id: string) => customers.find(c => c.id === id)?.name || '';

   const handleSave = async () => {
      if (!header.customerId) return showNotification('Please select a customer', 'ERROR');
      if (items.length === 0) return showNotification('Please add at least one item', 'ERROR');

      try {
         const payload: any = {
            ...header,
            customerName: getCustomerName(header.customerId),
            items: items.map(item => ({ ...item, stockDisplay: undefined }))
         };

         if (initialData) { await updateCustomerClaim(initialData.id, payload); showNotification('Claim Updated Successfully', 'SUCCESS'); }
         else { await createCustomerClaim(payload); showNotification('Claim Created Successfully', 'SUCCESS'); }
         setIsDirty(false);
         onSuccess();
      } catch (e: any) { showNotification(e.message, 'ERROR'); }
   };

   const addItem = () => {
      setIsDirty(true);
      setItems([...items, {
         id: Math.random().toString(36).substr(2, 9), itemId: '', itemName: '', batteryCode: '',
         submitDate: header.claimDate, submitQty: 1, issueDate: header.claimDate, issueQty: 1,
         balanceQty: 0, lineStatus: 'Claim', remarks: '', claimAccountId: ''
      }]);
   };

   const updateItem = (index: number, field: keyof CustomerClaimItem, value: any) => {
      setIsDirty(true);
      const newItems = [...items];
      const row = newItems[index];
      // @ts-ignore
      row[field] = value;
      if (field === 'itemId') {
         const product = products.find(p => p.id === value);
         if (product) { row.itemName = product.name; row.itemWeight = product.weight; row.stockDisplay = product.stockQuantity; }
      }
      setItems(newItems);
   };

   const removeItem = (index: number) => {
      setIsDirty(true);
      if (items.length > 1) setItems(items.filter((_, i) => i !== index));
      else showNotification("Cannot remove the last line.", "INFO");
   };

   return (
      <div className="flex flex-col h-full bg-slate-50">
         <div className="bg-white/80 backdrop-blur-xl border-b border-slate-200/60 px-6 py-5 flex justify-between items-center shadow-sm no-print sticky top-0 z-30">
            <div className="flex items-center gap-5">
               <button 
                  onClick={onBack} 
                  className="w-10 h-10 flex items-center justify-center rounded-2xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-900 transition-all active:scale-90 border border-slate-200/50"
               >
                  <ArrowLeft size={20} strokeWidth={2.5} />
               </button>
               <div>
                  <h2 className="text-xl md:text-2xl font-black text-slate-900 flex items-center tracking-tighter leading-none">
                     {initialData ? 'Document Correction' : 'Standard Claim Protocol'} 
                     <span className="hidden md:ml-3 md:inline-flex px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] tracking-widest uppercase">v4.0</span>
                  </h2>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1.5">Warranty Assets & Intelligence Matrix</p>
               </div>
            </div>
            <div className="flex items-center gap-3">
               <button 
                  onClick={() => window.print()} 
                  className="h-11 w-11 flex items-center justify-center bg-white border border-slate-200 rounded-2xl text-slate-500 hover:text-slate-900 hover:border-slate-900/20 hover:shadow-lg transition-all active:scale-90 shadow-sm group"
               >
                  <Printer size={20} className="group-hover:scale-110 transition-transform" />
               </button>
               <button 
                  onClick={handleSave} 
                  className="h-11 px-8 bg-slate-900 text-white rounded-2xl text-[10px] md:text-xs font-black uppercase tracking-[0.2em] shadow-xl shadow-slate-900/20 hover:shadow-slate-900/40 hover:-translate-y-0.5 active:scale-95 transition-all flex items-center gap-2 group overflow-hidden relative"
               >
                  <Save size={18} strokeWidth={2.5} className="relative z-10" /> 
                  <span className="relative z-10 hidden sm:inline">Finalize Declaration</span>
                  <span className="relative z-10 sm:hidden">Save</span>
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
               </button>
            </div>
         </div>

         <div className="flex-1 flex flex-col p-4 md:p-6 overflow-hidden">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6 shrink-0">
               <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="space-y-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Transaction #</label>
                        <input type="text" disabled value={header.transactionNo} className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-500 font-bold" />
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Date</label>
                        <input type="date" value={header.transactionDate} onChange={e => updateHeader({ transactionDate: e.target.value })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500" />
                     </div>
                  </div>

                  <div className="space-y-4 md:col-span-2">
                     <div>
                        <div className="flex justify-between items-center mb-1.5">
                           <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Customer <span className="text-red-500">*</span></label>
                           {header.customerId && (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${currentBalance > 0 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                                 Bal: {currentBalance.toLocaleString()} {currentBalance > 0 ? 'Dr' : 'Cr'}
                              </span>
                           )}
                        </div>
                        <div className="relative">
                           <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                           <select
                              value={header.customerId}
                              onChange={e => {
                                 const cId = e.target.value;
                                 const customer = customers.find(c => c.id === cId);
                                 const address = customer ? [customer.address, customer.area, customer.city].filter(Boolean).join(', ') : '';
                                 updateHeader({ customerId: cId, locationId: address });
                                 setCurrentBalance(getPartnerBalance(cId));
                              }}
                              className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-orange-500 font-bold text-slate-800"
                           >
                              <option value="">-- Select Customer --</option>
                              {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                           </select>
                        </div>
                     </div>
                     <div className="grid grid-cols-2 gap-4">
                        <div>
                           <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Address</label>
                           <div className="relative">
                              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                              <input type="text" value={header.locationId} onChange={e => updateHeader({ locationId: e.target.value })} className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-orange-500" placeholder="Location" />
                           </div>
                        </div>
                        <div>
                           <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Reference Bill</label>
                           <input type="text" value={header.billNo} onChange={e => updateHeader({ billNo: e.target.value })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500" placeholder="Optional" />
                        </div>
                     </div>
                  </div>

                  <div className="space-y-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Claim Type</label>
                        <select value={header.claimType} onChange={e => updateHeader({ claimType: e.target.value as 'Battery' | 'Paid' })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500 font-bold text-slate-700">
                           <option value="Battery">Battery</option>
                           <option value="Paid">Paid</option>
                        </select>
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Status</label>
                        <select value={header.status} onChange={e => updateHeader({ status: e.target.value as any })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500 font-bold">
                           <option value="Pending">Pending</option>
                           <option value="Approved">Approved</option>
                           <option value="Rejected">Rejected</option>
                        </select>
                     </div>
                  </div>
               </div>
            </div>

            <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden flex flex-col flex-1">
               {/* Mobile Card Layout for Items */}
               <div className="lg:hidden flex-1 overflow-auto custom-scrollbar bg-slate-50 p-4 space-y-4">
                  {items.length === 0 ? (
                     <div className="bg-white p-8 rounded-xl border border-dashed border-slate-300 text-center text-slate-400 italic">
                        Click "Add Item Line" to start.
                     </div>
                  ) : items.map((item, idx) => (
                     <div key={item.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Item #{idx + 1}</span>
                           <button onClick={() => removeItem(idx)} className="text-slate-300 hover:text-red-500 transition-all p-1">
                              <Trash2 size={16} />
                           </button>
                        </div>
                        <div className="p-4 space-y-3">
                           <div className="grid grid-cols-1 gap-3">
                              <div>
                                 <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Product Name / ID</label>
                                 <div className="h-10 border border-slate-200 rounded-lg bg-slate-50 flex items-center">
                                    <ItemSelect products={products} value={item.itemId} onChange={val => updateItem(idx, 'itemId', val)} />
                                 </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                 <div>
                                    <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Serial No.</label>
                                    <input type="text" value={item.batteryCode} onChange={e => updateItem(idx, 'batteryCode', e.target.value)} className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm font-mono font-bold text-slate-700" placeholder="SN-" />
                                 </div>
                                 <div>
                                    <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Claim Account</label>
                                    <div className="h-10 border border-slate-200 rounded-lg bg-white overflow-hidden">
                                       <select value={item.claimAccountId} onChange={e => updateItem(idx, 'claimAccountId', e.target.value)} className="w-full h-full px-2 text-xs outline-none bg-transparent">
                                          <option value="">Select Account</option>
                                          {claimAccounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                       </select>
                                    </div>
                                 </div>
                              </div>
                           </div>

                           <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-50">
                              <div>
                                 <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Submit Date</label>
                                 <input type="date" value={item.submitDate} onChange={e => updateItem(idx, 'submitDate', e.target.value)} className="w-full h-10 px-2 text-xs border border-slate-200 rounded-lg" />
                              </div>
                              <div>
                                 <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Submit Qty</label>
                                 <input type="number" value={item.submitQty} onChange={e => updateItem(idx, 'submitQty', parseInt(e.target.value) || 0)} className="w-full h-10 px-2 text-sm font-bold border border-slate-200 rounded-lg" />
                              </div>
                           </div>

                           {header.claimType === 'Battery' ? (
                              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-50">
                                 <div>
                                    <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Issue Date</label>
                                    <input type="date" value={item.issueDate} onChange={e => updateItem(idx, 'issueDate', e.target.value)} className="w-full h-10 px-2 text-xs border border-slate-200 rounded-lg" />
                                 </div>
                                 <div>
                                    <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Issue Qty</label>
                                    <input type="number" value={item.issueQty} onChange={e => updateItem(idx, 'issueQty', parseInt(e.target.value) || 0)} className="w-full h-10 px-2 text-sm font-bold border border-slate-200 rounded-lg" />
                                 </div>
                              </div>
                           ) : (
                              <div className="pt-2 border-t border-slate-50">
                                 <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block text-right">Iss. Amount</label>
                                 <input type="number" value={item.issueAmount} onChange={e => updateItem(idx, 'issueAmount', parseFloat(e.target.value) || 0)} className="w-full h-10 px-3 text-right text-sm font-bold border border-slate-200 rounded-lg text-emerald-600" />
                              </div>
                           )}

                           <div className="flex justify-between items-center pt-2 border-t border-slate-50">
                              <div>
                                 <label className="text-[9px] font-bold text-slate-400 uppercase mb-0.5 block">Line Type</label>
                                 <select value={item.lineStatus} onChange={e => updateItem(idx, 'lineStatus', e.target.value as any)} className="text-xs font-bold border-none bg-transparent text-slate-600 focus:ring-0 p-0 h-auto">
                                    <option value="Claim">Claim</option>
                                    <option value="Broken">Broken</option>
                                 </select>
                              </div>
                              <div className="text-right">
                                 <label className="text-[9px] font-bold text-slate-500 uppercase mb-0.5 block">Bal. Qty</label>
                                 <span className={`text-sm font-black ${item.submitQty - item.issueQty !== 0 ? 'text-orange-600' : 'text-slate-400'}`}>
                                    {item.submitQty - item.issueQty}
                                 </span>
                              </div>
                           </div>

                           <div className="pt-2 border-t border-slate-50">
                              <label className="text-[9px] font-bold text-slate-400 uppercase mb-1 block">Remarks</label>
                              <input type="text" value={item.remarks} onChange={e => updateItem(idx, 'remarks', e.target.value)} className="w-full h-9 px-3 border border-slate-100 rounded-lg text-xs italic" placeholder="Add notes..." />
                           </div>
                        </div>
                     </div>
                  ))}
               </div>

               {/* Desktop Table Layout */}
               <div className="hidden lg:block flex-1 overflow-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse">
                     <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[11px] sticky top-0 z-10 border-b border-slate-200 shadow-sm">
                        <tr>
                           <th className="px-4 py-3 w-10 text-center border-r border-slate-200">#</th>
                           <th className="px-4 py-3 min-w-[200px] border-r border-slate-200">Item Name</th>
                           <th className="px-4 py-3 w-40 border-r border-slate-200">Claim Account</th> {/* ADDED */}
                           <th className="px-4 py-3 w-36 border-r border-slate-200">Serial No.</th>
                           <th className="px-4 py-3 w-32 border-r border-slate-200">Submit Date</th>
                           <th className="px-4 py-3 w-24 text-center border-r border-slate-200">SUBMIT QTY</th>
                           {header.claimType === 'Battery' && (
                              <>
                                 <th className="px-4 py-3 w-32 border-r border-slate-200">Issue Date</th>
                                 <th className="px-4 py-3 w-24 text-center border-r border-slate-200">Issue QTY</th>
                              </>
                           )}
                           {header.claimType === 'Paid' && (
                              <th className="px-4 py-3 w-28 text-right border-r border-slate-200">Iss. Amount</th>
                           )}
                           <th className="px-4 py-3 w-24 text-center border-r border-slate-200 bg-slate-50">Bal. Qty</th>
                           <th className="px-4 py-3 min-w-[150px] border-r border-slate-200">Remarks</th>
                           <th className="px-4 py-3 w-32 border-r border-slate-200">Type</th>
                           <th className="px-4 py-3 w-10 text-center no-print"></th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {items.map((item, idx) => (
                           <tr key={item.id} className="hover:bg-orange-50/10 group transition-colors">
                              <td className="px-4 py-2 text-center text-slate-400 border-r border-slate-100">{idx + 1}</td>
                              <td className="px-3 border-r border-slate-100 bg-slate-50/30">
                                 <div className="h-10">
                                    <ItemSelect products={products} value={item.itemId} onChange={val => updateItem(idx, 'itemId', val)} />
                                 </div>
                              </td>
                              <td className="px-3 border-r border-slate-100">
                                 <select value={item.claimAccountId} onChange={e => updateItem(idx, 'claimAccountId', e.target.value)} className="w-full text-xs outline-none bg-transparent">
                                    <option value="">Select Acct</option>
                                    {claimAccounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                 </select>
                              </td>
                              <td className="px-3 border-r border-slate-100">
                                 <input type="text" value={item.batteryCode} onChange={e => updateItem(idx, 'batteryCode', e.target.value)} className="w-full text-xs font-mono font-bold text-slate-700 bg-transparent outline-none focus:bg-white transition-all rounded px-1" placeholder="SN-" />
                              </td>
                              <td className="px-3 border-r border-slate-100">
                                 <input type="date" value={item.submitDate} onChange={e => updateItem(idx, 'submitDate', e.target.value)} className="w-full text-xs bg-transparent outline-none" />
                              </td>
                              <td className="px-3 border-r border-slate-100 text-center">
                                 <input type="number" value={item.submitQty} onChange={e => updateItem(idx, 'submitQty', parseInt(e.target.value) || 0)} className="w-full text-center text-xs font-bold bg-transparent outline-none" />
                              </td>
                              {header.claimType === 'Battery' && (
                                 <>
                                    <td className="px-3 border-r border-slate-100">
                                       <input type="date" value={item.issueDate} onChange={e => updateItem(idx, 'issueDate', e.target.value)} className="w-full text-xs bg-transparent outline-none" />
                                    </td>
                                    <td className="px-3 border-r border-slate-100 text-center">
                                       <input type="number" value={item.issueQty} onChange={e => updateItem(idx, 'issueQty', parseInt(e.target.value) || 0)} className="w-full text-center text-xs font-bold bg-transparent outline-none" />
                                    </td>
                                 </>
                              )}
                              {header.claimType === 'Paid' && (
                                 <td className="px-3 border-r border-slate-100 text-right">
                                    <input type="number" value={item.issueAmount} onChange={e => updateItem(idx, 'issueAmount', parseFloat(e.target.value) || 0)} className="w-full text-right text-xs font-bold bg-transparent outline-none text-emerald-600" />
                                 </td>
                              )}
                              <td className="px-3 border-r border-slate-100 text-center font-black text-slate-700 bg-slate-50/50">
                                 {item.submitQty - item.issueQty}
                              </td>
                              <td className="px-3 border-r border-slate-100">
                                 <input type="text" value={item.remarks} onChange={e => updateItem(idx, 'remarks', e.target.value)} className="w-full text-[11px] bg-transparent outline-none italic placeholder-slate-300" placeholder="..." />
                              </td>
                              <td className="px-3 border-r border-slate-100">
                                 <select value={item.lineStatus} onChange={e => updateItem(idx, 'lineStatus', e.target.value as any)} className="w-full text-[10px] font-bold outline-none bg-transparent">
                                    <option value="Claim">Claim</option>
                                    <option value="Broken">Broken</option>
                                 </select>
                              </td>
                              <td className="px-2 text-center no-print">
                                 <button onClick={() => removeItem(idx)} className="text-slate-300 hover:text-red-500 transition-all">
                                    <Trash2 size={14} />
                                 </button>
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
               <div className="p-2 md:p-3 border-t border-slate-200 bg-slate-50 no-print flex justify-between items-center shrink-0">
                  <button onClick={addItem} className="flex items-center text-[10px] md:text-xs font-extrabold text-white bg-[#9146ff] hover:bg-[#7c3ae2] px-3 md:px-5 py-2 md:py-2.5 rounded-full shadow-[0_4px_15px_rgba(145, 70, 255, 0.3)] transition-all active:scale-95"><Plus size={14} className="mr-1" /> Add Row</button>
                  <div className="text-[10px] md:text-xs text-slate-400 font-medium whitespace-nowrap">Items: <span className="font-bold text-slate-700">{items.length}</span></div>
               </div>
            </div>
         </div>
      </div>
   );
};



// ==========================================
// COMPANY RECEIVED MANAGER
// ==========================================

const CompanyReceivedManager = () => {
   const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
   const [editingRecord, setEditingRecord] = useState<CompanyReceived | null>(null);
   const [records, setRecords] = useState(getCompanyReceived());
   const refreshList = () => { setRecords([...getCompanyReceived()]); setView('LIST'); setEditingRecord(null); };
   return (<>{view === 'LIST' ? (<CompanyReceivedList records={records} onCreate={() => { setEditingRecord(null); setView('FORM'); }} onEdit={(rec) => { setEditingRecord(rec); setView('FORM'); }} />) : (<CompanyReceivedForm initialData={editingRecord} onBack={refreshList} onSuccess={refreshList} />)}</>);
};

const CompanyReceivedList = ({ records, onCreate, onEdit }: { records: CompanyReceived[], onCreate: () => void, onEdit: (c: CompanyReceived) => void }) => {
   const [searchTerm, setSearchTerm] = useState('');
   const filtered = records.filter(r => r.transactionNo.toLowerCase().includes(searchTerm.toLowerCase()) || r.supplierName.toLowerCase().includes(searchTerm.toLowerCase()));
   return (
      <div className="space-y-4">
         <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm no-print">
            <div className="flex items-center space-x-3">
               <div className="bg-emerald-100 p-2.5 rounded-lg text-emerald-600"><Download size={24} /></div>
               <div><h2 className="text-xl font-bold text-slate-800">Company Received</h2><p className="text-xs text-slate-500 font-medium">Items Returned from Supplier</p></div>
            </div>
            <button onClick={onCreate} className="flex items-center bg-[#9146ff] text-white px-6 py-2.5 rounded-full hover:bg-[#7c3ae2] font-extrabold shadow-[0_4px_20px_rgba(145, 70, 255, 0.4)] transition-all transform hover:-translate-y-0.5 active:scale-95"><Plus size={18} className="mr-2" /> New Entry</button>
         </div>
         <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center">
               <div className="relative w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input type="text" placeholder="Search..." className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
               </div>
            </div>
            <div className="flex-1 overflow-auto">
               <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-xs sticky top-0 z-10">
                     <tr><th className="px-6 py-4">Trans No</th><th className="px-6 py-4">Receive Date</th><th className="px-6 py-4">Supplier</th><th className="px-6 py-4">Claim Type</th><th className="px-6 py-4 text-center">Items</th><th className="px-6 py-4 text-center">Status</th><th className="px-6 py-4 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {filtered.length === 0 ? <tr><td colSpan={7} className="text-center py-12 text-slate-400 italic">No received records found.</td></tr> : filtered.map(rec => (
                        <tr key={rec.id} className="hover:bg-emerald-50/30 transition-colors group cursor-pointer" onClick={() => onEdit(rec)}>
                           <td className="px-6 py-4 font-mono font-bold text-emerald-600">{rec.transactionNo}</td>
                           <td className="px-6 py-4 text-slate-600">{rec.receivedDate}</td>
                           <td className="px-6 py-4 font-medium text-slate-800">{rec.supplierName}</td>
                           <td className="px-6 py-4 text-slate-600">{rec.claimType}</td>
                           <td className="px-6 py-4 text-center font-bold text-slate-700">{rec.items.length}</td>
                           <td className="px-6 py-4 text-center"><span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border bg-slate-100 text-slate-600 border-slate-200`}>{rec.status}</span></td>
                           <td className="px-6 py-4 text-right"><button className="text-slate-400 hover:text-emerald-600 p-2 rounded-lg hover:bg-emerald-50 transition-all"><Edit2 size={16} /></button></td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
         </div>
      </div>
   );
};

const CompanyReceivedForm = ({ initialData, onBack, onSuccess }: { initialData: CompanyReceived | null, onBack: () => void, onSuccess: () => void }) => {
   const { showNotification } = useNotification();
   const [header, setHeader] = useState({ transactionNo: initialData?.transactionNo || 'TO BE GENERATED', receivedDate: initialData?.receivedDate || new Date().toISOString().split('T')[0], supplierId: initialData?.supplierId || '', refCompanyClaimId: initialData?.refCompanyClaimId || '', claimType: (initialData?.claimType || 'Battery') as 'Battery' | 'Paid', memo: initialData?.memo || '', status: initialData?.status || 'Received' });
   const [items, setItems] = useState<CompanyReceivedItem[]>(initialData?.items || []);
   const [suppliers] = useState(getPartners('SUPPLIER'));
   const [claimAccounts] = useState(getPartners('CLAIM')); // ADDED: Fetch Claim Accounts
   const [products] = useState(getProducts());
   const [currentBalance, setCurrentBalance] = useState(0);

   useEffect(() => {
      if (items.length === 0) addItem();
      if (header.supplierId) setCurrentBalance(getPartnerBalance(header.supplierId));
   }, []);

   const handleSave = async () => {
      if (!header.supplierId) return showNotification('Please select a supplier', 'ERROR');
      if (items.length === 0) return showNotification('Please add at least one item', 'ERROR');
      try {
         const payload: any = { ...header, supplierName: suppliers.find(s => s.id === header.supplierId)?.name || '', items };
         if (initialData) { await updateCompanyReceived(initialData.id, payload); showNotification('Record Updated Successfully', 'SUCCESS'); }
         else { await createCompanyReceived(payload); showNotification('Record Created Successfully', 'SUCCESS'); }
         onSuccess();
      } catch (e: any) { showNotification(e.message, 'ERROR'); }
   };

   const addItem = () => { setItems([...items, { id: Math.random().toString(36).substr(2, 9), itemId: '', itemName: '', claimAccount: '', receiveDate: header.receivedDate, receivedQty: 1, unitPrice: 0, receiveAmount: 0, amount: 0, btrNo: '', lineStatus: 'Received', remarks: '' }]); };
   const updateItem = (index: number, field: keyof CompanyReceivedItem, value: any) => {
      const newItems = [...items];
      const row = newItems[index];
      // @ts-ignore
      row[field] = value;
      if (field === 'itemId') { const product = products.find(p => p.id === value); if (product) row.itemName = product.name; }
      if (field === 'receivedQty' || field === 'unitPrice') { const qty = field === 'receivedQty' ? Number(value) : row.receivedQty; const price = field === 'unitPrice' ? Number(value) : row.unitPrice; row.receiveAmount = qty * price; row.amount = row.receiveAmount; }
      setItems(newItems);
   };

   return (
      <div className="flex flex-col h-full bg-slate-50">
         <div className="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center shadow-sm no-print sticky top-0 z-20">
            <div className="flex items-center">
               <button onClick={onBack} className="mr-4 text-slate-400 hover:text-slate-600 p-2 rounded-full hover:bg-slate-100 transition-colors"><ArrowLeft size={20} /></button>
               <div><h2 className="text-xl font-bold text-slate-800 flex items-center">{initialData ? 'Edit Received Record' : 'New Received Entry'}</h2><p className="text-xs text-slate-500 font-medium mt-0.5">Supplier Return Receiving</p></div>
            </div>
            <div className="flex space-x-3">
               <button onClick={() => window.print()} className="p-2.5 text-slate-500 hover:text-[#7c3aed] hover:bg-violet-50 rounded-full border border-slate-200 transition-all shadow-sm"><Printer size={20} /></button>
               <button onClick={handleSave} className="flex items-center px-8 py-2.5 bg-[#9146ff] text-white font-extrabold rounded-full hover:bg-[#7c3ae2] shadow-[0_4px_25px_rgba(145, 70, 255, 0.4)] transform hover:-translate-y-0.5 active:scale-95 transition-all"><Save size={18} className="mr-2" /> Save Record</button>
            </div>
         </div>
         <div className="flex-1 flex flex-col p-4 md:p-6 overflow-hidden">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6 shrink-0">
               <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="space-y-4">
                     <div><label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Transaction #</label><input type="text" disabled value={header.transactionNo} className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-500 font-bold" /></div>
                     <div><label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Receive Date</label><input type="date" value={header.receivedDate} onChange={e => setHeader({ ...header, receivedDate: e.target.value })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500" /></div>
                  </div>
                  <div className="space-y-4 md:col-span-2">
                     <div>
                        <div className="flex justify-between items-center mb-1.5">
                           <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Supplier <span className="text-red-500">*</span></label>
                           {header.supplierId && (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${currentBalance > 0 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                                 Bal: {currentBalance.toLocaleString()} {currentBalance > 0 ? 'Dr' : 'Cr'}
                              </span>
                           )}
                        </div>
                        <PartnerSelect
                           partners={suppliers}
                           value={header.supplierId}
                           placeholder="Search Supplier..."
                           icon={Truck}
                           onChange={(sId) => { setHeader({ ...header, supplierId: sId }); setCurrentBalance(getPartnerBalance(sId)); }}
                        />
                     </div>
                     <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Claim Type</label><select value={header.claimType} onChange={e => setHeader({ ...header, claimType: e.target.value as any })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none font-medium"><option value="Battery">Battery</option><option value="Paid">Paid</option></select></div>
                        <div><label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Ref. Claim ID</label><input type="text" value={header.refCompanyClaimId} onChange={e => setHeader({ ...header, refCompanyClaimId: e.target.value })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Optional" /></div>
                     </div>
                  </div>
                  <div className="space-y-4"><div><label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Remarks</label><textarea value={header.memo} onChange={e => setHeader({ ...header, memo: e.target.value })} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500" rows={3} placeholder="..." /></div></div>
               </div>
            </div>
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden flex-1 flex flex-col">
               <div className="flex-1 overflow-auto">
                  <table className="w-full text-left border-collapse">
                     <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[11px] sticky top-0 z-10 border-b border-slate-200 shadow-sm">
                        <tr>
                           <th className="px-4 py-3 w-10 text-center border-r border-slate-200">#</th>
                           <th className="px-4 py-3 min-w-[200px] border-r border-slate-200">Item Name</th>
                           <th className="px-4 py-3 w-40 border-r border-slate-200">Claim Account</th>
                           <th className="px-4 py-3 w-32 border-r border-slate-200">Receive Date</th>
                           <th className="px-4 py-3 w-24 text-center border-r border-slate-200 bg-emerald-50 text-emerald-700">Rec. Qty</th>
                           <th className="px-4 py-3 w-24 text-right border-r border-slate-200">Unit Price</th>
                           <th className="px-4 py-3 w-32 text-right border-r border-slate-200 bg-slate-50">Rec. Amount</th>
                           <th className="px-4 py-3 w-32 text-right border-r border-slate-200">Total Amount</th>
                           <th className="px-4 py-3 w-32 border-r border-slate-200">BTR No.</th>
                           <th className="px-4 py-3 w-32 border-r border-slate-200">Status</th>
                           <th className="px-4 py-3 min-w-[150px] border-r border-slate-200">Remarks</th>
                           <th className="px-4 py-3 w-10 text-center no-print"></th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {items.map((item, idx) => (
                           <tr key={item.id} className="hover:bg-emerald-50/10 group transition-colors">
                              <td className="px-4 py-2 text-center text-slate-400 border-r border-slate-100">{idx + 1}</td>
                              <td className="p-0 border-r border-slate-100"><ItemSelect products={products} value={item.itemId} onChange={(val) => updateItem(idx, 'itemId', val)} /></td>
                              <td className="p-0 border-r border-slate-100">
                                 <select
                                    value={item.claimAccountId || ''}
                                    onChange={e => updateItem(idx, 'claimAccountId', e.target.value)}
                                    className="w-full h-10 px-2 bg-transparent outline-none text-xs font-medium text-slate-600 cursor-pointer focus:bg-white"
                                 >
                                    <option value="">Select Account</option>
                                    {claimAccounts.map(a => (
                                       <option key={a.id} value={a.id}>
                                          {a.name} {a.claimAccountType ? `(${a.claimAccountType === 'RECEIVABLE' ? 'Rec' : 'Pay'})` : ''}
                                       </option>
                                    ))}
                                 </select>
                              </td>
                              <td className="p-0 border-r border-slate-100"><input type="date" value={item.receiveDate || ''} onChange={e => updateItem(idx, 'receiveDate', e.target.value)} className="w-full h-10 px-2 bg-transparent outline-none text-xs focus:bg-white" /></td>
                              <td className="p-0 border-r border-slate-100 bg-emerald-50/10"><input type="number" value={item.receivedQty} onChange={e => updateItem(idx, 'receivedQty', parseInt(e.target.value) || 0)} className="w-full h-10 px-2 bg-transparent outline-none text-center font-bold text-emerald-700 focus:bg-white" /></td>
                              <td className="p-0 border-r border-slate-100"><input type="number" value={item.unitPrice} onChange={e => updateItem(idx, 'unitPrice', parseFloat(e.target.value) || 0)} className="w-full h-10 px-3 bg-transparent outline-none text-right text-xs focus:bg-white" /></td>
                              <td className="px-4 py-2 text-right font-mono font-bold text-slate-500 border-r border-slate-100 bg-slate-50">{item.receiveAmount.toLocaleString()}</td>
                              <td className="p-0 border-r border-slate-100"><input type="number" value={item.amount} onChange={e => updateItem(idx, 'amount', parseFloat(e.target.value) || 0)} className="w-full h-10 px-3 bg-transparent outline-none text-right font-bold text-slate-900 focus:bg-white" /></td>
                              <td className="p-0 border-r border-slate-100"><input type="text" value={item.btrNo || ''} onChange={e => updateItem(idx, 'btrNo', e.target.value)} className="w-full h-10 px-3 bg-transparent outline-none font-mono text-xs uppercase placeholder-slate-300 focus:bg-white" placeholder="-" /></td>
                              <td className="p-0 border-r border-slate-100"><select value={item.lineStatus || 'Received'} onChange={e => updateItem(idx, 'lineStatus', e.target.value)} className="w-full h-10 px-2 bg-transparent outline-none text-xs font-bold cursor-pointer focus:bg-white"><option value="Received">Received</option><option value="Pending">Pending</option><option value="Returned">Returned</option></select></td>
                              <td className="p-0 border-r border-slate-100"><input type="text" value={item.remarks || ''} onChange={e => updateItem(idx, 'remarks', e.target.value)} className="w-full h-10 px-3 bg-transparent outline-none text-xs text-slate-500 focus:bg-white" placeholder="..." /></td>
                              <td className="px-2 py-2 text-center no-print"><button onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={16} /></button></td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
               <div className="p-3 border-t border-slate-200 bg-slate-50 no-print flex justify-between items-center shrink-0">
                  <button onClick={addItem} className="flex items-center text-xs font-extrabold !text-white bg-[#9146ff] hover:bg-[#7c3ae2] px-5 py-2.5 rounded-full shadow-[0_4px_15px_rgba(201,176,240,0.3)] transition-all active:scale-95"><Plus size={14} className="mr-1" /> Add Row</button>
                  <div className="text-xs text-slate-400 font-medium">Total Items: <span className="font-bold text-slate-700">{items.length}</span></div>
               </div>
            </div>
         </div>
      </div>
   );
};

// ==========================================
// 5️⃣ CLAIM REPORT
// ==========================================

const ClaimReport = () => {
   const [reportType, setReportType] = useState<'CUSTOMER' | 'RECEIVED'>('CUSTOMER');
   const [partners, setPartners] = useState<BusinessPartner[]>([]);
   const [selectedPartner, setSelectedPartner] = useState<string>('');
   const [fromDate, setFromDate] = useState(new Date().toISOString().split('T')[0]);
   const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
   const [reportData, setReportData] = useState<any[]>([]);
   const [generated, setGenerated] = useState(false);
   const company = getCompanyProfile();
   const { showNotification } = useNotification();

   useEffect(() => {
      const type = reportType === 'CUSTOMER' ? 'CUSTOMER' : 'SUPPLIER';
      setPartners(getPartners(type));
      setSelectedPartner('');
      setGenerated(false);
   }, [reportType]);

   const handleGenerate = () => {
      const fromTime = new Date(fromDate).getTime();
      const toTime = new Date(toDate).getTime();

      if (isNaN(fromTime) || isNaN(toTime)) {
         showNotification("Please select valid dates", "ERROR");
         return;
      }

      setGenerated(true);
      let data = [];

      if (reportType === 'CUSTOMER') {
         data = getCustomerClaims().filter(c => {
            const cDate = new Date(c.claimDate).getTime();
            return (cDate >= fromTime && cDate <= toTime) && (selectedPartner ? c.customerId === selectedPartner : true);
         });
      }
      else {
         data = getCompanyReceived().filter(c => {
            const cDate = new Date(c.receivedDate).getTime();
            return (cDate >= fromTime && cDate <= toTime) && (selectedPartner ? c.supplierId === selectedPartner : true);
         });
      }
      setReportData(data);
   };

   const getReportTitle = () => {
      switch (reportType) {
         case 'CUSTOMER': return 'Customer Claim Report';
         case 'RECEIVED': return 'Company Received Report';
         default: return 'Claim Report';
      }
   };

   const isReceived = reportType === 'RECEIVED';
   const totalTransactions = reportData.length;
   const totalLines = reportData.reduce((sum, doc) => sum + doc.items.length, 0);
   const totalAmount = isReceived ? reportData.reduce((sum, doc) => sum + doc.items.reduce((ss: number, i: any) => ss + (i.receiveAmount || 0), 0), 0) : 0;
   const approvedCount = reportData.filter(doc => ['Approved', 'Received'].includes(doc.status)).length;

   return (
      <div className="bg-slate-50/50 rounded-xl shadow-none min-h-[600px] flex flex-col">
         {/* Filters Section */}
         <div className="p-6 mb-6 bg-white border border-slate-200 rounded-xl shadow-sm no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
               <div className="flex flex-wrap items-end gap-3 w-full">
                  <div className="w-full md:w-auto">
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">Report Type</label>
                     <select
                        className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500 min-w-[200px] h-10"
                        value={reportType}
                        onChange={(e) => setReportType(e.target.value as any)}
                     >
                        <option value="CUSTOMER">Customer Claims</option>
                        <option value="RECEIVED">Company Received</option>
                     </select>
                  </div>
                  <div className="w-full md:w-72">
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">
                        {reportType === 'CUSTOMER' ? 'Filter by Customer' : 'Filter by Supplier'}
                     </label>
                     <PartnerSelect
                        partners={partners}
                        value={selectedPartner}
                        placeholder={reportType === 'CUSTOMER' ? "All Customers" : "All Suppliers"}
                        icon={Search}
                        onChange={(val) => { setSelectedPartner(val); setGenerated(false); }}
                     />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">From</label>
                     <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none h-10" />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">To</label>
                     <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none h-10" />
                  </div>
                  <div className="flex gap-2">
                     <button
                        onClick={handleGenerate}
                        className="bg-[#9146ff] hover:bg-[#7c3ae2] text-white w-10 h-10 flex items-center justify-center rounded-full shadow-[0_4px_15px_rgba(145, 70, 255, 0.4)] transition-all active:scale-95"
                        title="Generate Report"
                     >
                        <Search size={20} />
                     </button>
                     {generated && (
                        <button
                           onClick={() => window.print()}
                           className="bg-[#7c3aed] hover:bg-[#6d28d9] text-white w-10 h-10 flex items-center justify-center rounded-full shadow-[0_4px_15px_rgba(124,58,237,0.4)] transition-all active:scale-95"
                           title="Print Report"
                        >
                           <Printer size={20} />
                        </button>
                     )}
                  </div>
               </div>
            </div>
         </div>

         {/* Report Display */}
         <div className="flex-1 overflow-auto">
            {!generated ? (
               <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50 py-20">
                  <BarChart3 size={64} className="mb-4 text-slate-300" />
                  <p className="text-lg font-bold">Select parameters and click search to generate report</p>
               </div>
            ) : (
               <div className="bg-white max-w-5xl mx-auto shadow-2xl border border-slate-200 print:shadow-none print:border-none print:w-full min-h-[1100px] relative pb-20 mb-10">
                  {/* Print Header */}
                  <div className="p-12 pb-6 border-b-2 border-slate-100">
                     <div className="flex justify-between items-start">
                        <div className="w-1/2">
                           <img src={company.logoUrl || "/logo.png"} alt="Logo" className="h-16 mb-4 object-contain" onError={(e: any) => e.target.style.display = 'none'} />
                           <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{company.name}</h1>
                           <div className="text-sm text-slate-500 mt-2 leading-relaxed whitespace-pre-line">{company.address}</div>
                           <div className="text-sm text-slate-500 mt-1 font-medium">Phone: {company.phone} &bull; Email: {company.email}</div>
                        </div>
                        <div className="text-right w-1/2">
                           <h2 className="text-3xl font-bold text-slate-800 uppercase tracking-widest text-opacity-90">{getReportTitle()}</h2>
                           <p className="text-slate-400 font-medium text-sm mt-1 uppercase tracking-wide">Generated on {new Date().toLocaleDateString()}</p>
                           {selectedPartner && (
                              <div className="mt-4 inline-block bg-slate-50 px-4 py-2 rounded-lg border border-slate-200 text-left">
                                 <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">Filter Applied</div>
                                 <div className="text-sm font-bold text-slate-700">{partners.find(p => p.id === selectedPartner)?.name}</div>
                              </div>
                           )}
                        </div>
                     </div>

                     {/* Stats Cards */}
                     <div className="mt-10 grid grid-cols-3 gap-6 no-print">
                        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-5 shadow-sm">
                           <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">Total Trans</span>
                              <div className="p-2 bg-blue-100 rounded-lg text-blue-600"><FileText size={16} /></div>
                           </div>
                           <div className="text-2xl font-extrabold text-blue-900">{totalTransactions}</div>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 shadow-sm">
                           <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Processed</span>
                              <div className="p-2 bg-emerald-100 rounded-lg text-emerald-600"><CheckCircle2 size={16} /></div>
                           </div>
                           <div className="text-2xl font-extrabold text-emerald-900">{approvedCount}</div>
                        </div>
                        <div className={`border rounded-2xl p-5 shadow-sm ${isReceived ? 'bg-indigo-50 border-indigo-100' : 'bg-orange-50 border-orange-100'}`}>
                           <div className="flex items-center justify-between mb-2">
                              <span className={`text-xs font-bold uppercase tracking-wider ${isReceived ? 'text-indigo-600' : 'text-orange-600'}`}>
                                 {isReceived ? 'Total Amount' : 'Items Count'}
                              </span>
                              <div className={`p-2 rounded-lg ${isReceived ? 'bg-indigo-100 text-indigo-600' : 'bg-orange-100 text-orange-600'}`}>
                                 {isReceived ? <Download size={16} /> : <Zap size={16} />}
                              </div>
                           </div>
                           <div className={`text-2xl font-extrabold ${isReceived ? 'text-indigo-900' : 'text-orange-900'}`}>
                              {isReceived ? `Rs. ${totalAmount.toLocaleString()}` : totalLines}
                           </div>
                        </div>
                     </div>

                     {/* Date Range Bar */}
                     <div className="mt-8 flex justify-between items-center bg-slate-900 text-white px-6 py-3 rounded-lg print:bg-slate-100 print:text-slate-900 print:border print:border-slate-300">
                        <span className="text-xs font-bold uppercase tracking-widest opacity-80">Report Period</span>
                        <span className="font-mono font-bold text-sm">
                           {new Date(fromDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                           <span className="mx-3 opacity-50">&rarr;</span>
                           {new Date(toDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                     </div>
                  </div>

                  <div className="p-12 pt-8">
                     <table className="w-full text-sm border-collapse">
                        <thead>
                           <tr className="border-b-2 border-slate-800 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                              <th className="py-4 text-left w-24">Date</th>
                              <th className="py-4 text-left w-32">Ref #</th>
                              <th className="py-4 text-left">{reportType === 'CUSTOMER' ? 'Customer' : 'Supplier'}</th>
                              <th className="py-4 text-center w-24">Type</th>
                              <th className="px-4 py-3 w-20 text-center">Items</th>
                              {isReceived && <th className="py-4 text-right w-32">Amount</th>}
                              <th className="py-4 text-center w-32">Status</th>
                           </tr>
                        </thead>
                        <tbody className="text-slate-700">
                           {reportData.length === 0 ? (
                              <tr><td colSpan={isReceived ? 7 : 6} className="py-12 text-center text-slate-400 italic">No records found matching criteria.</td></tr>
                           ) : reportData.map((doc, idx) => {
                              const dateVal = reportType === 'CUSTOMER' ? doc.claimDate : (isReceived ? doc.receivedDate : doc.submitDate);
                              const partnerName = reportType === 'CUSTOMER' ? doc.customerName : doc.supplierName;
                              const docAmount = isReceived ? doc.items.reduce((s: number, i: any) => s + (i.receiveAmount || 0), 0) : 0;
                              return (
                                 <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50 transition-colors group">
                                    <td className="py-4 font-mono text-xs text-slate-500">{new Date(dateVal).toLocaleDateString()}</td>
                                    <td className="py-4 font-bold text-blue-600 text-xs font-mono">{doc.transactionNo}</td>
                                    <td className="py-4 text-slate-800 font-bold group-hover:text-blue-700">{partnerName}</td>
                                    <td className="py-4 text-center text-slate-600 font-mono text-xs">{doc.claimType}</td>
                                    <td className="py-4 text-center text-slate-800 font-bold font-mono">{doc.items.length}</td>
                                    {isReceived && <td className="py-4 text-right font-bold text-slate-900 font-mono">Rs. {docAmount.toLocaleString()}</td>}
                                    <td className="py-4 text-center">
                                       <span className={`text-[10px] px-3 py-1 rounded-full font-bold uppercase tracking-wide border ${doc.status === 'Approved' || doc.status === 'Received'
                                          ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                          : doc.status === 'Rejected'
                                             ? 'bg-red-100 text-red-700 border-red-200'
                                             : 'bg-slate-100 text-slate-600 border-slate-200'
                                          }`}>
                                          {doc.status}
                                       </span>
                                    </td>
                                 </tr>
                              );
                           })
                           }
                        </tbody>
                        <tfoot>
                           <tr><td colSpan={isReceived ? 7 : 6} className="h-8"></td></tr>
                           <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                              <td colSpan={4} className="py-4 px-6 text-right uppercase tracking-wide text-slate-500">Summary Totals</td>
                              <td className="py-4 px-6 text-center font-mono text-xl text-blue-700">
                                 {totalLines} <span className="text-[10px] text-slate-400">Items</span>
                              </td>
                              {isReceived && (
                                 <td className="py-4 px-6 text-right text-xl text-emerald-700 font-mono">
                                    Rs. {totalAmount.toLocaleString()}
                                 </td>
                              )}
                              <td className="py-4 px-6 text-center font-mono text-xl text-slate-700">
                                 {totalTransactions} <span className="text-[10px] text-slate-400">Trans</span>
                              </td>
                           </tr>
                        </tfoot>
                     </table>
                  </div>

                  {/* Report Footer */}
                  <div className="absolute bottom-0 w-full p-8 border-t border-slate-100 text-center">
                     <div className="text-xs text-slate-400 font-medium uppercase tracking-widest mb-1">{company.name} &bull; ERP Generated Document</div>
                     <div className="text-[10px] text-slate-300">This report summarizes claim activity for the specified period.</div>
                  </div>
               </div>
            )}
         </div>
      </div>
   );
};

// ==========================================
// 6️⃣ CLAIM ACCOUNT LEDGER
// ==========================================

const ClaimAccountLedger = ({ initialAccountId, onBack }: { initialAccountId: string | null, onBack: () => void }) => {
   const [partners] = useState(getPartners('CLAIM'));
   const [selectedPartner, setSelectedPartner] = useState<string>(initialAccountId || '');
   const [fromDate, setFromDate] = useState(new Date().toISOString().split('T')[0]);
   const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);

   const [ledgerData, setLedgerData] = useState<any[]>([]);
   const [generated, setGenerated] = useState(false);
   const [openingBal, setOpeningBal] = useState(0);

   const { showNotification } = useNotification();
   const company = getCompanyProfile();

   useEffect(() => {
      if (initialAccountId) {
         setSelectedPartner(initialAccountId);
         handleGenerate(initialAccountId);
      }
   }, [initialAccountId]);

   const handleGenerate = (pid = selectedPartner) => {
      if (!pid) {
         showNotification("Please select a Claim Account first", 'ERROR');
         return;
      }

      setGenerated(true);
      const partner = partners.find(p => p.id === pid);
      if (!partner) return;

      const allEntries = getEntityLedger(pid);

      let op = 0;
      const filtered: any[] = [];

      // Normalize dates for proper comparison
      const fromTime = new Date(fromDate).getTime();
      const toTime = new Date(toDate).getTime();

      allEntries.forEach(entry => {
         const entryTime = new Date(entry.date).getTime();
         const isDrType = partner.claimAccountType === 'RECEIVABLE';
         const net = isDrType ? (entry.debit - entry.credit) : (entry.credit - entry.debit);

         if (entryTime < fromTime) {
            op += net;
         } else if (entryTime >= fromTime && entryTime <= toTime) {
            filtered.push(entry);
         }
      });

      setOpeningBal(op);
      setLedgerData(filtered);
   };

   let runningBalance = openingBal;
   const currentPartner = partners.find(p => p.id === selectedPartner);

   return (
      <div className="flex flex-col h-full bg-slate-50">
         {/* Toolbar */}
         <div className="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center shadow-sm no-print sticky top-0 z-20">
            <div className="flex items-center">
               <button onClick={onBack} className="mr-4 text-slate-400 hover:text-slate-600 p-2 rounded-full hover:bg-slate-100 transition-colors">
                  <ArrowLeft size={20} />
               </button>
               <div>
                  <h2 className="text-xl font-bold text-slate-800">Account Statement</h2>
                  <p className="text-xs text-slate-500 font-medium">Financial Transaction History</p>
               </div>
            </div>
            <div className="flex space-x-3">
               <button onClick={() => window.print()} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg border border-gray-200" title="Print Ledger">
                  <Printer size={20} />
               </button>
            </div>
         </div>

         <div className="flex-1 p-4 md:p-6 overflow-auto">
            {/* Controls */}
            <div className="max-w-5xl mx-auto mb-6 bg-white p-6 rounded-xl border border-slate-200 shadow-sm no-print">
               <div className="flex flex-wrap items-end gap-4">
                  <div className="flex-1 min-w-[300px]">
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">Select Claim Account</label>
                     <PartnerSelect
                        partners={partners}
                        value={selectedPartner}
                        placeholder="Search Claim Account..."
                        icon={Search}
                        onChange={(val) => { setSelectedPartner(val); setGenerated(false); }}
                     />
                  </div>
                  <div className="w-40">
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">From</label>
                     <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none h-10" />
                  </div>
                  <div className="w-40">
                     <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">To</label>
                     <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium outline-none h-10" />
                  </div>
                  <button
                     onClick={() => handleGenerate()}
                     className="bg-blue-600 hover:bg-blue-700 text-white px-6 h-10 flex items-center justify-center rounded-lg shadow-md font-bold transition-all active:scale-95"
                  >
                     <Search size={18} className="mr-2" /> Show Ledger
                  </button>
               </div>
            </div>

            {!generated ? (
               <div className="h-64 flex flex-col items-center justify-center text-slate-400 opacity-50">
                  <FileText size={64} className="mb-4 text-slate-300" />
                  <p className="text-lg font-bold">Select account and click Show Ledger</p>
               </div>
            ) : (
               <div className="bg-white max-w-5xl mx-auto shadow-2xl border border-slate-200 print:shadow-none print:border-none print:w-full min-h-[1100px] relative pb-20 mb-10 overflow-hidden rounded-2xl">
                  {/* Print Header */}
                  <div className="p-12 pb-6 border-b-2 border-slate-100">
                     <div className="flex justify-between items-start">
                        <div className="w-1/2">
                           <img src={company.logoUrl || "/logo.png"} alt="Logo" className="h-16 mb-4 object-contain" onError={(e: any) => e.target.style.display = 'none'} />
                           <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{company.name}</h1>
                           <div className="text-sm text-slate-500 mt-2 whitespace-pre-line">{company.address}</div>
                           <div className="text-sm text-slate-500 mt-1 font-medium">Phone: {company.phone} &bull; Email: {company.email}</div>
                        </div>
                        <div className="text-right w-1/2">
                           <h2 className="text-3xl font-bold text-slate-800 uppercase tracking-widest text-opacity-90">Account Statement</h2>
                           <p className="text-slate-400 font-medium text-sm mt-1 uppercase tracking-wide">Generated on {new Date().toLocaleDateString()}</p>

                           <div className="mt-6 bg-slate-50 p-5 rounded-xl border border-slate-200 text-left inline-block w-72 shadow-sm">
                              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Account Name</div>
                              <div className="font-bold text-slate-800 text-lg leading-tight">{currentPartner?.name}</div>
                              {currentPartner?.companyName && <div className="text-sm text-slate-500 mt-1 font-medium">{currentPartner.companyName}</div>}
                              <div className="text-xs text-slate-400 mt-1 font-mono">{currentPartner?.phone || ''}</div>
                           </div>
                        </div>
                     </div>

                     <div className="mt-8 flex justify-between items-center bg-slate-900 text-white px-6 py-3 rounded-lg print:bg-slate-100 print:text-slate-900 print:border print:border-slate-300">
                        <span className="text-xs font-bold uppercase tracking-widest opacity-80">Statement Period</span>
                        <span className="font-mono font-bold text-sm">
                           {new Date(fromDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                           <span className="mx-3 opacity-50">&rarr;</span>
                           {new Date(toDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                     </div>
                  </div>

                  <div className="p-12 pt-8">
                     <table className="w-full text-sm border-collapse">
                        <thead>
                           <tr className="border-b-2 border-slate-800 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                              <th className="py-4 text-left w-24">Date</th>
                              <th className="py-4 text-left">Description / Particulars</th>
                              <th className="py-4 text-right w-32">Debit</th>
                              <th className="py-4 text-right w-32">Credit</th>
                              <th className="py-4 text-right w-40 bg-slate-50 text-slate-800 border-l border-slate-100">Balance</th>
                           </tr>
                        </thead>
                        <tbody className="text-slate-700">
                           {/* Opening Balance Row */}
                           <tr className="border-b border-slate-200 bg-slate-50/60">
                              <td className="py-4 px-2 text-slate-400 text-xs italic font-mono">B/F</td>
                              <td className="py-4 font-medium text-slate-600 italic">Opening Balance Brought Forward</td>
                              <td></td>
                              <td></td>
                              <td className="py-4 text-right font-mono font-bold bg-slate-50 border-l border-slate-100">{openingBal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                           </tr>

                           {ledgerData.length === 0 ? (
                              <tr><td colSpan={5} className="py-12 text-center text-slate-400 italic font-medium">No transactions found in this period.</td></tr>
                           ) : (
                              ledgerData.map((entry, idx) => {
                                 const isDrType = currentPartner?.claimAccountType === 'RECEIVABLE';
                                 const net = isDrType ? (entry.debit - entry.credit) : (entry.credit - entry.debit);
                                 runningBalance += net;
                                 return (
                                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50 transition-colors group">
                                       <td className="py-4 font-mono text-xs text-slate-500">{new Date(entry.date).toLocaleDateString()}</td>
                                       <td className="py-4 font-medium text-slate-800 group-hover:text-blue-700 transition-colors pr-4">{entry.description}</td>
                                       <td className="py-4 text-right font-mono text-slate-600 font-medium">
                                          {entry.debit > 0 ? entry.debit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : <span className="text-slate-200">-</span>}
                                       </td>
                                       <td className="py-4 text-right font-mono text-slate-600 font-medium">
                                          {entry.credit > 0 ? entry.credit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : <span className="text-slate-200">-</span>}
                                       </td>
                                       <td className="py-4 text-right font-mono font-bold text-slate-900 bg-slate-50 border-l border-slate-100">
                                          {runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                       </td>
                                    </tr>
                                 );
                              })
                           )}
                        </tbody>
                        <tfoot>
                           <tr><td colSpan={5} className="h-8"></td></tr>
                           <tr className="bg-slate-900 text-white shadow-lg">
                              <td colSpan={2} className="py-5 px-6 font-bold text-right uppercase tracking-wider text-slate-300">Closing Balance</td>
                              <td colSpan={3} className="py-5 px-6 font-bold font-mono text-right text-xl">
                                 Rs. {runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                           </tr>
                        </tfoot>
                     </table>
                  </div>

                  <div className="absolute bottom-0 w-full p-8 border-t border-slate-100 text-center">
                     <div className="text-xs text-slate-400 font-medium uppercase tracking-widest mb-1">{company.name} &bull; ERP Generated Document</div>
                     <div className="text-[10px] text-slate-300 italic">This statement serves as an official record of account history. Please notify us of any discrepancies immediately.</div>
                  </div>
               </div>
            )}
         </div>
      </div>
   );
};


export default Claim;
