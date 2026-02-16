
import React, { useState, useEffect, useRef } from 'react';
import { getAccounts, getLedgerEntries, createJournalTransaction, createAccount, deleteAccount, updateAccount, getSessionUser } from '../services/erpService';
import { useNotification } from '../contexts/NotificationContext';
import { Calculator, FileText, Search, Save, ChevronDown, List, ArrowRight, RefreshCw, ToggleLeft, ToggleRight, Sparkles, Plus, Trash2, Folder, X, Briefcase, TrendingUp, TrendingDown, Wallet, Landmark, Check, Edit2 } from 'lucide-react';
import { AccountType, Account } from '../types';

const Accounting = ({ initialTab, initialEntityId, setIsDirty }: { initialTab?: 'LEDGER' | 'JOURNAL', initialEntityId?: string, setIsDirty: (d: boolean) => void }) => {
  const [activeTab, setActiveTab] = useState<'LEDGER' | 'JOURNAL'>('LEDGER');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
    setIsDirty(false);
  }, [initialTab]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center">
            <Calculator className="mr-3 text-indigo-600" />
            Accounting & General Ledger
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            {activeTab === 'LEDGER'
              ? 'Manage Chart of Accounts and view detailed ledgers.'
              : 'Record manual journal entries (Adjustments, Opening Balances).'}
          </p>
        </div>

        <div className="flex bg-white p-1 rounded-lg border border-gray-200 shadow-sm">
          <button
            onClick={() => { setActiveTab('LEDGER'); setIsDirty(false); }}
            className={`px-4 py-2 rounded-md text-sm font-semibold transition-all ${activeTab === 'LEDGER'
                ? 'bg-indigo-50 text-indigo-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
          >
            Ledger View
          </button>
          <button
            onClick={() => { setActiveTab('JOURNAL'); setIsDirty(false); }}
            className={`px-4 py-2 rounded-md text-sm font-semibold transition-all ${activeTab === 'JOURNAL'
                ? 'bg-purple-50 text-purple-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
          >
            Journal Entry (JV)
          </button>
        </div>
      </div>

      {activeTab === 'LEDGER' ? <LedgerTab initialAccountId={initialEntityId} /> : <JournalVoucherView setIsDirty={setIsDirty} />}
    </div>
  );
};

// --- HELPER COMPONENT: SEARCHABLE SELECT ---
const SearchableSelect = ({
  options,
  value,
  onChange,
  placeholder,
  label,
  icon: Icon
}: {
  options: { id: string; name: string; type: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  label?: string;
  icon?: any;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const selectedOption = options.find(o => o.id === value);

  const filtered = options.filter(o =>
    o.name.toLowerCase().includes(search.toLowerCase()) ||
    o.type.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-full relative group" ref={wrapperRef}>
      {label && <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5 ml-0.5">{label}</label>}
      <div
        className={`w-full border rounded-lg bg-white flex items-center transition-all duration-200 cursor-text relative z-0 ${isOpen ? 'ring-2 ring-blue-500/20 border-blue-500 shadow-sm' : 'border-gray-300 hover:border-gray-400'}`}
        onClick={() => setIsOpen(true)}
      >
        <div className="pl-3 text-gray-400">
          {Icon ? <Icon size={16} /> : <Search size={16} />}
        </div>
        <input
          type="text"
          className="w-full py-2.5 px-3 outline-none bg-transparent text-sm text-gray-800 placeholder-gray-400 font-medium"
          placeholder={!isOpen && selectedOption ? selectedOption.name : placeholder}
          value={isOpen ? search : (selectedOption?.name || '')}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            setSearch('');
          }}
        />
        <div className="pr-3 text-gray-400">
          <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-full bg-white border border-gray-200 rounded-xl shadow-xl max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-100 z-50">
          {filtered.length > 0 ? filtered.map(opt => (
            <div
              key={opt.id}
              className={`px-4 py-3 cursor-pointer text-sm flex justify-between items-center border-b border-gray-50 last:border-0 transition-colors ${selectedOption?.id === opt.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-50'}`}
              onClick={() => {
                onChange(opt.id);
                setSearch('');
                setIsOpen(false);
              }}
            >
              <div className="flex flex-col">
                <span className="font-semibold">{opt.name}</span>
                <span className="text-[10px] text-gray-400">{opt.id}</span>
              </div>
              <span className={`text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wide bg-gray-100 text-gray-600`}>
                {opt.type}
              </span>
            </div>
          )) : (
            <div className="p-4 text-sm text-gray-400 text-center italic">No matching accounts found</div>
          )}
        </div>
      )}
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
        <div className="bg-purple-900 text-white px-8 py-5 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-lg tracking-wide flex items-center">
              General Journal
              {mode === 'SINGLE' && <span className="ml-3 bg-purple-700 text-[10px] px-2 py-1 rounded-full uppercase tracking-wider">Single Entry Mode</span>}
            </h3>
            <p className="text-purple-200 text-xs mt-0.5">
              {mode === 'SINGLE' ? 'Smart Opening Balance & Adjustment Wizard' : 'Professional Double Entry System'}
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <span className="text-xs font-bold text-purple-200 uppercase">{mode === 'SINGLE' ? 'Simple' : 'Advanced'}</span>
            <button
              onClick={() => { setMode(mode === 'SINGLE' ? 'DOUBLE' : 'SINGLE'); setIsDirty(false); }}
              className="bg-purple-800 p-1.5 rounded-lg border border-purple-700 hover:bg-purple-700 transition-colors"
              title="Toggle Mode"
            >
              {mode === 'SINGLE' ? <ToggleLeft size={24} /> : <ToggleRight size={24} />}
            </button>
          </div>
        </div>

        <div className="p-8 bg-gray-50/50 space-y-8">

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
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Transaction Date</label>
                      <input
                        type="date"
                        value={singleForm.date}
                        onChange={e => updateSingle({ date: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg p-3 outline-none text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Select Account</label>
                      <SearchableSelect
                        options={accountOptions}
                        value={singleForm.targetAccountId}
                        onChange={(val) => updateSingle({ targetAccountId: val })}
                        placeholder="Cash in Hand, Loan Payable..."
                        icon={List}
                      />
                    </div>
                  </div>

                  <div className="mb-8">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Opening Amount</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-lg">Rs.</span>
                      <input
                        type="number"
                        min="0"
                        value={singleForm.amount}
                        onChange={e => updateSingle({ amount: e.target.value })}
                        className="w-full border-2 border-purple-100 rounded-xl py-4 pl-12 pr-6 text-xl font-bold text-gray-800 focus:border-purple-500 focus:ring-0 outline-none transition-colors shadow-sm"
                        placeholder="0.00"
                      />
                    </div>
// ... existing logic ...
                  </div>

                  <div className="mb-6">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Description (Optional)</label>
                    <input
                      type="text"
                      value={singleForm.description}
                      onChange={e => updateSingle({ description: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg p-3 outline-none text-sm"
                      placeholder="Initial cash from owner"
                    />
                  </div>

                  <button
                    onClick={handleSingleEntrySubmit}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex justify-center items-center"
                  >
                    <Save size={20} className="mr-2" />
                    ADD OPENING BALANCE
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* DOUBLE ENTRY MODE UI (Legacy) */}
          {mode === 'DOUBLE' && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-300">
              {/* Header Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Transaction Date</label>
                  <input
                    type="date"
                    value={doubleForm.date}
                    onChange={e => updateDouble({ date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 outline-none text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Narration / Description</label>
                  <input
                    type="text"
                    placeholder="Opening Balance for Cash"
                    value={doubleForm.description}
                    onChange={e => updateDouble({ description: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 outline-none text-sm"
                  />
                </div>
              </div>

              {/* Double Entry Section */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm relative mb-8">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gray-200 text-gray-500 text-xs font-bold px-3 py-1 rounded-full uppercase">
                  Double Entry
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                  {/* DEBIT SIDE */}
                  <div className="space-y-4">
                    <div className="flex items-center text-emerald-700 font-bold text-sm mb-2 border-b border-emerald-100 pb-2">
                      <span className="bg-emerald-100 px-2 py-0.5 rounded mr-2">DR</span> Debit Account
                    </div>
                    <SearchableSelect
                      options={accountOptions}
                      value={doubleForm.debitAccountId}
                      onChange={(val) => updateDouble({ debitAccountId: val })}
                      placeholder="Select Account to Debit..."
                      icon={List}
                    />
                  </div>

                  {/* CREDIT SIDE */}
                  <div className="space-y-4">
                    <div className="flex items-center text-rose-700 font-bold text-sm mb-2 border-b border-rose-100 pb-2">
                      <span className="bg-rose-100 px-2 py-0.5 rounded mr-2">CR</span> Credit Account
                    </div>
                    <SearchableSelect
                      options={accountOptions}
                      value={doubleForm.creditAccountId}
                      onChange={(val) => updateDouble({ creditAccountId: val })}
                      placeholder="Select Account to Credit..."
                      icon={List}
                    />
                  </div>
                </div>

                {/* Amount - Centered */}
                <div className="mt-8 pt-6 border-t border-gray-100 flex justify-center">
                  <div className="w-full max-w-sm">
                    <label className="block text-center text-xs font-bold text-gray-400 uppercase mb-2">Transaction Amount</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-lg">Rs.</span>
                      <input
                        type="number"
                        min="0"
                        value={doubleForm.amount}
                        onChange={e => updateDouble({ amount: e.target.value })}
                        className="w-full border-2 border-purple-100 rounded-full py-3 pl-12 pr-6 text-center text-xl font-bold text-gray-800 focus:border-purple-500 focus:ring-0 outline-none transition-colors"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={handleDoubleEntrySubmit}
                className="w-full bg-purple-700 hover:bg-purple-800 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex justify-center items-center"
              >
                <Save size={20} className="mr-2" />
                POST JOURNAL ENTRY
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};


// --- LEDGER VIEW & ACCOUNT MANAGER ---
const LedgerTab = ({ initialAccountId }: { initialAccountId?: string }) => {
  const [accounts, setAccounts] = useState<Account[]>(getAccounts());
  const [selectedAccountId, setSelectedAccountId] = useState<string>(initialAccountId || accounts[0]?.id || '');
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
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden lg:col-span-1 h-[400px] lg:h-[calc(100vh-220px)] flex flex-col">
        <div className="p-4 bg-white border-b flex justify-between items-center bg-gray-50/50">
          <h3 className="font-bold text-gray-700 text-sm flex items-center">
            <Folder size={16} className="mr-2 text-indigo-500" /> Chart of Accounts
          </h3>
          {isAdmin && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="p-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md shadow-sm transition-all"
              title="Create New Account"
            >
              <Plus size={16} />
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
          {accounts.map(acc => {
            // Color coding based on type
            let badgeColor = 'bg-gray-100 text-gray-600';
            if (acc.type === AccountType.ASSET) badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-100';
            if (acc.type === AccountType.LIABILITY) badgeColor = 'bg-orange-50 text-orange-700 border-orange-100';
            if (acc.type === AccountType.INCOME) badgeColor = 'bg-blue-50 text-blue-700 border-blue-100';
            if (acc.type === AccountType.EXPENSE) badgeColor = 'bg-rose-50 text-rose-700 border-rose-100';
            if (acc.type === AccountType.EQUITY) badgeColor = 'bg-purple-50 text-purple-700 border-purple-100';

            return (
              <div
                key={acc.id}
                onClick={() => { setSelectedAccountId(acc.id); setSearchTerm(''); }}
                className={`w-full text-left px-4 py-3 text-sm hover:bg-gray-50 flex items-center justify-between cursor-pointer group transition-colors ${selectedAccountId === acc.id ? 'bg-indigo-50 border-l-4 border-indigo-600' : 'border-l-4 border-transparent'}`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="font-mono text-xs font-bold text-gray-400">{acc.code}</span>
                    <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded border ${badgeColor}`}>
                      {acc.type.substring(0, 3)}
                    </span>
                  </div>
                  <div className={`font-semibold truncate ${selectedAccountId === acc.id ? 'text-indigo-900' : 'text-gray-700'}`}>
                    {acc.name}
                  </div>
                </div>

                {isAdmin && !acc.isSystem && (
                  <div className="flex items-center opacity-0 group-hover:opacity-100 transition-all">
                    <button
                      onClick={(e) => { e.stopPropagation(); setAccountToEdit(acc); }}
                      className="p-1.5 text-gray-400 hover:text-indigo-500 hover:bg-indigo-50 rounded mr-1"
                      title="Edit Account"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={(e) => handleDeleteAccount(acc.id, e)}
                      className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded"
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
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 md:col-span-3 h-[calc(100vh-220px)] flex flex-col">
        <div className="p-4 border-b flex justify-between items-center bg-white">
          <div>
            <h3 className="font-bold text-gray-800 text-lg flex items-center">
              {accounts.find(a => a.id === selectedAccountId)?.name}
              <span className="ml-3 text-xs font-medium text-gray-400 bg-gray-100 px-2 py-1 rounded">
                {accounts.find(a => a.id === selectedAccountId)?.code}
              </span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 uppercase tracking-wide font-bold">
              {accounts.find(a => a.id === selectedAccountId)?.type} Account
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative mr-4 flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search entries..."
              className="pl-9 pr-4 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Summary for the account */}
          <div className="text-right">
            <span className="text-xs text-gray-400 font-bold uppercase block">Current Balance</span>
            <span className="text-xl font-mono font-bold text-indigo-600">
              {/* Calculate pure balance for display */}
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

        <div className="overflow-auto flex-1 bg-gray-50/30 custom-scrollbar">
          <div className="min-w-[800px]">
            <table className="w-full text-left text-sm">
              <thead className="bg-white sticky top-0 z-10 shadow-sm text-xs uppercase text-gray-500 font-bold">
                <tr>
                  <th className="px-6 py-3 border-b">Date</th>
                  <th className="px-6 py-3 border-b">Particulars / Description</th>
                  <th className="px-6 py-3 border-b text-right w-32 text-emerald-600">Debit</th>
                  <th className="px-6 py-3 border-b text-right w-32 text-rose-600">Credit</th>
                  <th className="px-6 py-3 border-b text-right w-32">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {filteredEntries.length === 0 ? (
                  <tr><td colSpan={5} className="p-12 text-center text-gray-400 italic">No transactions found for this search.</td></tr>
                ) : (
                  filteredEntries.map((entry) => {
                    const balance = entry.balance;
                    return (
                      <tr key={entry.id} className="hover:bg-indigo-50/30 transition-colors">
                        <td className="px-6 py-3 text-gray-500 font-mono text-xs">{entry.date}</td>
                        <td className="px-6 py-3 text-gray-800 font-medium">{entry.description}</td>
                        <td className="px-6 py-3 text-right font-mono text-gray-600">
                          {entry.debit > 0 ? entry.debit.toLocaleString() : '-'}
                        </td>
                        <td className="px-6 py-3 text-right font-mono text-gray-600">
                          {entry.credit > 0 ? entry.credit.toLocaleString() : '-'}
                        </td>
                        <td className="px-6 py-3 text-right font-mono font-bold text-gray-900">
                          {Math.abs(balance).toLocaleString()} <span className="text-[10px] text-gray-400 font-normal">{balance >= 0 ? 'Dr' : 'Cr'}</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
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
