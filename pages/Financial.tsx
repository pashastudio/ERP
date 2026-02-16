
import React, { useState, useEffect, useRef } from 'react';
import {
  getLedgerEntries,
  getAccounts,
  getPartners,
  createCashTransaction,
  createBankTransaction,
  deleteVoucher,
  getAccountBalance,
  getPartnerBalance
} from '../services/erpService';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Building2,
  Search,
  ArrowRightCircle,
  ArrowLeftCircle,
  Save,
  RefreshCw,
  ChevronDown,
  Calendar,
  FileText,
  Hash,
  ArrowDown,
  List,
  Printer,
  CheckCircle2,
  Trash2
} from 'lucide-react';
import { useNotification } from '../contexts/NotificationContext';

interface FinancialProps {
  initialTab?: 'CASH' | 'BANK';
  setIsDirty: (d: boolean) => void;
}

const Financial: React.FC<FinancialProps> = ({ initialTab = 'CASH', setIsDirty }) => {
  const [activeTab, setActiveTab] = useState<'CASH' | 'BANK'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      {/* Header & Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center">
            {activeTab === 'CASH' ? <Wallet className="mr-3 text-emerald-600" /> : <Building2 className="mr-3 text-blue-600" />}
            {activeTab === 'CASH' ? 'Cash Book' : 'Bank Book'}
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            {activeTab === 'CASH'
              ? 'Manage daily cash transactions.'
              : 'Bank transfers & deposits.'}
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full lg:w-auto">
          <button onClick={() => window.print()} className="hidden md:flex p-2 border bg-white rounded-lg hover:bg-gray-50 text-gray-600 shrink-0">
            <Printer size={20} />
          </button>
          <div className="flex-1 lg:flex-none flex bg-white p-1 rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <button
              onClick={() => setActiveTab('CASH')}
              className={`flex-1 lg:px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'CASH'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
            >
              Cash Book
            </button>
            <button
              onClick={() => setActiveTab('BANK')}
              className={`flex-1 lg:px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'BANK'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
            >
              Bank Book
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'CASH' ? <CashBookView setIsDirty={setIsDirty} /> : <BankBookView setIsDirty={setIsDirty} />}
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
  const inputRef = useRef<HTMLInputElement>(null);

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

  // Filter logic
  const filtered = options.filter(o =>
    o.name.toLowerCase().includes(search.toLowerCase()) ||
    o.type.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-full relative group font-sans" ref={wrapperRef}>
      {label && <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1 tracking-wide">{label}</label>}

      <div
        className={`w-full border rounded-xl bg-white flex items-center transition-all duration-300 cursor-text relative z-0 h-[50px] ${isOpen
            ? 'ring-2 ring-blue-500/30 border-blue-500 shadow-lg shadow-blue-500/10'
            : 'border-slate-300 hover:border-slate-400 shadow-sm'
          }`}
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
      >
        <div className={`pl-4 transition-colors duration-300 ${isOpen ? 'text-blue-500' : 'text-slate-400'}`}>
          {Icon ? <Icon size={18} /> : <Search size={18} />}
        </div>
        <input
          ref={inputRef}
          type="text"
          className="w-full h-full py-2 px-3 outline-none bg-transparent text-sm text-slate-800 placeholder-slate-400 font-semibold"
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
        <div className="pr-4 text-slate-400">
          <ChevronDown size={16} className={`transition-transform duration-300 ${isOpen ? 'rotate-180 text-blue-500' : ''}`} />
        </div>
      </div>

      {/* Floating Dropdown */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-100 rounded-xl shadow-2xl max-h-72 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200 z-[100] custom-scrollbar">
          <div className="sticky top-0 bg-slate-50/95 backdrop-blur-sm px-4 py-2 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex justify-between z-10">
            <span>Account Name</span>
            <span>Type</span>
          </div>
          {filtered.length > 0 ? filtered.map(opt => (
            <div
              key={opt.id}
              className={`px-4 py-3 cursor-pointer text-sm flex justify-between items-center border-b border-slate-50 last:border-0 transition-colors group ${selectedOption?.id === opt.id ? 'bg-blue-50/60' : 'hover:bg-slate-50'}`}
              onClick={() => {
                onChange(opt.id);
                setSearch('');
                setIsOpen(false);
              }}
            >
              <div className="flex flex-col">
                <span className={`font-semibold ${selectedOption?.id === opt.id ? 'text-blue-700' : 'text-slate-700 group-hover:text-slate-900'}`}>
                  {opt.name}
                </span>
              </div>
              <div className="flex items-center">
                <span className={`text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wide border ${opt.type === 'CUSTOMER' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                    opt.type === 'SUPPLIER' ? 'bg-orange-50 text-orange-600 border-orange-100' :
                      opt.type.includes('ASSET') ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                        'bg-slate-100 text-slate-500 border-slate-200'
                  }`}>
                  {opt.type}
                </span>
                {selectedOption?.id === opt.id && <CheckCircle2 size={16} className="ml-3 text-blue-600" />}
              </div>
            </div>
          )) : (
            <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400 opacity-60">
              <Search size={24} className="mb-2" />
              <span className="text-sm font-medium">No results found</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// --- CASH BOOK COMPONENT ---
const CashBookView = ({ setIsDirty }: { setIsDirty: (d: boolean) => void }) => {
  const [partners, setPartners] = useState(getPartners());
  const [accounts, setAccounts] = useState(getAccounts());
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const { showNotification } = useNotification();

  // Form State
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    paymentType: 'PAYMENT' as 'PAYMENT' | 'RECEIPT',
    entityId: '',
    entityName: '',
    accountId: '',
    amount: '',
    description: ''
  });

  useEffect(() => {
    setIsDirty(false);
  }, [refreshKey]);

  const updateForm = (updates: any) => {
    setForm(prev => ({ ...prev, ...updates }));
    setIsDirty(true);
  };

  // Unified Options: Partners + Accounts (excluding Cash/Bank self-ref)
  const unifiedOptions = [
    ...partners.map(p => ({ id: p.id, name: p.name, type: p.type })),
    ...accounts
      .filter(a => a.id !== '1001') // Exclude Cash Self
      .map(a => ({ id: a.id, name: `${a.name}`, type: a.type }))
  ];

  // Logic to handle selection from unified list
  const handleUnifiedSelect = (val: string) => {
    // Check if Partner
    const partner = partners.find(p => p.id === val);
    if (partner) {
      let defaultAccId = '';
      if (partner.type === 'CUSTOMER') defaultAccId = '1200'; // AR
      if (partner.type === 'SUPPLIER') defaultAccId = '2000'; // AP
      setForm(prev => ({
        ...prev,
        entityId: partner.id,
        entityName: partner.name,
        accountId: defaultAccId,
      }));
      return;
    }

    // Check if Account
    const account = accounts.find(a => a.id === val);
    if (account) {
      setForm(prev => ({
        ...prev,
        entityId: '', // No sub-ledger entity
        entityName: account.name, // Use account name as descriptive entity name
        accountId: account.id
      }));
      return;
    }
  };

  const currentSelectionId = form.entityId ? form.entityId : form.accountId;

  // Calculate Balance for Selected Entity/Account
  const selectedBalance = currentSelectionId
    ? (partners.find(p => p.id === currentSelectionId)
      ? getPartnerBalance(currentSelectionId)
      : getAccountBalance(currentSelectionId))
    : 0;

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this cash transaction?")) return;
    try {
      await deleteVoucher(id);
      showNotification("Transaction Deleted Successfully", "SUCCESS");
      setRefreshKey(prev => prev + 1);
    } catch (e: any) {
      showNotification(e.message, "ERROR");
    }
  };

  const handleSave = async () => {
    try {
      if (!form.amount || Number(form.amount) <= 0) {
        showNotification("Amount must be greater than zero.", 'ERROR');
        return;
      }
      if (!form.accountId) {
        showNotification("Please select a Party or Account.", 'ERROR');
        return;
      }

      // Pass entityId to ensure sub-ledger updates
      await createCashTransaction({
        date: form.date,
        type: form.paymentType,
        entityName: form.entityName,
        entityId: form.entityId || undefined,
        contraAccountId: form.accountId,
        amount: Number(form.amount),
        description: form.description
      });

      showNotification("Cash Transaction Recorded Successfully", 'SUCCESS');

      setForm({
        date: new Date().toISOString().split('T')[0],
        paymentType: 'PAYMENT',
        entityId: '',
        entityName: '',
        accountId: '',
        amount: '',
        description: ''
      });
      setRefreshKey(prev => prev + 1);
    } catch (err: any) {
      showNotification(err.message, 'ERROR');
    }
  };

  // --- LEDGER DATA PREP ---
  const entries = getLedgerEntries().filter(e => e.accountId === '1001');

  const ascendingEntries = [...entries].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) return dateA - dateB;

    const aIsOpening = a.description.toLowerCase().includes('opening');
    const bIsOpening = b.description.toLowerCase().includes('opening');

    if (aIsOpening && !bIsOpening) return -1;
    if (!aIsOpening && bIsOpening) return 1;

    return a.id.localeCompare(b.id);
  });

  let totalReceipts = 0;
  let totalPayments = 0;
  let currentBalance = 0;

  const processedEntries = ascendingEntries.map(entry => {
    totalReceipts += entry.debit;
    totalPayments += entry.credit;
    currentBalance += (entry.debit - entry.credit);
    return { ...entry, balance: currentBalance };
  }).reverse();

  const filteredEntries = processedEntries.filter(e =>
    e.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.date.includes(searchTerm)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* LEFT: ENTRY FORM */}
      <div className="lg:col-span-1 space-y-6 no-print">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden relative">
          <div className="bg-slate-900 text-white px-6 py-5 flex justify-between items-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl"></div>
            <div className="relative z-10">
              <h3 className="font-bold text-xl tracking-tight">New Transaction</h3>
              <p className="text-slate-400 text-xs mt-0.5">Record Daily Cash Flow</p>
            </div>
            <div className="bg-white/10 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase border border-white/10 shadow-sm">Voucher</div>
          </div>

          <div className="p-6 space-y-6">
            {/* Toggle Type */}
            <div className="bg-slate-100 p-1.5 rounded-xl flex shadow-inner">
              <button
                type="button"
                onClick={() => setForm(prev => ({ ...prev, paymentType: 'PAYMENT' }))}
                className={`flex-1 py-3 text-sm font-bold rounded-lg flex items-center justify-center transition-all duration-300 ${form.paymentType === 'PAYMENT'
                    ? 'bg-white text-rose-600 shadow-md shadow-slate-200'
                    : 'text-slate-500 hover:text-slate-700'
                  }`}
              >
                <ArrowRightCircle size={18} className="mr-2" /> PAYMENT
              </button>
              <button
                type="button"
                onClick={() => setForm(prev => ({ ...prev, paymentType: 'RECEIPT' }))}
                className={`flex-1 py-3 text-sm font-bold rounded-lg flex items-center justify-center transition-all duration-300 ${form.paymentType === 'RECEIPT'
                    ? 'bg-white text-emerald-600 shadow-md shadow-slate-200'
                    : 'text-slate-500 hover:text-slate-700'
                  }`}
              >
                <ArrowLeftCircle size={18} className="mr-2" /> RECEIPT
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Voucher Date</label>
              <input
                type="date"
                value={form.date}
                onChange={e => setForm({ ...form, date: e.target.value })}
                className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none text-sm font-semibold text-slate-700 shadow-sm"
              />
            </div>

            <div className="relative z-20">
              <SearchableSelect
                label="Select Account / Party"
                icon={List}
                options={unifiedOptions}
                value={currentSelectionId}
                onChange={handleUnifiedSelect}
                placeholder="Search Customer, Supplier or Account..."
              />
              {currentSelectionId && (
                <div className="absolute right-0 -bottom-6 text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  Current Balance: <span className={`${selectedBalance < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>Rs. {selectedBalance.toLocaleString()}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="col-span-1">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Amount</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-slate-400 font-bold text-sm">Rs.</span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    value={form.amount}
                    onChange={e => setForm({ ...form, amount: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl pl-9 p-3 font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none shadow-sm transition-all text-lg"
                    placeholder="0.00"
                  />
                </div>
              </div>
              <div className="col-span-1 md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Narration</label>
                <input type="text" maxLength={100} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full border border-slate-300 rounded-xl p-3 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none shadow-sm" placeholder="Short description..." />
              </div>
            </div>

            <button onClick={handleSave} className={`w-full py-4 rounded-xl text-white font-bold shadow-lg transition-all flex justify-center items-center transform active:scale-[0.98] ${form.paymentType === 'PAYMENT' ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'}`}>
              <Save size={20} className="mr-2" />
              {form.paymentType === 'PAYMENT' ? 'CONFIRM PAYMENT' : 'CONFIRM RECEIPT'}
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT: LEDGER TABLE */}
      <div className="lg:col-span-2 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
            <div className="absolute right-0 top-0 w-24 h-24 bg-emerald-50 rounded-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider relative z-10">Cash In (Receipts)</span>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1 relative z-10">Rs. {totalReceipts.toLocaleString()}</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
            <div className="absolute right-0 top-0 w-24 h-24 bg-rose-50 rounded-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider relative z-10">Cash Out (Payments)</span>
            <div className="text-2xl font-extrabold text-rose-600 mt-1 relative z-10">Rs. {totalPayments.toLocaleString()}</div>
          </div>
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 text-white p-5 rounded-2xl shadow-lg relative overflow-hidden md:col-span-2 xl:col-span-1">
            <div className="absolute right-0 top-0 w-32 h-32 bg-white/5 rounded-full -mr-8 -mt-8 blur-xl"></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider relative z-10">Net Cash Balance</span>
            <div className={`text-2xl font-extrabold mt-1 relative z-10 ${currentBalance < 0 ? 'text-rose-300' : 'text-white'}`}>Rs. {currentBalance.toLocaleString()}</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden h-[calc(100vh-320px)] flex flex-col">
          <div className="p-5 border-b border-slate-200 bg-white flex justify-between items-center no-print">
            <h3 className="font-bold text-slate-800 flex items-center text-lg"><Wallet size={20} className="mr-2 text-slate-500" /> Cash Ledger</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search entries..."
                className="pl-9 pr-4 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all w-64"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 overflow-auto custom-scrollbar">
            <div className="min-w-[600px]">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="px-6 py-4 font-bold w-32 uppercase text-xs tracking-wider">Date</th>
                    <th className="px-6 py-4 font-bold uppercase text-xs tracking-wider">Particulars</th>
                    <th className="px-6 py-4 font-bold text-right text-emerald-600 w-32 uppercase text-xs tracking-wider">Cash In</th>
                    <th className="px-6 py-4 font-bold text-right text-rose-600 w-32 uppercase text-xs tracking-wider">Cash Out</th>
                    <th className="px-6 py-4 font-bold text-right w-36 uppercase text-xs tracking-wider">Balance</th>
                    <th className="px-6 py-4 font-bold uppercase text-xs tracking-wider text-center no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-6 py-4 text-slate-500 text-xs font-mono">{entry.date}</td>
                      <td className="px-6 py-4 text-slate-800 font-semibold group-hover:text-blue-700 transition-colors">
                        {entry.description}
                      </td>
                      <td className="px-6 py-4 text-right font-medium">
                        {entry.debit > 0 ? (
                          <span className="text-emerald-700 bg-emerald-50 px-2 py-1 rounded text-xs font-bold">+ {entry.debit.toLocaleString()}</span>
                        ) : <span className="text-slate-300">-</span>}
                      </td>
                      <td className="px-6 py-4 text-right font-medium">
                        {entry.credit > 0 ? (
                          <span className="text-rose-700 bg-rose-50 px-2 py-1 rounded text-xs font-bold">- {entry.credit.toLocaleString()}</span>
                        ) : <span className="text-slate-300">-</span>}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-bold text-slate-700 bg-slate-50/50">
                        {entry.balance.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-center no-print">
                        <button
                          onClick={() => handleDelete(entry.transactionId)}
                          className="text-slate-300 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete Transaction"
                        >
                          <Trash2 size={16} />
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
    </div>
  );
};

// --- BANK BOOK COMPONENT (Dynamic Selection) ---
const BankBookView = () => {
  const [accounts, setAccounts] = useState(getAccounts());
  const [partners, setPartners] = useState(getPartners());
  const [refresh, setRefresh] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const { showNotification } = useNotification();

  // Filter for potential Bank Accounts (Asset types, excluding Cash, AR, Inventory)
  const bankAccounts = accounts.filter(a =>
    a.type === 'ASSET' &&
    !['1001', '1200', '1300'].includes(a.id)
  );

  const [selectedBankId, setSelectedBankId] = useState<string>('');

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this bank transaction?")) return;
    try {
      await deleteVoucher(id);
      showNotification("Transaction Deleted Successfully", "SUCCESS");
      setRefresh(prev => prev + 1);
    } catch (e: any) {
      showNotification(e.message, "ERROR");
    }
  };

  useEffect(() => {
    if (!selectedBankId && bankAccounts.length > 0) {
      setSelectedBankId(bankAccounts[0].id);
    }
  }, [accounts]);

  const selectedBank = accounts.find(a => a.id === selectedBankId);

  // Bank Form State
  const [bankForm, setBankForm] = useState({
    date: new Date().toISOString().split('T')[0],
    fromAccountId: '',
    toAccountId: '',
    amount: '',
    reference: '',
    description: ''
  });

  // Combined List for "Select Account"
  const accountOptions = [
    ...accounts.map(a => ({ id: a.id, name: `${a.name} (${a.code})`, type: a.type, isPartner: false })),
    ...partners.map(p => ({ id: p.id, name: `${p.name} (${p.type})`, type: p.type, isPartner: true }))
  ];

  // Helpers for Balance Display
  const getBalance = (id: string) => {
    if (!id) return 0;
    const isPartner = partners.some(p => p.id === id);
    return isPartner ? getPartnerBalance(id) : getAccountBalance(id);
  };

  const fromBalance = getBalance(bankForm.fromAccountId);
  const toBalance = getBalance(bankForm.toAccountId);

  const handleBankSave = async () => {
    try {
      if (!bankForm.fromAccountId || !bankForm.toAccountId) {
        showNotification("Please select both From and To accounts.", 'ERROR');
        return;
      }
      if (bankForm.fromAccountId === bankForm.toAccountId) {
        showNotification("Source and Destination accounts cannot be the same.", 'ERROR');
        return;
      }
      if (!bankForm.amount || Number(bankForm.amount) <= 0) {
        showNotification("Amount must be greater than zero.", 'ERROR');
        return;
      }

      // Resolve IDs (Partner ID -> GL Account ID + Entity ID)
      const resolveId = (selectedId: string): { finalId: string, entityId?: string, name: string } => {
        const acc = accounts.find(a => a.id === selectedId);
        if (acc) return { finalId: acc.id, name: acc.name };

        const partner = partners.find(p => p.id === selectedId);
        if (partner) {
          let glId = '2000'; // Default AP
          if (partner.type === 'CUSTOMER') glId = '1200';
          if (partner.type === 'CLAIM') {
            glId = partner.claimAccountType === 'RECEIVABLE' ? '1200' : '2000';
          }

          return {
            finalId: partner.accountId || glId,
            entityId: partner.id,
            name: partner.name
          };
        }
        return { finalId: selectedId, name: 'Unknown' };
      };

      const fromDetails = resolveId(bankForm.fromAccountId);
      const toDetails = resolveId(bankForm.toAccountId);

      // Extra Safety Validation: Check if they resolve to exactly same account AND entity
      if (fromDetails.finalId === toDetails.finalId && fromDetails.entityId === toDetails.entityId) {
        showNotification("Source and Destination resolve to the same accounting head.", 'ERROR');
        return;
      }

      const finalDesc = `${bankForm.description} [${fromDetails.name} -> ${toDetails.name}]`;

      // Await DB operation
      await createBankTransaction({
        date: bankForm.date,
        fromAccountId: fromDetails.finalId,
        fromEntityId: fromDetails.entityId,
        toAccountId: toDetails.finalId,
        toEntityId: toDetails.entityId,
        amount: Number(bankForm.amount),
        description: finalDesc,
        reference: bankForm.reference
      });

      showNotification("Bank Transaction Successful", 'SUCCESS');

      // Reset
      setBankForm({
        date: new Date().toISOString().split('T')[0],
        fromAccountId: '',
        toAccountId: '',
        amount: '',
        reference: '',
        description: ''
      });
      setRefresh(prev => prev + 1);

    } catch (err: any) {
      showNotification(err.message, 'ERROR');
    }
  };

  // --- LEDGER LOGIC FOR SELECTED BANK VIEW ---
  const entries = selectedBankId ? getLedgerEntries().filter(e => e.accountId === selectedBankId) : [];

  const sortedEntries = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let balance = 0;
  const processedEntries = sortedEntries.map(e => {
    balance += (e.debit - e.credit);
    return { ...e, balance };
  }).reverse(); // Show latest first

  const filteredEntries = processedEntries.filter(e =>
    e.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.date.includes(searchTerm)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* LEFT: PROFESSIONAL VOUCHER FORM */}
      <div className="lg:col-span-1 no-print">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden sticky top-6">

          {/* Form Header */}
          <div className="bg-slate-900 text-white px-6 py-5 flex justify-between items-center border-b border-slate-700 relative overflow-hidden">
            <div className="absolute left-0 top-0 w-40 h-40 bg-blue-600/20 rounded-full -translate-x-1/2 -translate-y-1/2 blur-2xl"></div>
            <div className="relative z-10">
              <h3 className="font-bold text-xl tracking-wide">Fund Transfer</h3>
              <p className="text-slate-400 text-xs mt-0.5 font-medium">Bank Payment / Receipt Voucher</p>
            </div>
            <div className="bg-white/10 p-2.5 rounded-xl border border-white/10 shadow-sm backdrop-blur-sm">
              <Building2 size={20} className="text-blue-300" />
            </div>
          </div>

          <div className="p-6 space-y-7 bg-slate-50/30">

            {/* Date Field */}
            <div className="flex items-center space-x-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm transition-all hover:border-blue-300 group">
              <div className="p-2 bg-slate-100 rounded-lg text-slate-500 group-hover:text-blue-600 group-hover:bg-blue-50 transition-colors">
                <Calendar size={18} />
              </div>
              <div className="flex-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Transaction Date</label>
                <input
                  type="date"
                  value={bankForm.date}
                  onChange={e => setBankForm({ ...bankForm, date: e.target.value })}
                  className="w-full text-sm font-bold text-slate-800 outline-none bg-transparent"
                />
              </div>
            </div>

            {/* FROM -> TO SECTION (Modern Banking Style) */}
            <div className="space-y-0 relative">
              {/* Visual Guide Line */}
              <div className="absolute left-[1.85rem] top-12 bottom-12 w-0.5 bg-slate-200 border-l border-dashed border-slate-300 z-0"></div>

              {/* Source Account (High Z-Index to overlap if needed) */}
              <div className="relative z-30 mb-6">
                <SearchableSelect
                  label="Source Account (From)"
                  icon={ArrowUpRight}
                  options={accountOptions}
                  value={bankForm.fromAccountId}
                  onChange={(val) => setBankForm({ ...bankForm, fromAccountId: val })}
                  placeholder="Select Payer / Sender"
                />
                {bankForm.fromAccountId && (
                  <div className="absolute right-0 -bottom-5 text-[10px] font-bold text-slate-500 bg-white/80 backdrop-blur px-2 py-0.5 rounded-b-lg border-x border-b border-slate-200 shadow-sm z-0">
                    Bal: <span className={`${fromBalance < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>Rs. {fromBalance.toLocaleString()}</span>
                  </div>
                )}
              </div>

              {/* Arrow Connector */}
              <div className="relative z-20 flex justify-start pl-[1.1rem] py-2 -my-1">
                <div className="bg-white border border-slate-200 rounded-full p-1.5 text-slate-400 shadow-sm z-10">
                  <ArrowDown size={14} />
                </div>
              </div>

              {/* Destination Account (Lower Z-Index) */}
              <div className="relative z-10 mb-6">
                <SearchableSelect
                  label="Destination Account (To)"
                  icon={ArrowDownLeft}
                  options={accountOptions}
                  value={bankForm.toAccountId}
                  onChange={(val) => setBankForm({ ...bankForm, toAccountId: val })}
                  placeholder="Select Payee / Receiver"
                />
                {bankForm.toAccountId && (
                  <div className="absolute right-0 -bottom-5 text-[10px] font-bold text-slate-500 bg-white/80 backdrop-blur px-2 py-0.5 rounded-b-lg border-x border-b border-slate-200 shadow-sm z-0">
                    Bal: <span className={`${toBalance < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>Rs. {toBalance.toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Amount Field (Highlighted) */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Transfer Amount</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="text-slate-400 font-bold text-xl transition-colors group-focus-within:text-blue-500">Rs.</span>
                </div>
                <input
                  type="number"
                  min="0"
                  value={bankForm.amount}
                  onChange={e => setBankForm({ ...bankForm, amount: e.target.value })}
                  className="block w-full pl-14 pr-4 py-4 bg-white border border-slate-300 rounded-xl text-2xl font-extrabold text-slate-800 placeholder-slate-200 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm outline-none"
                  placeholder="0.00"
                />
              </div>
            </div>

            {/* Details Section */}
            <div className="grid grid-cols-1 gap-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Reference / Cheque No.</label>
                <div className="flex items-center border border-slate-300 bg-white rounded-xl px-3 py-3 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                  <Hash size={16} className="text-slate-400 mr-2" />
                  <input
                    type="text"
                    value={bankForm.reference}
                    onChange={e => setBankForm({ ...bankForm, reference: e.target.value })}
                    className="w-full text-sm outline-none bg-transparent font-medium"
                    placeholder="Cheque / Ref No."
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Narration / Description</label>
                <div className="flex items-center border border-slate-300 bg-white rounded-xl px-3 py-3 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                  <FileText size={16} className="text-slate-400 mr-2" />
                  <input
                    type="text"
                    value={bankForm.description}
                    onChange={e => setBankForm({ ...bankForm, description: e.target.value })}
                    className="w-full text-sm outline-none bg-transparent font-medium"
                    placeholder="Transaction Description..."
                  />
                </div>
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={handleBankSave}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex justify-center items-center transform active:scale-[0.98] mt-2 group"
            >
              <span className="bg-white/10 p-1.5 rounded-lg mr-3 group-hover:bg-white/20 transition-colors">
                <Save size={18} />
              </span>
              POST TRANSACTION
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT: BANK LEDGER VIEW */}
      <div className="lg:col-span-2 space-y-6">

        {/* Balances Card */}
        <div className="bg-gradient-to-r from-blue-900 to-slate-900 text-white rounded-2xl shadow-lg p-8 flex justify-between items-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
          <div className="relative z-10">
            <div className="flex items-center space-x-3 mb-2">
              <h3 className="text-blue-200 font-medium text-sm uppercase tracking-wider">Select Bank Account</h3>
              <select
                className="bg-white/10 border border-white/20 rounded-lg text-sm text-white px-2 py-1 outline-none cursor-pointer hover:bg-white/20"
                value={selectedBankId}
                onChange={(e) => setSelectedBankId(e.target.value)}
              >
                {bankAccounts.length > 0 ? (
                  bankAccounts.map(b => <option key={b.id} value={b.id} className="text-slate-900">{b.name}</option>)
                ) : (
                  <option value="" className="text-slate-900">No Bank Accounts Created</option>
                )}
              </select>
            </div>
            <div className="text-4xl font-extrabold tracking-tight">Rs. {balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <div className="mt-4 flex items-center space-x-2 bg-white/10 w-fit px-3 py-1.5 rounded-full text-xs text-blue-100 border border-white/10 backdrop-blur-sm">
              <Building2 size={12} />
              <span className="font-semibold">{selectedBank ? `${selectedBank.name} (${selectedBank.code})` : 'No Bank Selected'}</span>
            </div>
          </div>
          <div className="bg-white/10 p-5 rounded-2xl border border-white/10 shadow-inner backdrop-blur-sm">
            <Building2 size={40} className="text-blue-100" />
          </div>
        </div>

        {/* Ledger Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden h-[calc(100vh-420px)] flex flex-col">
          <div className="p-5 border-b border-slate-200 bg-white flex justify-between items-center no-print">
            <div>
              <h3 className="font-bold text-slate-800 text-lg">Transaction History</h3>
              <p className="text-xs text-slate-500 mt-1 font-medium">Detailed statement of all bank movements</p>
            </div>
            <div className="flex space-x-2">
              <button onClick={() => setRefresh(r => r + 1)} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 shadow-sm">
                <RefreshCw size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto custom-scrollbar">
            <div className="min-w-[800px]">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="px-6 py-4 font-bold w-32 text-xs uppercase tracking-wider">Date</th>
                    <th className="px-6 py-4 font-bold text-xs uppercase tracking-wider">Description</th>
                    <th className="px-6 py-4 font-bold text-right text-emerald-600 text-xs uppercase tracking-wider">Debit (In)</th>
                    <th className="px-6 py-4 font-bold text-right text-rose-600 text-xs uppercase tracking-wider">Credit (Out)</th>
                    <th className="px-6 py-4 font-bold text-right text-xs uppercase tracking-wider">Balance</th>
                    <th className="px-6 py-4 font-bold text-center text-xs uppercase tracking-wider no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bankAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-20 text-center text-slate-400">
                        <div className="flex flex-col items-center opacity-60">
                          <div className="bg-slate-100 p-4 rounded-full mb-3">
                            <Building2 size={24} className="text-slate-400" />
                          </div>
                          <p className="font-medium">No bank accounts found.</p>
                          <p className="text-xs mt-1">Please create an ASSET account in Accounting module first.</p>
                        </div>
                      </td>
                    </tr>
                  ) : filteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-20 text-center text-slate-400">
                        <div className="flex flex-col items-center opacity-60">
                          <div className="bg-slate-100 p-4 rounded-full mb-3">
                            <FileText size={24} className="text-slate-400" />
                          </div>
                          <p className="font-medium">No transactions found for this search.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-blue-50/40 transition-colors group">
                        <td className="px-6 py-4 text-slate-500 text-xs font-mono">{entry.date}</td>
                        <td className="px-6 py-4 text-slate-800 font-medium group-hover:text-blue-700 transition-colors">
                          {entry.description}
                        </td>
                        <td className="px-6 py-4 text-right font-medium">
                          {entry.debit > 0 ? (
                            <span className="text-emerald-700 bg-emerald-50 px-2 py-1 rounded text-xs font-bold shadow-sm border border-emerald-100">
                              + {entry.debit.toLocaleString()}
                            </span>
                          ) : <span className="text-slate-300">-</span>}
                        </td>
                        <td className="px-6 py-4 text-right font-medium">
                          {entry.credit > 0 ? (
                            <span className="text-rose-700 bg-rose-50 px-2 py-1 rounded text-xs font-bold shadow-sm border border-rose-100">
                              - {entry.credit.toLocaleString()}
                            </span>
                          ) : <span className="text-slate-300">-</span>}
                        </td>
                        <td className="px-6 py-4 text-right font-mono font-bold text-slate-700 bg-slate-50/50">
                          {entry.balance.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 text-center no-print">
                          <button
                            onClick={() => handleDelete(entry.transactionId)}
                            className="text-slate-300 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                            title="Delete Transaction"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Financial;
