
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
   Database,
   Download,
   ArrowLeft
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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

   const handleDownloadPDF = () => {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const company = getCompanyProfile();
      const reportTitle = activeTab === 'BS' ? 'Balance Sheet' : 'Profit & Loss Statement';
      
      doc.setFontSize(22);
      doc.setTextColor(40);
      doc.text(company.name, 20, 20);
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(reportTitle, 20, 27);
      doc.text(`Generated on: ${new Date().toLocaleDateString()}`, pageWidth - 20, 20, { align: 'right' });

      if (activeTab === 'BS') {
          if (!balanceSheet) return;
          const tableData = [
              ['ASSETS', '', ''],
              ...balanceSheet.assets.map((a: any) => [a.name, a.code, a.amount.toLocaleString()]),
              ['Total Assets', '', balanceSheet.totalAssets.toLocaleString()],
              ['', '', ''],
              ['LIABILITIES', '', ''],
              ...balanceSheet.liabilities.map((a: any) => [a.name, a.code, a.amount.toLocaleString()]),
              ['Total Liabilities', '', balanceSheet.totalLiabilities.toLocaleString()],
              ['', '', ''],
              ['EQUITY', '', ''],
              ...balanceSheet.equity.map((a: any) => [a.name, a.code, a.amount.toLocaleString()]),
              ['Total Equity', '', balanceSheet.totalEquity.toLocaleString()],
          ];
          autoTable(doc, { 
              startY: 40, 
              head: [['Account Name', 'Code', 'Amount (PKR)']], 
              body: tableData,
              headStyles: { fillColor: [145, 70, 255] }
          });
      } else {
          const tableData = [
              ['OPERATING INCOME', '', ''],
              ...incomeLines.map(l => [l.name, l.code, l.amount.toLocaleString()]),
              ['Total Revenue', '', totalRevenue.toLocaleString()],
              ['', '', ''],
              ['COST OF GOODS SOLD', '', ''],
              ['Cost of Sales', '5000', totalCOGS.toLocaleString()],
              ['GROSS PROFIT', '', grossProfit.toLocaleString()],
              ['', '', ''],
              ['OPERATING EXPENSES', '', ''],
              ...operatingExpenses.map(l => [l.name, l.code, l.amount.toLocaleString()]),
              ['Total Expenses', '', totalOperatingExpense.toLocaleString()],
              ['', '', ''],
              ['NET RESULT', '', netProfit.toLocaleString()],
          ];
          autoTable(doc, { 
              startY: 40, 
              head: [['Account Name', 'Code', 'Amount (PKR)']], 
              body: tableData,
              headStyles: { fillColor: [40, 80, 200] }
          });
      }
      
      doc.save(`${company.name.replace(/\s+/g, '_')}_${reportTitle.replace(/\s+/g, '_')}.pdf`);
   };

   return (
      <div className="space-y-8 animate-in fade-in duration-500 min-h-screen pb-12">

         {/* Header Control Panel */}
         <div className="flex flex-col md:flex-row justify-between items-center erp-card p-4 md:p-5 no-print gap-4">
            <div className="flex items-center gap-3 w-full md:w-auto">
               {/* MOBILE BACK BUTTON */}
               <button 
                  onClick={() => (window as any).navigateTo('DASHBOARD')}
                  className="md:hidden w-10 h-10 flex items-center justify-center bg-slate-100 rounded-xl text-slate-600 active:scale-95 transition-all shadow-sm"
               >
                  <ArrowLeft size={20} strokeWidth={3} />
               </button>

               <div className="flex items-center space-x-3">
                  <div className="bg-primary/10 p-2 md:p-2.5 rounded-xl text-primary shrink-0 shadow-sm">
                     <PieChart size={24} />
                  </div>
                  <h2 className="text-lg md:text-2xl font-extrabold text-slate-900 tracking-tight leading-none uppercase">
                     Financial Reporting
                  </h2>
               </div>
            </div>
            <p className="hidden md:block text-slate-500 text-xs font-bold uppercase tracking-wider ml-14">Standard accounting statements & Reconciliation</p>
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center space-y-4 lg:space-y-0 lg:space-x-4 mt-6 lg:mt-0 w-full lg:w-auto">
               <div className="flex bg-slate-100/80 p-0.5 md:p-1 rounded-full border border-slate-200 shrink-0 mx-auto lg:mx-0">
                  <div className="flex items-center gap-0.5 md:gap-1">
                     <button
                        onClick={() => setActiveTab('BS')}
                        className={`px-3 md:px-6 py-2 rounded-full text-[10px] md:text-sm font-black transition-all duration-300 flex items-center whitespace-nowrap gap-1 border ${activeTab === 'BS'
                           ? 'bg-purple-100 !text-black border-purple-300 shadow-sm'
                           : 'text-slate-500 border-transparent hover:text-slate-900 dark:text-slate-400'
                           }`}
                     >
                        <Scale size={14} className="shrink-0" />
                        <span>Balance Sheet</span>
                     </button>
                     <button
                        onClick={() => setActiveTab('PL')}
                        className={`px-3 md:px-6 py-2 rounded-full text-[10px] md:text-sm font-black transition-all duration-300 flex items-center whitespace-nowrap gap-1 border ${activeTab === 'PL'
                           ? 'bg-purple-100 !text-black border-purple-300 shadow-sm'
                           : 'text-slate-500 border-transparent hover:text-slate-900 dark:text-slate-400'
                           }`}
                     >
                        <TrendingUp size={14} className="shrink-0" />
                        <span>Profit & Loss</span>
                     </button>
                     <button
                        onClick={() => setActiveTab('RECONCILIATION')}
                        className={`px-3 md:px-6 py-2 rounded-full text-[10px] md:text-sm font-black transition-all duration-300 flex items-center whitespace-nowrap gap-1 border ${activeTab === 'RECONCILIATION'
                           ? 'bg-purple-100 !text-black border-purple-300 shadow-sm'
                           : 'text-slate-500 border-transparent hover:text-slate-900 dark:text-slate-400'
                           }`}
                     >
                        <ArrowLeftRight size={14} className="shrink-0" />
                        <span>Reconciliation</span>
                     </button>
                  </div>
               </div>
                <div className="flex items-center gap-1.5 shrink-0">
                   {activeTab !== 'RECONCILIATION' && (
                      <>
                         <button
                            onClick={handleDownloadPDF}
                            className="h-10 px-4 flex items-center justify-center bg-emerald-100 hover:bg-emerald-200 text-emerald-700 rounded-full border border-emerald-200 transition-all active:scale-95 shadow-sm gap-2"
                            title="Save PDF"
                         >
                            <Download size={18} />
                         </button>
                         <button
                            onClick={() => window.print()}
                            className="h-10 px-4 flex items-center justify-center bg-purple-100 hover:bg-purple-200 text-[#9146ff] rounded-full border border-purple-200 transition-all active:scale-95 shadow-sm gap-2"
                            title="Print Statement"
                         >
                            <Printer size={18} />
                         </button>
                      </>
                   )}
                   {activeTab === 'BS' && (
                      <button
                         onClick={async () => {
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
                         className="erp-button erp-button-primary h-9 px-3 md:px-5 text-[9px] md:text-sm font-black uppercase active:scale-95 shadow-md shadow-primary/20 shrink-0 flex items-center justify-center gap-1.5"
                         title="Run Full System Maintenance"
                      >
                         <Sparkles size={16} className={`${isFixing ? 'animate-spin' : ''}`} />
                         <span>{isFixing ? 'WAIT' : 'REPAIR'}</span>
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
                        className="w-full mt-6 py-3 bg-gradient-to-r from-[#9146ff] to-[#7c3ae2] text-white font-extrabold rounded-full hover:shadow-[0_4px_20px_rgba(145,70,255,0.4)] transition-all transform hover:-translate-y-0.5 active:scale-95"
                     >
                        Close & Refresh Statement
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
            <div className="max-w-5xl mx-auto bg-white dark:bg-[#1a1a1a] min-h-[800px] shadow-lg border border-slate-200 dark:border-slate-800 print:shadow-none print:border-none print:w-full">
               {/* Formal Report Header */}
               <div className="text-center pt-8 md:pt-12 pb-6 md:pb-8 border-b-2 border-slate-800 dark:border-slate-700 mx-4 md:mx-12 mb-6 md:mb-8">
                  <img
                     src={company.logoUrl || "/logo.png"}
                     alt="Logo"
                     className="h-12 md:h-16 w-auto mx-auto mb-4 object-contain grayscale"
                     onError={(e) => { (e.currentTarget as any).style.display = 'none' }}
                  />
                  <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white uppercase tracking-widest">{company.name}</h1>
                  <h2 className="text-sm md:text-xl font-bold text-slate-700 dark:text-slate-300 uppercase mt-2 tracking-wide border-2 border-slate-800 dark:border-slate-600 inline-block px-3 py-1 md:px-4 md:py-1">
                     {activeTab === 'BS' ? 'Balance Sheet' : activeTab === 'PL' ? 'Profit & Loss Statement' : 'Reconciliation Report'}
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 text-[10px] md:text-sm mt-3 font-medium">As of {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
               </div>

               <div className="px-4 md:px-12 pb-12">
                  {activeTab === 'BS' ? (
                     loading || !balanceSheet ? (
                        <div className="min-h-screen flex items-center justify-center relative overflow-hidden login-container">
                           <RefreshCw className="animate-spin mb-4 text-slate-400" size={32} />
                           <p className="text-slate-500 dark:text-slate-400">Generating Financial Statement...</p>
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
         <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 print:grid-cols-2 print:gap-x-16 border-t-4 border-slate-900 dark:border-slate-700 pt-8 print:pt-4">

            {/* LEFT COLUMN: ASSETS */}
            <div className="flex flex-col h-full space-y-6 print:space-y-4">
               <div className="border-b-2 border-slate-800 dark:border-slate-700 pb-2 flex justify-between items-end">
                  <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Assets</h3>
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Debit (Dr)</span>
               </div>

               <div className="space-y-6 flex-1">
                  {/* Cash Section */}
                  {data.cashAccounts && data.cashAccounts.length > 0 && (
                     <div className="animate-in fade-in slide-in-from-left-2 duration-300">
                        <h4 className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase mb-2 tracking-widest flex items-center">
                           <div className="w-2 h-2 bg-emerald-500 rounded-full mr-2"></div>
                           Current Assets: Cash
                        </h4>
                        <div className="pl-4 space-y-1.5 border-l-2 border-emerald-50 dark:border-emerald-900">
                           {data.cashAccounts.map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                                 <span className="font-semibold text-slate-700 dark:text-slate-300">{item.accountName}</span>
                                 <div className="flex-1 border-b border-dotted border-slate-200 dark:border-slate-700 mx-2 mb-1.5"></div>
                                 <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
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
                        <h4 className="text-[11px] font-extrabold text-blue-700 dark:text-blue-400 uppercase mb-2 tracking-widest flex items-center">
                           <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
                           Current Assets: Bank
                        </h4>
                        <div className="pl-4 space-y-1.5 border-l-2 border-blue-50 dark:border-blue-900">
                           {data.bankAccounts.map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                                 <span className="font-semibold text-slate-700 dark:text-slate-300">{item.accountName}</span>
                                 <div className="flex-1 border-b border-dotted border-slate-200 dark:border-slate-700 mx-2 mb-1.5"></div>
                                 <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                    {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                 </span>
                              </div>
                           ))}
                        </div>
                     </div>
                  )}

                  {/* Other Assets */}
                  <div className="animate-in fade-in slide-in-from-left-2 duration-700">
                     <h4 className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase mb-2 tracking-widest flex items-center">
                        <div className="w-2 h-2 bg-slate-300 dark:bg-slate-600 rounded-full mr-2"></div>
                        Fixed & Other Assets
                     </h4>
                     <div className="pl-4 space-y-1.5 border-l-2 border-slate-100 dark:border-slate-800">
                        {data.assets.filter((a: any) => a.accountId !== 'ar_claim_main').map((item: any, i: number) => (
                           <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">{item.accountName}</span>
                              <div className="flex-1 border-b border-dotted border-slate-200 dark:border-slate-700 mx-2 mb-1.5"></div>
                              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                 {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                           </div>
                        ))}
                     </div>
                  </div>

                  {/* Claim Receivables */}
                  <div className="animate-in fade-in slide-in-from-left-2 duration-1000 mt-4 bg-blue-50/30 dark:bg-blue-900/10 p-3 rounded-xl border border-blue-100/50 dark:border-blue-800/30 print:bg-transparent print:border-none print:p-0">
                     <div className="flex items-end justify-between text-sm py-1 mb-2">
                        <span className="font-black text-blue-800 dark:text-blue-300 uppercase text-[11px] tracking-wider italic">
                           Accounts Receivable (Claims)
                        </span>
                        <span className="font-mono font-black text-blue-900 dark:text-blue-100 bg-white dark:bg-slate-800 px-2 py-0.5 rounded shadow-sm border border-blue-100 dark:border-blue-900 print:shadow-none print:border-none">
                           {data.totalClaimReceivable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                     </div>
                     <div className="pl-4 space-y-1 border-l border-blue-200 dark:border-blue-800">
                        {data.claimReceivables && data.claimReceivables.length > 0 ? (
                           data.claimReceivables.map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-[11px] text-slate-600 dark:text-slate-400">
                                 <span className="font-medium">{item.accountName}</span>
                                 <span className="font-mono font-bold text-blue-700 dark:text-blue-400">{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                              </div>
                           ))
                        ) : (
                           <div className="text-[10px] text-slate-400 italic">No active claim accounts</div>
                        )}
                     </div>
                  </div>
               </div>

               <div className="mt-auto pt-4 border-t-4 border-slate-900 dark:border-white flex justify-between items-center px-2">
                  <span className="font-black text-slate-900 dark:text-white uppercase text-sm tracking-tighter italic">Total Assets</span>
                  <div className="text-right">
                     <span className="font-mono font-black text-slate-900 dark:text-white text-2xl tabular-nums leading-none">
                        Rs. {displayTotalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                     </span>
                     <div className="h-1 w-full bg-slate-900 dark:bg-white mt-1"></div>
                     <div className="h-0.5 w-full bg-slate-900 dark:bg-white mt-0.5"></div>
                  </div>
               </div>
            </div>

            {/* RIGHT COLUMN: LIABILITIES & EQUITY */}
            <div className="flex flex-col h-full space-y-8 print:space-y-6">

               {/* LIABILITIES SECTION */}
               <div className="space-y-4">
                  <div className="border-b-2 border-slate-800 dark:border-slate-700 pb-2 flex justify-between items-end">
                     <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Liabilities</h3>
                     <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Credit (Cr)</span>
                  </div>

                  <div className="space-y-6">
                     <div>
                        <h4 className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase mb-2 tracking-widest flex items-center">
                           <div className="w-2 h-2 bg-slate-300 dark:bg-slate-600 rounded-full mr-2"></div>
                           Current & Long-Term Liabilities
                        </h4>
                        <div className="pl-4 space-y-1.5 border-l-2 border-slate-100 dark:border-slate-800">
                           {data.liabilities.filter((l: any) => l.accountId !== 'ap_claim_main').map((item: any, i: number) => (
                              <div key={i} className="flex items-end justify-between text-sm py-0.5 group">
                                 <span className="font-semibold text-slate-700 dark:text-slate-300">{item.accountName}</span>
                                 <div className="flex-1 border-b border-dotted border-slate-200 dark:border-slate-700 mx-2 mb-1.5"></div>
                                 <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                    {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                 </span>
                              </div>
                           ))}
                        </div>
                     </div>

                     {/* Claim Payables */}
                     <div className="bg-rose-50/30 dark:bg-rose-900/10 p-3 rounded-xl border border-rose-100/50 dark:border-rose-800/30 print:bg-transparent print:border-none print:p-0">
                        <div className="flex items-end justify-between text-sm py-1 mb-2">
                           <span className="font-black text-rose-800 dark:text-rose-300 uppercase text-[11px] tracking-wider italic">
                              Accounts Payable (Claims)
                           </span>
                           <span className="font-mono font-black text-rose-900 dark:text-rose-100 bg-white dark:bg-slate-800 px-2 py-0.5 rounded shadow-sm border border-rose-100 dark:border-rose-900 print:shadow-none print:border-none">
                              {data.totalClaimPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </span>
                        </div>
                        <div className="pl-4 space-y-1 border-l border-rose-200 dark:border-rose-900">
                           {data.claimPayables && data.claimPayables.length > 0 ? (
                              data.claimPayables.map((item: any, i: number) => (
                                 <div key={i} className="flex items-end justify-between text-[11px] text-slate-600 dark:text-slate-400">
                                    <span className="font-medium">{item.accountName}</span>
                                    <span className="font-mono font-bold text-rose-700 dark:text-rose-400">{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                 </div>
                              ))
                           ) : (
                              <div className="text-[10px] text-slate-400 dark:text-slate-500 italic">No active claim accounts</div>
                           )}
                        </div>
                     </div>
                  </div>

                  <div className="flex justify-between items-center text-xs font-black text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 pt-2 px-2 italic uppercase">
                     <span>Total Liabilities</span>
                     <span className="font-mono font-extrabold">{displayTotalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
               </div>

               {/* EQUITY SECTION */}
               <div className="flex-1 space-y-4">
                  <div className="border-b-2 border-slate-800 dark:border-slate-700 pb-2 flex justify-between items-end">
                     <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Equity</h3>
                     <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Ownership Interest</span>
                  </div>

                  <div className="space-y-1.5 pl-4 border-l-2 border-purple-50 dark:border-purple-900">
                     {data.equity.map((item: any, i: number) => (
                        <div key={i} className="flex items-end justify-between text-sm py-0.5">
                           <span className="font-semibold text-slate-700 dark:text-slate-300">{item.accountName}</span>
                           <div className="flex-1 border-b border-dotted border-slate-200 dark:border-slate-700 mx-2 mb-1.5"></div>
                           <span className={`font-mono font-bold tabular-nums ${item.amount < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                              {item.amount < 0 ? `(${Math.abs(item.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })})` : item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </span>
                        </div>
                     ))}
                  </div>

                  <div className="flex justify-between items-center text-xs font-black text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 pt-2 px-2 italic uppercase">
                     <span>Total Equity</span>
                     <span className="font-mono font-extrabold">{displayTotalEquity.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
               </div>

               {/* GRAND TOTAL */}
               <div className="pt-4 border-t-4 border-slate-900 dark:border-white flex justify-between items-center px-2">
                  <span className="font-black text-slate-900 dark:text-white uppercase text-sm tracking-tighter italic">Total Liabilities & Equity</span>
                  <div className="text-right">
                     <span className="font-mono font-black text-slate-900 dark:text-white text-2xl tabular-nums leading-none">
                        Rs. {(displayTotalLiabilities + displayTotalEquity).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                     </span>
                     <div className="h-1 w-full bg-slate-900 dark:bg-white mt-1"></div>
                     <div className="h-0.5 w-full bg-slate-900 dark:bg-white mt-0.5"></div>
                  </div>
               </div>

            </div>
         </div>

         {/* DIFFERENCE / SUSPENSE (Hidden if 0) */}
         {Math.abs(difference) >= 0.01 && (
            <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-200 dark:border-amber-800 rounded-2xl shadow-sm animate-pulse no-print">
               <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center">
                     <div className="bg-amber-500 text-white p-1 rounded-lg mr-2">
                        <Scale size={16} />
                     </div>
                     <span className="font-black text-amber-900 dark:text-amber-100 uppercase text-xs tracking-wider">Out of Balance Detected</span>
                  </div>
                  <span className="font-mono font-black text-amber-700 dark:text-amber-300 bg-white dark:bg-slate-800 px-3 py-1 rounded-full border border-amber-200 dark:border-amber-700">
                     Rs. {difference.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
               </div>
               <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium leading-relaxed mb-3">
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
                     className="erp-button erp-button-outline text-[10px] px-4 py-2"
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
                     className="erp-button erp-button-primary text-[10px] px-4 py-2"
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
            <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Revenue / Sales</h3>
            <div className="space-y-2">
               {incomeLines.map((line: any, i: number) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                     <span className="text-slate-700 dark:text-slate-300">{line.name}</span>
                     <span className="font-mono font-bold text-slate-900 dark:text-white">{line.amount.toLocaleString()}</span>
                  </div>
               ))}
            </div>
            <div className="mt-3 pt-2 border-t border-slate-300 dark:border-slate-700 flex justify-between items-center font-bold">
               <span className="text-slate-800 dark:text-slate-100">Total Revenue</span>
               <span className="font-mono text-lg dark:text-white">{totalRevenue.toLocaleString()}</span>
            </div>
         </div>

         {/* COGS */}
         <div>
            <div className="flex justify-between items-center text-sm text-slate-600 dark:text-slate-400 mb-1">
               <span>Less: Cost of Goods Sold (COGS)</span>
               <span className="font-mono">({cogsAmount.toLocaleString()})</span>
            </div>
            <div className="pt-3 border-t-2 border-slate-800 dark:border-slate-700 flex justify-between items-center">
               <span className="text-lg font-bold text-slate-800 dark:text-slate-100 uppercase">Gross Profit</span>
               <span className="font-mono text-xl font-bold text-slate-900 dark:text-white">{grossProfit.toLocaleString()}</span>
            </div>
         </div>

         {/* EXPENSES */}
         <div>
            <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase mb-3">Operating Expenses</h3>
            <div className="space-y-2 pl-4 border-l-2 border-slate-100 dark:border-slate-800">
               {operatingExpenses.length === 0 && <div className="text-slate-400 dark:text-slate-500 italic text-sm">No expenses recorded.</div>}
               {operatingExpenses.map((line: any, i: number) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                     <span className="text-slate-700 dark:text-slate-300">{line.name}</span>
                     <span className="font-mono text-slate-600 dark:text-slate-400">{line.amount.toLocaleString()}</span>
                  </div>
               ))}
            </div>
            <div className="mt-3 pt-2 border-t border-slate-300 dark:border-slate-700 flex justify-between items-center font-bold text-slate-700 dark:text-slate-200">
               <span>Total Operating Expenses</span>
               <span className="font-mono">({totalOperatingExpense.toLocaleString()})</span>
            </div>
         </div>

         {/* NET PROFIT */}
         <div className="pt-4 border-t-4 border-slate-900 dark:border-white">
            <div className="flex justify-between items-center">
               <span className="text-xl font-extrabold text-slate-900 dark:text-white uppercase tracking-widest">Net Profit / (Loss)</span>
               <span className={`font-mono text-2xl font-extrabold border-b-4 border-double border-slate-800 dark:border-white ${netProfit < 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-white'}`}>
                  Rs. {netProfit.toLocaleString()}
               </span>
            </div>
         </div>

      </div>
   );
}

export default Reports;
