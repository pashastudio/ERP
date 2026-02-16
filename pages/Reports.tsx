
import React, { useState, useEffect } from 'react';
import { getBalanceSheet, getCompanyProfile, getAccounts, getAccountBalance, reconcileInventory, autoFixAccountingErrors, forceSyncDataToSQL, getDBStatus, getLedgerEntries } from '../services/erpService';
import { AccountType } from '../types';
import LedgerReconciliation from './LedgerReconciliation';
import {
   Printer,
   TrendingUp,
   TrendingDown,
   Scale,
   ArrowRight,
   PieChart,
   Layers,
   RefreshCw,
   ArrowLeftRight,
   Wrench,
   Sparkles,
   CheckCircle,
   XCircle,
   Database
} from 'lucide-react';
import { useNotification } from '../contexts/NotificationContext';

const Reports = ({ initialTab }: { initialTab?: 'BS' | 'PL' | 'RECONCILIATION' }) => {
   const [activeTab, setActiveTab] = useState<'BS' | 'PL' | 'RECONCILIATION'>('BS');
   const [dbStatus, setDbStatus] = useState<any>(null);
   const [isSyncing, setIsSyncing] = useState(false);
   const [isFixing, setIsFixing] = useState(false);
   const [isRepairing, setIsRepairing] = useState(false);
   const [fixResults, setFixResults] = useState<{ fixed: number, details: string[] } | null>(null);
   const { showNotification } = useNotification();
   const company = getCompanyProfile();

   // --- STATE FOR ASYNC DATA ---
   const [balanceSheet, setBalanceSheet] = useState<any>(null);
   const [loading, setLoading] = useState(false);

   useEffect(() => {
      // Check DB Status on load
      getDBStatus().then(setDbStatus);
   }, []);

   // ... existing effects

   // --- FETCH DATA EFFECT ---
   useEffect(() => {
      const fetchData = async () => {
         if (activeTab === 'BS') {
            setLoading(true);
            try {
               const data = await getBalanceSheet();
               setBalanceSheet(data);
            } catch (error) {
               console.error("Failed to load Balance Sheet:", error);
               showNotification("Failed to load Balance Sheet", "ERROR");
            } finally {
               setLoading(false);
            }
         }
      };
      fetchData();
   }, [activeTab]);

   const handleRepair = async () => {
      if (!window.confirm("This will overwrite the SQL database with your current data. Use this if reports are showing 0 but data exists. Continue?")) return;
      setIsRepairing(true);
      try {
         const stats = await forceSyncDataToSQL();
         showNotification(`Database Repaired! Ledger: ${stats.ledger}, Invoices: ${stats.invoices}, Partners: ${stats.partners}`, "SUCCESS");
         setTimeout(() => window.location.reload(), 2000);
      } catch (e) {
         showNotification("Repair Failed", "ERROR");
      } finally {
         setIsRepairing(false);
      }
   };

   const handleAutoFix = async () => {
      if (!window.confirm("This will scan the entire ERP for accounting discrepancies (like stock vs ledger mismatches) and attempt to fix them automatically. Proceed?")) return;

      setIsFixing(true);
      try {
         const results = await autoFixAccountingErrors();
         setFixResults(results);
         if (results.fixed > 0) {
            showNotification(`Successfully fixed ${results.fixed} accounting discrepancies!`, "SUCCESS");
         } else {
            showNotification("No accounting errors found. Your system is healthy!", "SUCCESS");
         }
      } catch (error: any) {
         showNotification("Fix failed: " + error.message, "ERROR");
      } finally {
         setIsFixing(false);
      }
   };

   const handleSync = async () => {
      setIsSyncing(true);
      try {
         await reconcileInventory();
         // Force refresh of the component state if needed, 
         // though notifyDataChanged usually handles global state if there's a listener.
         // Since balanceSheet is calculated in the render, we just need to trigger a re-render.
         window.location.reload(); // Simplest way to ensure all stats refresh
      } finally {
         setIsSyncing(false);
      }
   };

   useEffect(() => {
      if (initialTab) {
         setActiveTab(initialTab);
      }
   }, [initialTab]);

   // --- REPORT DATA PREP ---
   // const balanceSheet = getBalanceSheet(); // REMOVED: Now Async

   // Calculate Profit & Loss Data
   const accounts = getAccounts();
   const incomeAccounts = accounts.filter(a => a.type === AccountType.INCOME);
   const expenseAccounts = accounts.filter(a => a.type === AccountType.EXPENSE);

   const incomeLines = incomeAccounts.map(a => ({
      name: a.name,
      code: a.code,
      amount: getAccountBalance(a.id)
   })).filter(l => Math.abs(l.amount) > 0);

   const expenseLines = expenseAccounts.map(a => ({
      name: a.name,
      code: a.code,
      amount: getAccountBalance(a.id)
   })).filter(l => Math.abs(l.amount) > 0);

   // Separate COGS from Operating Expenses for better P&L
   const cogsLine = expenseLines.find(l => l.code === '5000');
   const operatingExpenses = expenseLines.filter(l => l.code !== '5000');

   const totalRevenue = incomeLines.reduce((s, l) => s + l.amount, 0);
   const totalCOGS = cogsLine ? cogsLine.amount : 0;
   const grossProfit = totalRevenue - totalCOGS;
   const totalOperatingExpense = operatingExpenses.reduce((s, l) => s + l.amount, 0);
   const netProfit = grossProfit - totalOperatingExpense;

   return (
      <div className="space-y-8 animate-in fade-in duration-500 min-h-screen pb-12">

         {/* Header Control Panel */}
         <div className="flex flex-col md:flex-row justify-between items-center bg-white p-5 rounded-lg shadow-sm border border-slate-200 no-print">
            <div>
               <h2 className="text-xl font-bold text-slate-800 tracking-tight flex items-center">
                  <PieChart className="mr-3 text-slate-600" size={24} />
                  Financial Reporting
               </h2>
               <p className="text-slate-500 text-xs mt-1 font-medium ml-9">Standard accounting statements & Reconciliation</p>
            </div>
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center space-y-4 lg:space-y-0 lg:space-x-4 mt-6 lg:mt-0 w-full lg:w-auto">
               <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto custom-scrollbar-hide">
                  <div className="flex min-w-max">
                     <button
                        onClick={() => setActiveTab('BS')}
                        className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-all duration-200 flex items-center whitespace-nowrap ${activeTab === 'BS'
                           ? 'bg-white text-slate-800 shadow-md ring-1 ring-slate-200'
                           : 'text-slate-500 hover:text-slate-700'
                           }`}
                     >
                        <Scale size={16} className="mr-2" /> Balance Sheet
                     </button>
                     <button
                        onClick={() => setActiveTab('PL')}
                        className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-all duration-200 flex items-center whitespace-nowrap ${activeTab === 'PL'
                           ? 'bg-white text-slate-800 shadow-md ring-1 ring-slate-200'
                           : 'text-slate-500 hover:text-slate-700'
                           }`}
                     >
                        <TrendingUp size={16} className="mr-2" /> Profit & Loss
                     </button>
                     <button
                        onClick={() => setActiveTab('RECONCILIATION')}
                        className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-all duration-200 flex items-center whitespace-nowrap ${activeTab === 'RECONCILIATION'
                           ? 'bg-white text-indigo-800 shadow-md ring-1 ring-slate-200'
                           : 'text-slate-500 hover:text-slate-700'
                           }`}
                     >
                        <ArrowLeftRight size={16} className="mr-2" /> Reconciliation
                     </button>
                  </div>
               </div>
               <div className="flex space-x-2">
                  {activeTab !== 'RECONCILIATION' && (
                     <button
                        onClick={() => window.print()}
                        className="flex-1 lg:flex-none px-6 py-2.5 bg-slate-800 text-white rounded-xl flex items-center justify-center text-sm font-bold hover:bg-slate-900 shadow-lg transition-all"
                     >
                        <Printer size={18} className="mr-2" /> Print
                     </button>
                  )}
                  {activeTab === 'BS' && (
                     <button
                        onClick={async () => {
                           // ... existing logic
                           if (!window.confirm("Start Full System Maintenance?")) return;
                           setIsFixing(true);
                           try {
                              const fixRes = await autoFixAccountingErrors();
                              await reconcileInventory();
                              const syncRes = await forceSyncDataToSQL();
                              let details = fixRes.fixed > 0 ? [...fixRes.details] : ["No internal ledger errors found"];
                              details.push(`Database Synced: ${syncRes.ledger} Ledger Entries`);
                              setFixResults({ fixed: fixRes.fixed, details: details });
                              showNotification("System Fully Repaired & Balanced!", "SUCCESS");
                           } catch (e: any) {
                              showNotification("Maintenance Failed: " + e.message, "ERROR");
                           } finally {
                              setIsFixing(false);
                           }
                        }}
                        disabled={isFixing}
                        className="flex-1 lg:flex-none px-6 py-2.5 bg-indigo-600 text-white rounded-xl flex items-center justify-center text-sm font-bold hover:bg-indigo-700 shadow-lg transition-all disabled:opacity-50"
                        title="Run Full System Maintenance"
                     >
                        <Sparkles size={18} className={`mr-2 ${isFixing ? 'animate-spin' : ''}`} />
                        {isFixing ? 'Fixing...' : 'Smart Repair'}
                     </button>
                  )}
               </div>
            </div>
         </div>

         {/* Fix Results Modal */}
         {fixResults && (
            <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4">
               <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-in zoom-in-95 duration-200">
                  <div className="p-4 bg-amber-500 text-white flex justify-between items-center">
                     <h3 className="font-bold flex items-center gap-2">
                        <Sparkles size={18} />
                        System Repair Results
                     </h3>
                     <button onClick={() => setFixResults(null)} className="hover:bg-white/20 p-1 rounded-lg transition-colors">
                        <XCircle size={20} />
                     </button>
                  </div>
                  <div className="p-6">
                     <div className="text-center mb-6">
                        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                           <CheckCircle size={32} />
                        </div>
                        <h4 className="text-xl font-bold text-slate-800 dark:text-white">
                           {fixResults.fixed > 0 ? `${fixResults.fixed} Discrepancies Fixed` : 'System is Healthy'}
                        </h4>
                        <p className="text-sm text-slate-500 mt-1">
                           {fixResults.fixed > 0 ? 'The following accounting errors were resolved:' : 'No errors found in stock or ledger valuation.'}
                        </p>
                     </div>

                     {fixResults.details.length > 0 && (
                        <div className="max-h-40 overflow-y-auto bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-100 dark:border-slate-700 custom-scrollbar">
                           {fixResults.details.map((detail, i) => (
                              <div key={i} className="text-xs text-slate-600 dark:text-slate-400 mb-2 last:mb-0 flex items-start gap-2">
                                 <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1 shrink-0"></span>
                                 {detail}
                              </div>
                           ))}
                        </div>
                     )}

                     <button
                        onClick={() => {
                           setFixResults(null);
                           window.location.reload();
                        }}
                        className="w-full mt-6 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg"
                     >
                        Close & Refresh Balance Sheet
                     </button>
                  </div>
               </div>
            </div>
         )}

         {activeTab === 'RECONCILIATION' ? (
            <div className="max-w-6xl mx-auto">
               <LedgerReconciliation />
            </div>
         ) : (
            /* Main Report Area */
            <div className="max-w-5xl mx-auto bg-white min-h-[800px] shadow-lg border border-slate-200 print:shadow-none print:border-none print:w-full">
               {/* Formal Report Header */}
               <div className="text-center pt-8 md:pt-12 pb-6 md:pb-8 border-b-2 border-slate-800 mx-4 md:mx-12 mb-6 md:mb-8">
                  <img
                     src={company.logoUrl || "/logo.png"}
                     alt="Logo"
                     className="h-12 md:h-16 w-auto mx-auto mb-4 object-contain grayscale"
                     onError={(e) => { (e.currentTarget as any).style.display = 'none' }}
                  />
                  <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 uppercase tracking-widest">{company.name}</h1>
                  <h2 className="text-sm md:text-xl font-bold text-slate-700 uppercase mt-2 tracking-wide border-2 border-slate-800 inline-block px-3 py-1 md:px-4 md:py-1">
                     {activeTab === 'BS' ? 'Financial Position' : 'Income Statement'}
                  </h2>
                  <p className="text-slate-500 text-[10px] md:text-sm mt-3 font-medium">As of {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
               </div>

               <div className="px-4 md:px-12 pb-12">
                  {activeTab === 'BS' ? (
                     loading || !balanceSheet ? (
                        <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                           <RefreshCw className="animate-spin mb-4" size={32} />
                           <p>Generating Financial Statement...</p>
                        </div>
                     ) : (
                        <ProfessionalBalanceSheet data={balanceSheet} />
                     )
                  ) : (
                     <ProfitLossDesign
                        incomeLines={incomeLines}
                        cogsAmount={totalCOGS}
                        grossProfit={grossProfit}
                        operatingExpenses={operatingExpenses}
                        totalOperatingExpense={totalOperatingExpense}
                        netProfit={netProfit}
                     />
                  )}
               </div>

               {/* Footer */}
               <div className="pb-12 pt-8 text-center text-slate-400 text-[10px] uppercase tracking-widest no-print">
                  System Generated Financial Report &bull; {company.name}
                  {dbStatus && (
                     <div className="mt-2 text-slate-300">
                        SQL Status: Ledger ({dbStatus.ledger}) | Invoices ({dbStatus.invoices}) | Partners ({dbStatus.partners})
                     </div>
                  )}
               </div>
            </div>
         )}
      </div>
   );
};

// ==========================================
// 🏛️ PROFESSIONAL BALANCE SHEET (T-FORMAT)
// ==========================================
const ProfessionalBalanceSheet = ({ data }: { data: any }) => {
   const displayTotalAssets = data.totalAssets;
   const displayTotalLiabilities = data.totalLiabilities;
   const displayTotalEquity = data.totalEquity;
   const difference = data.suspenseAmount || 0;

   return (
      <div className="flex flex-col space-y-8 print:space-y-4">
         <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 print:grid-cols-2 print:gap-x-16 border-t-4 border-slate-900 pt-8 print:pt-4">

            {/* LEFT COLUMN: ASSETS */}
            <div className="flex flex-col h-full space-y-6 print:space-y-4">
               <div className="border-b-2 border-slate-800 pb-2 flex justify-between items-end">
                  <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter italic">Assets</h3>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Debit (Dr)</span>
               </div>

               <div className="space-y-6 flex-1">
                  {/* Cash Section */}
                  {data.cashAccounts && data.cashAccounts.length > 0 && (
                     <div className="animate-in fade-in slide-in-from-left-2 duration-300">
                        <h4 className="text-[11px] font-extrabold text-emerald-700 uppercase mb-2 tracking-widest flex items-center">
                           <div className="w-2 h-2 bg-emerald-500 rounded-full mr-2"></div>
                           Current Assets: Cash
                        </h4>
                        <div className="pl-4 space-y-1.5 border-l-2 border-emerald-50">
                           {data.cashAccounts.map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                                 <span className="font-semibold text-slate-700">{item.accountName}</span>
                                 <div className="flex-1 border-b border-dotted border-slate-200 mx-2 mb-1.5"></div>
                                 <span className="font-mono font-bold text-slate-900 tabular-nums">
                                    {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                 </span>
                              </div>
                           ))}
                        </div>
                     </div>
                  )}

                  {/* Bank Section */}
                  {data.bankAccounts && data.bankAccounts.length > 0 && (
                     <div className="animate-in fade-in slide-in-from-left-2 duration-500">
                        <h4 className="text-[11px] font-extrabold text-blue-700 uppercase mb-2 tracking-widest flex items-center">
                           <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
                           Current Assets: Bank
                        </h4>
                        <div className="pl-4 space-y-1.5 border-l-2 border-blue-50">
                           {data.bankAccounts.map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                                 <span className="font-semibold text-slate-700">{item.accountName}</span>
                                 <div className="flex-1 border-b border-dotted border-slate-200 mx-2 mb-1.5"></div>
                                 <span className="font-mono font-bold text-slate-900 tabular-nums">
                                    {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                 </span>
                              </div>
                           ))}
                        </div>
                     </div>
                  )}

                  {/* Other Assets */}
                  <div className="animate-in fade-in slide-in-from-left-2 duration-700">
                     <h4 className="text-[11px] font-extrabold text-slate-500 uppercase mb-2 tracking-widest flex items-center">
                        <div className="w-2 h-2 bg-slate-300 rounded-full mr-2"></div>
                        Fixed & Other Assets
                     </h4>
                     <div className="pl-4 space-y-1.5 border-l-2 border-slate-100">
                        {data.assets.filter((a: any) => a.accountId !== 'ar_claim_main').map((item: any, i: number) => (
                           <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                              <span className="font-semibold text-slate-700">{item.accountName}</span>
                              <div className="flex-1 border-b border-dotted border-slate-200 mx-2 mb-1.5"></div>
                              <span className="font-mono font-bold text-slate-900 tabular-nums">
                                 {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                           </div>
                        ))}
                     </div>
                  </div>

                  {/* Claim Receivables */}
                  <div className="animate-in fade-in slide-in-from-left-2 duration-1000 mt-4 bg-blue-50/30 p-3 rounded-xl border border-blue-100/50 print:bg-transparent print:border-none print:p-0">
                     <div className="flex items-end justify-between text-sm py-1 mb-2">
                        <span className="font-black text-blue-800 uppercase text-[11px] tracking-wider italic">
                           Accounts Receivable (Claims)
                        </span>
                        <span className="font-mono font-black text-blue-900 bg-white px-2 py-0.5 rounded shadow-sm border border-blue-100 print:shadow-none print:border-none">
                           {data.totalClaimReceivable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                     </div>
                     <div className="pl-4 space-y-1 border-l border-blue-200">
                        {data.claimReceivables && data.claimReceivables.length > 0 ? (
                           data.claimReceivables.map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-[11px] text-slate-600">
                                 <span className="font-medium">{item.accountName}</span>
                                 <span className="font-mono font-bold text-blue-700">{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                              </div>
                           ))
                        ) : (
                           <div className="text-[10px] text-slate-400 italic">No active claim accounts</div>
                        )}
                     </div>
                  </div>
               </div>

               <div className="mt-auto pt-4 border-t-4 border-slate-900 flex justify-between items-center px-2">
                  <span className="font-black text-slate-900 uppercase text-sm tracking-tighter italic">Total Assets</span>
                  <div className="text-right">
                     <span className="font-mono font-black text-slate-900 text-2xl tabular-nums leading-none">
                        Rs. {displayTotalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                     </span>
                     <div className="h-1 w-full bg-slate-900 mt-1"></div>
                     <div className="h-0.5 w-full bg-slate-900 mt-0.5"></div>
                  </div>
               </div>
            </div>

            {/* RIGHT COLUMN: LIABILITIES & EQUITY */}
            <div className="flex flex-col h-full space-y-8 print:space-y-6">

               {/* LIABILITIES SECTION */}
               <div className="space-y-4">
                  <div className="border-b-2 border-slate-800 pb-2 flex justify-between items-end">
                     <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter italic">Liabilities</h3>
                     <span className="text-[10px] font-bold text-slate-400 uppercase">Credit (Cr)</span>
                  </div>

                  <div className="space-y-6">
                     <div>
                        <h4 className="text-[11px] font-extrabold text-slate-500 uppercase mb-2 tracking-widest flex items-center">
                           <div className="w-2 h-2 bg-slate-300 rounded-full mr-2"></div>
                           Current & Long-Term Liabilities
                        </h4>
                        <div className="pl-4 space-y-1.5 border-l-2 border-slate-100">
                           {data.liabilities.filter((l: any) => l.accountId !== 'ap_claim_main').map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                                 <span className="font-semibold text-slate-700">{item.accountName}</span>
                                 <div className="flex-1 border-b border-dotted border-slate-200 mx-2 mb-1.5"></div>
                                 <span className="font-mono font-bold text-slate-900 tabular-nums">
                                    {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                 </span>
                              </div>
                           ))}
                        </div>
                     </div>

                     {/* Claim Payables */}
                     <div className="bg-rose-50/30 p-3 rounded-xl border border-rose-100/50 print:bg-transparent print:border-none print:p-0">
                        <div className="flex items-end justify-between text-sm py-1 mb-2">
                           <span className="font-black text-rose-800 uppercase text-[11px] tracking-wider italic">
                              Accounts Payable (Claims)
                           </span>
                           <span className="font-mono font-black text-rose-900 bg-white px-2 py-0.5 rounded shadow-sm border border-rose-100 print:shadow-none print:border-none">
                              {data.totalClaimPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </span>
                        </div>
                        <div className="pl-4 space-y-1 border-l border-rose-200">
                           {data.claimPayables && data.claimPayables.length > 0 ? (
                              data.claimPayables.map((item: any, i: number) => (
                                 <div key={i} className="flex items-end justify-between text-[11px] text-slate-600">
                                    <span className="font-medium">{item.accountName}</span>
                                    <span className="font-mono font-bold text-rose-700">{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                 </div>
                              ))
                           ) : (
                              <div className="text-[10px] text-slate-400 italic">No active claim accounts</div>
                           )}
                        </div>
                     </div>
                  </div>

                  <div className="flex justify-between items-center text-xs font-black text-slate-900 border-t-2 border-slate-300 pt-2 px-2 italic uppercase">
                     <span>Total Liabilities</span>
                     <span className="font-mono font-extrabold">{displayTotalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
               </div>

               {/* EQUITY SECTION */}
               <div className="flex-1 space-y-4">
                  <div className="border-b-2 border-slate-800 pb-2 flex justify-between items-end">
                     <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter italic">Equity</h3>
                     <span className="text-[10px] font-bold text-slate-400 uppercase">Ownership Interest</span>
                  </div>

                  <div className="space-y-1.5 pl-4 border-l-2 border-purple-50">
                     {data.equity.map((item: any, i: number) => (
                        <div key={i} className="flex items-end justify-between text-sm py-0.5">
                           <span className="font-semibold text-slate-700">{item.accountName}</span>
                           <div className="flex-1 border-b border-dotted border-slate-200 mx-2 mb-1.5"></div>
                           <span className={`font-mono font-bold tabular-nums ${item.amount < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                              {item.amount < 0 ? `(${Math.abs(item.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })})` : item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </span>
                        </div>
                     ))}
                  </div>

                  <div className="flex justify-between items-center text-xs font-black text-slate-900 border-t-2 border-slate-300 pt-2 px-2 italic uppercase">
                     <span>Total Equity</span>
                     <span className="font-mono font-extrabold">{displayTotalEquity.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
               </div>

               {/* GRAND TOTAL */}
               <div className="pt-4 border-t-4 border-slate-900 flex justify-between items-center px-2">
                  <span className="font-black text-slate-900 uppercase text-sm tracking-tighter italic">Total Liabilities & Equity</span>
                  <div className="text-right">
                     <span className="font-mono font-black text-slate-900 text-2xl tabular-nums leading-none">
                        Rs. {(displayTotalLiabilities + displayTotalEquity).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                     </span>
                     <div className="h-1 w-full bg-slate-900 mt-1"></div>
                     <div className="h-0.5 w-full bg-slate-900 mt-0.5"></div>
                  </div>
               </div>

            </div>
         </div>

         {/* DIFFERENCE / SUSPENSE (Hidden if 0) */}
         {Math.abs(difference) >= 0.01 && (
            <div className="mt-4 p-4 bg-amber-50 border-2 border-amber-200 rounded-2xl shadow-sm animate-pulse no-print">
               <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center">
                     <div className="bg-amber-500 text-white p-1 rounded-lg mr-2">
                        <Scale size={16} />
                     </div>
                     <span className="font-black text-amber-900 uppercase text-xs tracking-wider">Out of Balance Detected</span>
                  </div>
                  <span className="font-mono font-black text-amber-700 bg-white px-3 py-1 rounded-full border border-amber-200">
                     Rs. {difference.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
               </div>
               <p className="text-[11px] text-amber-700 font-medium leading-relaxed mb-3">
                  The accounting equation <span className="font-bold italic">Assets = Liabilities + Equity</span> is currently not balanced. This typically indicates unbalanced journal entries or missing opening adjustments.
               </p>
               <div className="flex gap-2">
                  <button
                     onClick={() => {
                        const entries = getLedgerEntries();
                        const txMap = new Map<string, { dr: number, cr: number, desc: string, date: string }>();
                        entries.forEach(e => {
                           if (!e.transactionId) return;
                           const existing = txMap.get(e.transactionId) || { dr: 0, cr: 0, desc: e.description, date: e.date };
                           existing.dr += (e.debit || 0);
                           existing.cr += (e.credit || 0);
                           txMap.set(e.transactionId, existing);
                        });

                        const unbalanced = [];
                        for (const [id, data] of txMap.entries()) {
                           if (Math.abs(data.dr - data.cr) >= 0.01) {
                              unbalanced.push(`${data.date}: ${data.desc} (Diff: ${(data.dr - data.cr).toLocaleString()})`);
                           }
                        }

                        if (unbalanced.length > 0) {
                           alert("Unbalanced Transactions Found:\n\n" + unbalanced.slice(0, 10).join("\n") + (unbalanced.length > 10 ? "\n...and more" : ""));
                        } else {
                           alert("No specific unbalanced transactions found. The error might be in manual account initialization.");
                        }
                     }}
                     className="text-[10px] font-black text-amber-800 bg-white border-2 border-amber-200 px-4 py-2 rounded-xl hover:bg-amber-100 transition-all active:scale-95 uppercase tracking-widest shadow-sm"
                  >
                     Analyze Errors
                  </button>
                  <button
                     onClick={async () => {
                        if (!window.confirm("Run auto-correction?")) return;
                        const res = await autoFixAccountingErrors();
                        alert(`Repair Complete: ${res.fixed} entries fixed.`);
                        window.location.reload();
                     }}
                     className="text-[10px] font-black text-white bg-indigo-600 border-2 border-indigo-700 px-4 py-2 rounded-xl hover:bg-indigo-700 transition-all active:scale-95 uppercase tracking-widest shadow-md shadow-indigo-200"
                  >
                     Smart Repair
                  </button>
               </div>
            </div>
         )}
      </div>
   );
};

// ==========================================
// 📈 PROFIT & LOSS (Cleaned for Professional Look)
// ==========================================
const ProfitLossDesign = ({ incomeLines, cogsAmount, grossProfit, operatingExpenses, totalOperatingExpense, netProfit }: any) => {

   const totalRevenue = incomeLines.reduce((s: any, l: any) => s + l.amount, 0);

   return (
      <div className="max-w-3xl mx-auto space-y-8">

         {/* REVENUE */}
         <div>
            <h3 className="text-sm font-bold text-slate-500 uppercase mb-2">Revenue / Sales</h3>
            <div className="space-y-2">
               {incomeLines.map((line: any, i: number) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                     <span className="text-slate-700">{line.name}</span>
                     <span className="font-mono font-bold text-slate-900">{line.amount.toLocaleString()}</span>
                  </div>
               ))}
            </div>
            <div className="mt-3 pt-2 border-t border-slate-300 flex justify-between items-center font-bold">
               <span className="text-slate-800">Total Revenue</span>
               <span className="font-mono text-lg">{totalRevenue.toLocaleString()}</span>
            </div>
         </div>

         {/* COGS */}
         <div>
            <div className="flex justify-between items-center text-sm text-slate-600 mb-1">
               <span>Less: Cost of Goods Sold (COGS)</span>
               <span className="font-mono">({cogsAmount.toLocaleString()})</span>
            </div>
            <div className="pt-3 border-t-2 border-slate-800 flex justify-between items-center">
               <span className="text-lg font-bold text-slate-800 uppercase">Gross Profit</span>
               <span className="font-mono text-xl font-bold text-slate-900">{grossProfit.toLocaleString()}</span>
            </div>
         </div>

         {/* EXPENSES */}
         <div>
            <h3 className="text-sm font-bold text-slate-500 uppercase mb-3">Operating Expenses</h3>
            <div className="space-y-2 pl-4 border-l-2 border-slate-100">
               {operatingExpenses.length === 0 && <div className="text-slate-400 italic text-sm">No expenses recorded.</div>}
               {operatingExpenses.map((line: any, i: number) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                     <span className="text-slate-700">{line.name}</span>
                     <span className="font-mono text-slate-600">{line.amount.toLocaleString()}</span>
                  </div>
               ))}
            </div>
            <div className="mt-3 pt-2 border-t border-slate-300 flex justify-between items-center font-bold text-slate-700">
               <span>Total Operating Expenses</span>
               <span className="font-mono">({totalOperatingExpense.toLocaleString()})</span>
            </div>
         </div>

         {/* NET PROFIT */}
         <div className="pt-4 border-t-4 border-slate-900">
            <div className="flex justify-between items-center">
               <span className="text-xl font-extrabold text-slate-900 uppercase tracking-widest">Net Profit / (Loss)</span>
               <span className={`font-mono text-2xl font-extrabold border-b-4 border-double border-slate-800 ${netProfit < 0 ? 'text-red-700' : 'text-slate-900'}`}>
                  Rs. {netProfit.toLocaleString()}
               </span>
            </div>
         </div>

      </div>
   );
}

export default Reports;
