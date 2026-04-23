
import React, { useState, useEffect, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getAccounts, getLedgerEntries, createJournalTransaction, createAccount, deleteAccount, updateAccount, getSessionUser, getCompanyProfile } from '../services/erpService';
import { GenericSearchSelect } from '../components/SearchableSelects';
import { useNotification } from '../contexts/NotificationContext';
import { Calculator, FileText, Search, Save, ChevronDown, List, ArrowRight, RefreshCw, ToggleLeft, ToggleRight, Sparkles, Plus, Trash2, Folder, X, Briefcase, TrendingUp, TrendingDown, Wallet, Landmark, Check, Edit2, Printer, Download, ArrowLeft } from 'lucide-react';
import { AccountType, Account } from '../types';

const Accounting = ({ initialTab, initialEntityId, setIsDirty }: { initialTab?: 'LEDGER' | 'JOURNAL' | 'ACCOUNTS', initialEntityId?: string, setIsDirty: (d: boolean) => void }) => {
  const [activeTab, setActiveTab] = useState<'LEDGER' | 'JOURNAL' | 'ACCOUNTS'>('LEDGER');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
    setIsDirty(false);
  }, [initialTab]);

  useEffect(() => {
    const handleSync = () => {
      // Trigger a re-render of the whole accounting module if needed
      // Most of the logic is in sub-components, so we'll add it there too
    };
    window.addEventListener('erp-data-updated', handleSync);
    return () => window.removeEventListener('erp-data-updated', handleSync);
  }, []);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header & Tabs */}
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
            <Calculator size={22} className="md:w-7 md:h-7" strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="text-lg md:text-3xl font-black text-slate-800 tracking-tight leading-none uppercase">General Ledger</h2>
            <p className="hidden md:block text-xs text-slate-400 font-bold uppercase tracking-[0.2em] mt-2 italic">Double-entry bookkeeping & digital archives</p>
          </div>
        </div>

        <div className="flex bg-slate-100/80 backdrop-blur-md p-1 rounded-[1.25rem] border border-slate-200 shadow-inner w-full lg:w-auto shrink-0 mt-2 lg:mt-0">
          <button
            onClick={() => { setActiveTab('LEDGER'); setIsDirty(false); }}
            className={`flex-1 lg:flex-none px-3 lg:px-8 py-2.5 rounded-full text-[9px] md:text-xs font-black uppercase tracking-widest transition-all duration-500 flex items-center justify-center active:scale-95 ${activeTab === 'LEDGER'
                ? 'bg-[#9146ff] !text-white shadow-xl shadow-[#9146ff]/20'
                : 'text-slate-400 hover:text-slate-900 hover:bg-white/40'
              }`}
          >
            Ledger View
          </button>
          <button
            onClick={() => { setActiveTab('JOURNAL'); setIsDirty(false); }}
            className={`flex-1 lg:flex-none px-3 lg:px-8 py-2.5 rounded-full text-[9px] md:text-xs font-black uppercase tracking-widest transition-all duration-500 flex items-center justify-center active:scale-95 ${activeTab === 'JOURNAL'
                ? 'bg-[#9146ff] !text-white shadow-xl shadow-[#9146ff]/20'
                : 'text-slate-400 hover:text-slate-900 hover:bg-white/40'
              }`}
          >
            Journal Entry
          </button>
          <button
            onClick={() => { setActiveTab('ACCOUNTS'); setIsDirty(false); }}
            className={`flex-1 lg:flex-none px-3 lg:px-8 py-2.5 rounded-full text-[9px] md:text-xs font-black uppercase tracking-widest transition-all duration-500 flex items-center justify-center active:scale-95 ${activeTab === 'ACCOUNTS'
                ? 'bg-[#9146ff] !text-white shadow-xl shadow-[#9146ff]/20'
                : 'text-slate-400 hover:text-slate-900 hover:bg-white/40'
              }`}
          >
            Accounts
          </button>
        </div>
      </div>

      {activeTab === 'LEDGER' && <LedgerTab initialAccountId={initialEntityId} />}
      {activeTab === 'JOURNAL' && <JournalVoucherView setIsDirty={setIsDirty} />}
      {activeTab === 'ACCOUNTS' && <AccountsManagementView />}
    </div>
  );
};




// --- JOURNAL VOUCHER (JV) COMPONENT ---
const JournalVoucherView = ({ setIsDirty }: { setIsDirty: (d: boolean) => void }) => {
  const [accounts] = useState(getAccounts());
  const { showNotification } = useNotification();
  const [mode, setMode] = useState<'SINGLE' | 'DOUBLE'>('SINGLE');
  const user = getSessionUser();
  const isAdmin = user?.role === 'ADMIN';

  // Double Entry Form State
  const [doubleForm, setDoubleForm] = useState({
    date: new Date().toISOString().split('T')[0],
    debitAccountId: '',
    creditAccountId: '',
    amount: '',
    description: ''
  });

  // Single Entry Form State
  const [singleForm, setSingleForm] = useState({
    date: new Date().toISOString().split('T')[0],
    targetAccountId: '',
    type: 'OPENING' as 'OPENING' | 'ADJUSTMENT',
    amount: '',
    description: ''
  });

  const updateSingle = (updates: any) => {
    setSingleForm(prev => ({ ...prev, ...updates }));
    setIsDirty(true);
  };

  const updateDouble = (updates: any) => {
    setDoubleForm(prev => ({ ...prev, ...updates }));
    setIsDirty(true);
  };

  if (!isAdmin) {
    // ... existing UI ...
    return (
      <div className="bg-white rounded-2xl shadow-premium border border-slate-200 p-12 flex flex-col items-center justify-center min-h-[400px]">
        <div className="p-6 bg-amber-50 rounded-full text-amber-500 mb-6">
          <Landmark size={48} />
        </div>
        <h3 className="text-xl font-bold text-slate-800 mb-2">Access Restricted</h3>
        <p className="text-slate-500 text-center max-w-sm">
          Manual journal entries and opening balance adjustments are restricted to administrators only.
          Please contact your administrator for financial modifications.
        </p>
      </div>
    );
  }

  const accountOptions = accounts.map(a => ({ id: a.id, name: `${a.code} - ${a.name}`, type: a.type }));
  const OPENING_EQUITY_ID = '3900';

  // --- LOGIC: AUTOMATIC ACCOUNTING RULES ---
  const handleSingleEntrySubmit = async () => {
    try {
      const amountVal = Number(singleForm.amount);
      if (!singleForm.targetAccountId) { showNotification("Please select an Account", 'ERROR'); return; }
      if (!amountVal || amountVal <= 0) { showNotification("Amount must be greater than zero", 'ERROR'); return; }

      const targetAcc = accounts.find(a => a.id === singleForm.targetAccountId);
      if (!targetAcc) return;

      let debitAccId = '';
      let creditAccId = '';

      const isAssetOrExpense = targetAcc.type === AccountType.ASSET || targetAcc.type === AccountType.EXPENSE;

      if (isAssetOrExpense) {
        debitAccId = targetAcc.id;
        creditAccId = OPENING_EQUITY_ID;
      } else {
        creditAccId = targetAcc.id;
        debitAccId = OPENING_EQUITY_ID;
      }

      const desc = singleForm.description || `Opening Balance - ${targetAcc.name}`;

      await createJournalTransaction({
        date: singleForm.date,
        debitAccountId: debitAccId,
        creditAccountId: creditAccId,
        amount: amountVal,
        description: desc
      });

      showNotification("Opening Balance Recorded Successfully", 'SUCCESS');
      setIsDirty(false);
      setSingleForm({ ...singleForm, amount: '', description: '', targetAccountId: '' });

    } catch (e: any) {
      showNotification(e.message, 'ERROR');
    }
  };

  const handleDoubleEntrySubmit = async () => {
    try {
      if (!doubleForm.debitAccountId || !doubleForm.creditAccountId) {
        showNotification("Please select both Debit and Credit accounts", 'ERROR');
        return;
      }
      if (doubleForm.debitAccountId === doubleForm.creditAccountId) {
        showNotification("Debit and Credit accounts cannot be the same", 'ERROR');
        return;
      }
      if (!doubleForm.amount || Number(doubleForm.amount) <= 0) {
        showNotification("Amount must be greater than zero", 'ERROR');
        return;
      }

      await createJournalTransaction({
        date: doubleForm.date,
        debitAccountId: doubleForm.debitAccountId,
        creditAccountId: doubleForm.creditAccountId,
        amount: Number(doubleForm.amount),
        description: doubleForm.description || 'Manual Journal Entry'
      });

      showNotification("Journal Voucher Posted Successfully", 'SUCCESS');
      setIsDirty(false);
      setDoubleForm({
        date: new Date().toISOString().split('T')[0],
        debitAccountId: '',
        creditAccountId: '',
        amount: '',
        description: ''
      });

    } catch (err: any) {
      showNotification(err.message, 'ERROR');
    }
  };

  return (
    <div className="w-full">
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">

        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-5 flex justify-between items-center border-b border-slate-700 relative overflow-hidden">
           <div className="absolute left-0 top-0 w-40 h-40 bg-primary/20 rounded-full -translate-x-1/2 -translate-y-1/2 blur-2xl"></div>
           <div className="relative z-10">
             <h3 className="font-extrabold text-xl tracking-wide flex items-center">
               General Journal
               {mode === 'SINGLE' && <span className="ml-3 bg-primary/20 text-primary text-[10px] px-2 py-1 rounded-full uppercase tracking-wider font-black">Single Entry</span>}
             </h3>
             <p className="text-slate-400 text-xs mt-0.5 font-bold">
               {mode === 'SINGLE' ? 'Smart Opening Balance & Adjustment Wizard' : 'Professional Double Entry System'}
             </p>
           </div>
 
           <div className="flex items-center space-x-3 relative z-10">
             <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{mode === 'SINGLE' ? 'Simple' : 'Advanced'}</span>
             <button
               onClick={() => { setMode(mode === 'SINGLE' ? 'DOUBLE' : 'SINGLE'); setIsDirty(false); }}
               className="p-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 transition-all text-slate-400 hover:text-primary"
               title="Toggle Mode"
             >
               {mode === 'SINGLE' ? <ToggleLeft size={24} /> : <ToggleRight size={24} />}
             </button>
           </div>
         </div>

        <div className="p-4 md:p-8 bg-gray-50/50 space-y-6 md:space-y-8">

          {/* SINGLE ENTRY MODE UI */}
          {mode === 'SINGLE' && (
            <div className="animate-in fade-in slide-in-from-left-4 duration-300">
              <div className="bg-white p-8 rounded-xl border border-purple-100 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <Sparkles size={100} className="text-purple-600" />
                </div>

                <div className="relative z-10">
                  <h4 className="font-bold text-gray-800 mb-6 flex items-center">
                    <span className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mr-3 text-sm">1</span>
                    What do you want to record?
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Transaction Date</label>
                      <input
                        type="date"
                        value={singleForm.date}
                        onChange={e => updateSingle({ date: e.target.value })}
                        className="erp-input p-3 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Select Account</label>
                      <GenericSearchSelect
                        options={accountOptions}
                        value={singleForm.targetAccountId}
                        onChange={(val) => updateSingle({ targetAccountId: val })}
                        placeholder="Cash in Hand, Loan Payable..."
                        icon={List}
                      />
                    </div>
                  </div>

                  <div className="mb-8">
                     <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Opening Amount</label>
                     <div className="relative group">
                       <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                         <span className="text-slate-400 font-bold text-xl transition-colors group-focus-within:text-primary"></span>
                       </div>
                       <input
                         type="number"
                         min="0"
                         value={singleForm.amount}
                         onChange={e => updateSingle({ amount: e.target.value })}
                         className="erp-input pl-14 pr-4 py-6 text-2xl font-black h-auto bg-white/50 backdrop-blur-sm"
                         placeholder="0.00"
                       />
                     </div>
                  </div>

                  <div className="mb-6">
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Description (Optional)</label>
                    <input
                      type="text"
                      value={singleForm.description}
                      onChange={e => updateSingle({ description: e.target.value })}
                      className="erp-input p-3 text-sm font-bold"
                      placeholder="Initial cash from owner"
                    />
                  </div>

                  <button
                    onClick={handleSingleEntrySubmit}
                    className="erp-button erp-button-primary w-full py-3 md:py-4 text-[10px] md:text-sm active:scale-95 shadow-lg shadow-primary-glow font-black uppercase tracking-widest"
                  >
                    <Save size={18} className="mr-2" />
                    Commit Record
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* DOUBLE ENTRY MODE UI (Legacy) */}
          {mode === 'DOUBLE' && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-300">
              {/* Header Info */}
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                 <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Transaction Date</label>
                   <input
                     type="date"
                     value={doubleForm.date}
                     onChange={e => updateDouble({ date: e.target.value })}
                     className="erp-input p-3 text-sm font-bold shadow-sm"
                   />
                 </div>
                 <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Narration / Description</label>
                   <input
                     type="text"
                     placeholder="General adjustment..."
                     value={doubleForm.description}
                     onChange={e => updateDouble({ description: e.target.value })}
                     className="erp-input p-3 text-sm font-bold shadow-sm"
                   />
                 </div>
               </div>

              {/* Double Entry Section */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm relative mb-8">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gray-200 text-gray-500 text-xs font-bold px-3 py-1 rounded-full uppercase">
                  Double Entry
                </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start relative z-10">
                   {/* DEBIT SIDE */}
                   <div className="space-y-4">
                     <div className="flex items-center text-emerald-700 font-black text-[10px] uppercase tracking-widest mb-2 border-b border-emerald-100 pb-2">
                       <span className="bg-emerald-100 px-2 py-0.5 rounded shadow-sm mr-2 text-emerald-600">DR</span> Debit Side
                     </div>
                     <GenericSearchSelect
                       options={accountOptions}
                       value={doubleForm.debitAccountId}
                       onChange={(val) => updateDouble({ debitAccountId: val })}
                       placeholder="Select Account to Debit..."
                       icon={List}
                     />
                   </div>
 
                   {/* CREDIT SIDE */}
                   <div className="space-y-4">
                     <div className="flex items-center text-rose-700 font-black text-[10px] uppercase tracking-widest mb-2 border-b border-rose-100 pb-2">
                       <span className="bg-rose-100 px-2 py-0.5 rounded shadow-sm mr-2 text-rose-600">CR</span> Credit Side
                     </div>
                     <GenericSearchSelect
                       options={accountOptions}
                       value={doubleForm.creditAccountId}
                       onChange={(val) => updateDouble({ creditAccountId: val })}
                       placeholder="Select Account to Credit..."
                       icon={List}
                     />
                   </div>
                 </div>

                {/* Amount - Centered */}
                 <div className="mt-8 pt-8 border-t border-slate-100 flex justify-center relative z-10">
                   <div className="w-full max-w-sm">
                     <label className="block text-center text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Transaction Total</label>
                     <div className="relative group">
                       <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
                         <span className="text-slate-400 font-bold text-2xl transition-colors group-focus-within:text-primary"></span>
                       </div>
                       <input
                         type="number"
                         min="0"
                         value={doubleForm.amount}
                         onChange={e => updateDouble({ amount: e.target.value })}
                         className="erp-input pl-16 pr-6 py-4 text-center text-2xl font-black h-auto bg-slate-50/50 backdrop-blur-sm shadow-inner"
                         placeholder="0.00"
                       />
                     </div>
                   </div>
                 </div>
             </div>

               <button
                 onClick={handleDoubleEntrySubmit}
                 className="erp-button erp-button-primary w-full py-4 text-xs md:text-sm active:scale-95 shadow-lg shadow-primary/20 mt-4 h-[55px]"
               >
                 <Save size={20} className="mr-2" />
                 POST JOURNAL VOUCHER
               </button>
        </div>
          )}

        </div>
      </div>
    </div>
  );
};


// --- ACCOUNTS MANAGEMENT VIEW ---
const AccountsManagementView = () => {
  const [accounts, setAccounts] = useState<Account[]>(getAccounts());
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<Account | null>(null);
  const { showNotification } = useNotification();
  const user = getSessionUser();
  const isAdmin = user?.role === 'ADMIN';

  const refreshAccounts = () => {
    setAccounts([...getAccounts()]);
  };

  const handleDeleteAccount = async (id: string) => {
    if (!window.confirm("Delete this account? This will only work if there are no transactions linked to it.")) return;
    try {
      await deleteAccount(id);
      showNotification("Account deleted successfully", 'SUCCESS');
      refreshAccounts();
    } catch (err: any) {
      showNotification(err.message, 'ERROR');
    }
  };

  const types = [AccountType.ASSET, AccountType.LIABILITY, AccountType.EQUITY, AccountType.INCOME, AccountType.EXPENSE];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="text-xl font-black text-slate-800 uppercase">Chart of Accounts</h3>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">Manage your financial structures and categories</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="erp-button erp-button-primary px-6 py-3 h-auto text-[10px] font-black uppercase tracking-widest shadow-xl shadow-primary/20 flex items-center gap-2"
          >
            <Plus size={18} strokeWidth={3} /> Add New Account
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {types.map(type => (
          <div key={type} className="bg-white rounded-3xl border border-slate-200 shadow-premium overflow-hidden">
            <div className={`p-4 border-b flex items-center justify-between ${
              type === AccountType.ASSET ? 'bg-emerald-50 border-emerald-100 text-emerald-700' :
              type === AccountType.LIABILITY ? 'bg-orange-50 border-orange-100 text-orange-700' :
              type === AccountType.INCOME ? 'bg-blue-50 border-blue-100 text-blue-700' :
              type === AccountType.EXPENSE ? 'bg-rose-50 border-rose-100 text-rose-700' :
              'bg-purple-50 border-purple-100 text-purple-700'
            }`}>
              <h4 className="font-black uppercase tracking-widest text-xs">{type} Accounts</h4>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-white/50 rounded-full">
                {accounts.filter(a => a.type === type).length}
              </span>
            </div>
            <div className="divide-y divide-slate-50 max-h-[400px] overflow-y-auto custom-scrollbar">
              {accounts.filter(a => a.type === type).map(acc => (
                <div key={acc.id} className="p-4 hover:bg-slate-50 transition-colors group flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-[10px] font-bold text-slate-400">{acc.code}</span>
                      {acc.isSystem && <span className="text-[8px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase tracking-tighter">System</span>}
                    </div>
                    <div className="font-bold text-slate-700 text-sm">{acc.name}</div>
                  </div>
                  {isAdmin && !acc.isSystem && (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                      <button 
                        onClick={() => setAccountToEdit(acc)}
                        className="p-2 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-xl transition-all"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        onClick={() => handleDeleteAccount(acc.id)}
                        className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {accounts.filter(a => a.type === type).length === 0 && (
                <div className="p-8 text-center text-slate-400 text-[10px] font-bold uppercase italic">No accounts in this category</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {showCreateModal && <CreateAccountModal onClose={() => setShowCreateModal(false)} onSuccess={refreshAccounts} />}
      {accountToEdit && <CreateAccountModal editingAccount={accountToEdit} onClose={() => setAccountToEdit(null)} onSuccess={refreshAccounts} />}
    </div>
  );
};


// --- LEDGER VIEW & ACCOUNT MANAGER ---
const LedgerTab = ({ initialAccountId }: { initialAccountId?: string }) => {
  const [accounts, setAccounts] = useState<Account[]>(getAccounts());
  const [selectedAccountId, setSelectedAccountId] = useState<string>(initialAccountId || accounts[0]?.id || '');

  useEffect(() => {
    const handleSyncRefresh = () => {
       console.log("🔄 Accounting Sync: Refreshing Ledger...");
       setAccounts([...getAccounts()]);
    };
    window.addEventListener('erp-data-updated', handleSyncRefresh);
    return () => window.removeEventListener('erp-data-updated', handleSyncRefresh);
  }, []);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<Account | null>(null);
  const { showNotification } = useNotification();
  const user = getSessionUser();
  const isAdmin = user?.role === 'ADMIN';

  const ledgerEntries = getLedgerEntries().filter(e => e.accountId === selectedAccountId);

  // Pre-calculate running balance on the FULL list before filtering
  let runningBalance = 0;
  const entriesWithBalance = ledgerEntries.map(entry => {
    const accType = accounts.find(a => a.id === selectedAccountId)?.type;
    const isAssetExpense = accType === 'ASSET' || accType === 'EXPENSE';

    if (isAssetExpense) {
      runningBalance += (entry.debit - entry.credit);
    } else {
      runningBalance += (entry.credit - entry.debit);
    }
    return { ...entry, balance: runningBalance };
  });

  // Apply search filter after balance calculation to maintain balance integrity
  const filteredEntries = entriesWithBalance.filter(entry =>
    entry.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    entry.date.includes(searchTerm)
  );

  const refreshAccounts = () => {
    setAccounts([...getAccounts()]);
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const company = getCompanyProfile();
    const account = accounts.find(a => a.id === selectedAccountId);
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(40);
    doc.text(company.name, 20, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Account Ledger: ${account?.name} (${account?.code})`, 20, 27);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - 20, 20, { align: 'right' });

    const tableData = filteredEntries.map(entry => [
      entry.date,
      entry.description,
      entry.debit > 0 ? entry.debit.toLocaleString() : '-',
      entry.credit > 0 ? entry.credit.toLocaleString() : '-',
      Math.abs(entry.balance).toLocaleString() + (entry.balance >= 0 ? ' Dr' : ' Cr')
    ]);

    autoTable(doc, {
      startY: 40,
      head: [['Date', 'Particulars', 'Debit', 'Credit', 'Balance']],
      body: tableData,
      headStyles: { fillColor: [145, 70, 255] }
    });

    doc.save(`${company.name.replace(/\s+/g, '_')}_Ledger_${account?.name.replace(/\s+/g, '_')}.pdf`);
  };

  const handleDeleteAccount = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent selection
    if (!window.confirm("Are you sure you want to delete this account? This action cannot be undone.")) return;

    try {
      await deleteAccount(id);
      showNotification("Account deleted successfully", 'SUCCESS');
      refreshAccounts();
      if (selectedAccountId === id) setSelectedAccountId(accounts[0]?.id || '');
    } catch (err: any) {
      showNotification(err.message, 'ERROR');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Account Selector Sidebar */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden lg:col-span-1 h-[400px] lg:h-[calc(100vh-220px)] flex flex-col">
        <div className="p-4 bg-slate-50 border-b flex justify-between items-center">
          <h3 className="font-black text-slate-800 text-xs flex items-center uppercase tracking-widest">
            <Folder size={16} className="mr-2 text-primary" /> Chart of Accounts
          </h3>
          {isAdmin && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="p-1.5 bg-primary text-white rounded-lg shadow-md hover:bg-primary/90 transition-all active:scale-95"
              title="Create New Account"
            >
              <Plus size={16} />
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 custom-scrollbar">
          {accounts.map(acc => {
            // Color coding based on type
            let badgeColor = 'bg-slate-100 text-slate-600';
            if (acc.type === AccountType.ASSET) badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-100';
            if (acc.type === AccountType.LIABILITY) badgeColor = 'bg-orange-50 text-orange-700 border-orange-100';
            if (acc.type === AccountType.INCOME) badgeColor = 'bg-blue-50 text-blue-700 border-blue-100';
            if (acc.type === AccountType.EXPENSE) badgeColor = 'bg-rose-50 text-rose-700 border-rose-100';
            if (acc.type === AccountType.EQUITY) badgeColor = 'bg-purple-50 text-purple-700 border-purple-100';

            return (
              <div
                key={acc.id}
                onClick={() => { setSelectedAccountId(acc.id); setSearchTerm(''); }}
                className={`w-full text-left px-4 py-3 text-sm hover:bg-slate-50 flex items-center justify-between cursor-pointer group transition-colors ${selectedAccountId === acc.id ? 'bg-primary/5 border-l-4 border-primary' : 'border-l-4 border-transparent'}`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="font-mono text-xs font-bold text-slate-400">{acc.code}</span>
                    <span className={`text-[10px] uppercase font-black px-1.5 py-0.5 rounded border ${badgeColor}`}>
                      {acc.type.substring(0, 3)}
                    </span>
                  </div>
                  <div className={`font-extrabold truncate ${selectedAccountId === acc.id ? 'text-primary' : 'text-slate-700'}`}>
                    {acc.name}
                  </div>
                </div>

                {isAdmin && !acc.isSystem && (
                  <div className="flex items-center opacity-0 group-hover:opacity-100 transition-all">
                    <button
                      onClick={(e) => { e.stopPropagation(); setAccountToEdit(acc); }}
                      className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg mr-1"
                      title="Edit Account"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={(e) => handleDeleteAccount(acc.id, e)}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                      title="Delete Account"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 md:col-span-3 h-[calc(100vh-220px)] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center bg-white gap-4">
          <div>
            <h3 className="font-extrabold text-slate-800 text-lg flex items-center tracking-tight">
              {accounts.find(a => a.id === selectedAccountId)?.name}
              <span className="ml-3 text-[10px] font-black text-slate-400 bg-slate-100 px-2 py-1 rounded-lg font-mono uppercase">
                {accounts.find(a => a.id === selectedAccountId)?.code}
              </span>
            </h3>
            <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-widest font-black">
              {accounts.find(a => a.id === selectedAccountId)?.type} Category
            </p>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search ledger..."
                className="erp-input pl-10 pr-4 py-2 text-sm w-full"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div className="flex gap-1.5 no-print">
               <button onClick={handleDownloadPDF} className="h-10 px-4 flex items-center justify-center bg-emerald-100 hover:bg-emerald-200 text-emerald-700 rounded-xl border border-emerald-200 transition-all active:scale-95 shadow-sm gap-2" title="Save PDF">
                  <Download size={18} />
               </button>
               <button onClick={() => window.print()} className="h-10 px-4 flex items-center justify-center bg-purple-100 hover:bg-purple-200 text-[#9146ff] rounded-xl border border-purple-200 transition-all active:scale-95 shadow-sm gap-2" title="Print Ledger">
                  <Printer size={18} />
               </button>
            </div>
          </div>

          <div className="text-right hidden md:block">
            <span className="text-[10px] text-slate-400 font-black uppercase block tracking-widest mb-1">Current Balance</span>
            <span className="text-xl font-mono font-black text-primary">
              {(() => {
                const acc = accounts.find(a => a.id === selectedAccountId);
                const dr = ledgerEntries.reduce((s, e) => s + e.debit, 0);
                const cr = ledgerEntries.reduce((s, e) => s + e.credit, 0);
                const bal = (acc?.type === AccountType.ASSET || acc?.type === AccountType.EXPENSE) ? dr - cr : cr - dr;
                return `Rs. ${bal.toLocaleString()}`;
              })()}
            </span>
          </div>
        </div>

       <div className="erp-table-wrapper flex-1 overflow-x-auto custom-scrollbar">
         <table className="erp-table min-w-[800px]">
           <thead>
             <tr>
               <th className="w-32">Date</th>
               <th>Particulars / Description</th>
               <th className="text-right w-32 text-emerald-600">Debit</th>
               <th className="text-right w-32 text-rose-600">Credit</th>
               <th className="text-right w-36">Balance</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100">
             {filteredEntries.length === 0 ? (
               <tr><td colSpan={5} className="p-12 text-center text-slate-400 italic font-bold">No transactions found for this account.</td></tr>
             ) : (
               filteredEntries.map((entry) => {
                 const balance = entry.balance;
                 return (
                   <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                     <td className="text-slate-500 font-mono text-xs">{entry.date}</td>
                     <td className="font-extrabold text-slate-800">{entry.description}</td>
                     <td className="text-right font-mono font-bold text-emerald-700 bg-emerald-50/20">
                       {entry.debit > 0 ? entry.debit.toLocaleString() : <span className="text-slate-300">-</span>}
                     </td>
                     <td className="text-right font-mono font-bold text-rose-700 bg-rose-50/20">
                       {entry.credit > 0 ? entry.credit.toLocaleString() : <span className="text-slate-300">-</span>}
                     </td>
                     <td className={`text-right font-mono font-black bg-slate-50/50 ${balance > 0 ? 'amount-positive' : balance < 0 ? 'amount-negative' : 'amount-zero'}`}>
                       {Math.abs(balance).toLocaleString()} <span className="text-[10px] text-slate-400 font-normal uppercase">{balance >= 0 ? 'Dr' : 'Cr'}</span>
                     </td>
                   </tr>
                 );
               })
             )}
           </tbody>
         </table>
       </div>
      </div>

      {/* Modal */}
      {showCreateModal && <CreateAccountModal onClose={() => setShowCreateModal(false)} onSuccess={refreshAccounts} />}
      {accountToEdit && (
        <CreateAccountModal
          editingAccount={accountToEdit}
          onClose={() => setAccountToEdit(null)}
          onSuccess={refreshAccounts}
        />
      )}
    </div>
  );
};

// --- CREATE ACCOUNT WIZARD ---
const CreateAccountModal = ({ onClose, onSuccess, editingAccount }: { onClose: () => void, onSuccess: () => void, editingAccount?: Account }) => {
  const [step, setStep] = useState(editingAccount ? 2 : 1);
  const [form, setForm] = useState<Partial<Account>>(
    editingAccount
      ? { ...editingAccount }
      : { type: AccountType.ASSET, name: '', code: '', isBank: false }
  );
  const { showNotification } = useNotification();

  const handleTypeSelect = (type: AccountType) => {
    setForm({ ...form, type, isBank: false });
    // Auto-suggest code based on type
    const rangeMap: Record<AccountType, string> = {
      [AccountType.ASSET]: '1',
      [AccountType.LIABILITY]: '2',
      [AccountType.EQUITY]: '3',
      [AccountType.INCOME]: '4',
      [AccountType.EXPENSE]: '5'
    };
    // Basic suggestion: finding next available logic is complex in frontend only without scanning full list, 
    // so we just prepopulate the starting digit
    setForm(prev => ({ ...prev, type, code: rangeMap[type] }));
    setStep(2);
  };

  const handleSave = async () => {
    if (!form.code || !form.name) return showNotification('Code and Name are required', 'ERROR');
    try {
      if (editingAccount) {
        await updateAccount(editingAccount.id, form);
        showNotification('Account Updated Successfully', 'SUCCESS');
      } else {
        await createAccount(form as Account);
        showNotification('Account Created Successfully', 'SUCCESS');
      }
      onSuccess();
      onClose();
    } catch (e: any) {
      showNotification(e.message, 'ERROR');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">

        <div className="bg-slate-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-lg text-slate-800">{editingAccount ? 'Edit Ledger Account' : 'Add New Ledger Account'}</h3>
            <p className="text-xs text-slate-500">
              {editingAccount ? `Modifying: ${editingAccount.name}` : `Step ${step} of 2: ${step === 1 ? 'Select Category' : 'Account Details'}`}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
        </div>

        <div className="p-6">
          {step === 1 ? (
            <div className="grid grid-cols-1 gap-3">
              <p className="text-sm text-gray-500 mb-2 font-medium">Which accounting category does this belong to?</p>

              <AccountTypeCard
                type={AccountType.ASSET}
                icon={Wallet}
                title="Asset"
                desc="Resources owned (Cash, Bank, Equipment, Inventory)"
                color="emerald"
                onClick={() => handleTypeSelect(AccountType.ASSET)}
              />
              <AccountTypeCard
                type={AccountType.LIABILITY}
                icon={Briefcase}
                title="Liability"
                desc="Debts owed (Loans, Payables, Taxes)"
                color="orange"
                onClick={() => handleTypeSelect(AccountType.LIABILITY)}
              />
              <AccountTypeCard
                type={AccountType.EQUITY}
                icon={Landmark}
                title="Equity"
                desc="Owner's share (Capital, Retained Earnings)"
                color="purple"
                onClick={() => handleTypeSelect(AccountType.EQUITY)}
              />
              <AccountTypeCard
                type={AccountType.INCOME}
                icon={TrendingUp}
                title="Income / Revenue"
                desc="Earnings from sales or services"
                color="blue"
                onClick={() => handleTypeSelect(AccountType.INCOME)}
              />
              <AccountTypeCard
                type={AccountType.EXPENSE}
                icon={TrendingDown}
                title="Expense"
                desc="Costs incurred (Rent, Utilities, Salaries)"
                color="rose"
                onClick={() => handleTypeSelect(AccountType.EXPENSE)}
              />
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="font-bold text-sm text-slate-600 uppercase tracking-wide">Category:</div>
                <span className="font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded text-sm">{form.type}</span>
                <button onClick={() => setStep(1)} className="text-xs text-blue-500 hover:underline ml-auto">Change</button>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 ml-1">Account Code</label>
                <input
                  readOnly
                  type="text"
                  value={form.code}
                  className="w-full border border-gray-200 bg-gray-50 rounded-lg p-3 font-mono text-lg font-bold tracking-wide text-gray-500 cursor-not-allowed outline-none"
                  placeholder="Auto-generated"
                />
                <p className="text-[10px] text-indigo-500 mt-1 ml-1 font-bold italic">
                  System will automatically assign the next available code.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 ml-1">Account Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg p-3 font-medium text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="e.g. Office Rent"
                />
              </div>

              {form.type === AccountType.ASSET && (
                <div className="flex items-center space-x-3 bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 hover:bg-indigo-50 transition-colors cursor-pointer" onClick={() => setForm({ ...form, isBank: !form.isBank })}>
                  <div className={`w-6 h-6 rounded flex items-center justify-center border-2 transition-all ${form.isBank ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-gray-300'}`}>
                    {form.isBank && <Check size={16} className="text-white" />}
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-bold text-slate-700">Is Bank Account?</span>
                    <p className="text-[10px] text-slate-500">If checked, this account will represent bank/liquidity on dashboards.</p>
                  </div>
                </div>
              )}

              <button
                onClick={handleSave}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-lg mt-4 flex items-center justify-center transition-transform active:scale-95"
              >
                <Save size={18} className="mr-2" /> {editingAccount ? 'Update Account' : 'Create Account'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const AccountTypeCard = ({ type, icon: Icon, title, desc, color, onClick }: any) => (
  <div
    onClick={onClick}
    className={`flex items-center p-3 rounded-xl border border-transparent hover:border-${color}-200 bg-white hover:bg-${color}-50 cursor-pointer transition-all group shadow-sm hover:shadow-md`}
  >
    <div className={`p-3 rounded-full bg-${color}-100 text-${color}-600 mr-4 group-hover:scale-110 transition-transform`}>
      <Icon size={20} />
    </div>
    <div>
      <h4 className={`font-bold text-${color}-900`}>{title}</h4>
      <p className="text-xs text-slate-500">{desc}</p>
    </div>
    <ChevronDown className="ml-auto text-slate-300 -rotate-90" size={16} />
  </div>
);

export default Accounting;
