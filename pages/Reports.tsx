
import React, { useState, useEffect } from 'react';
import { getBalanceSheet, getCompanyProfile, getAccounts, getAccountBalance, reconcileInventory, analyzeAccountingErrors, forceSyncDataToSQL, getDBStatus, getLedgerEntries } from '../services/erpService';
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
   ArrowLeft,
   LayoutDashboard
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
      if (!window.confirm("This will scan the entire ERP for accounting discrepancies (like stock vs ledger mismatches). Proceed with Audit?")) return;

      setIsFixing(true);
      try {
         const results = await analyzeAccountingErrors();
         setFixResults({ fixed: results.found, details: results.details });
         if (results.found > 0) {
            showNotification(`Found ${results.found} accounting discrepancies. Please review and fix manually.`, "INFO");
         } else {
            showNotification("No accounting errors found. Your system is healthy!", "SUCCESS");
         }
      } catch (error: any) {
         showNotification("Audit failed: " + error.message, "ERROR");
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
              head: [['Account Name', 'Code', 'Amount']], 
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
              head: [['Account Name', 'Code', 'Amount']], 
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
                                const fixRes = await analyzeAccountingErrors();
                                const invDiff = await reconcileInventory();
                                const syncRes = await forceSyncDataToSQL();
                                
                                let details = fixRes.found > 0 ? [...fixRes.details] : ["No internal ledger errors found"];
                                if (Math.abs(invDiff) > 0.01) {
                                   details.push(`Inventory Mismatch: Total Stock Value vs Ledger is off by Rs. ${invDiff.toLocaleString()}`);
                                } else {
                                   details.push("Inventory valuation matches ledger perfectly.");
                                }
                                details.push(`Database Synced: ${syncRes.ledger} Ledger Entries`);
                                
                                setFixResults({ fixed: fixRes.found + (Math.abs(invDiff) > 0.01 ? 1 : 0), details: details });
                                showNotification("System Audit & SQL Sync Complete!", "SUCCESS");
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
                           {fixResults.fixed > 0 ? `${fixResults.fixed} Discrepancies Found` : 'System is Healthy'}
                        </h4>
                        <p className="text-sm text-slate-500 mt-1">
                           {fixResults.fixed > 0 ? 'The following issues were identified (Manual entry required):' : 'No errors found in stock or ledger valuation.'}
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
                        <ProfessionalBalanceSheet 
                           data={balanceSheet} 
                           onRepair={async () => {
                              setIsFixing(true);
                              try {
                                 const fixRes = await analyzeAccountingErrors();
                                 const invDiff = await reconcileInventory();
                                 const syncRes = await forceSyncDataToSQL();
                                 let details = fixRes.found > 0 ? [...fixRes.details] : ["No internal ledger errors found"];
                                 if (Math.abs(invDiff) > 0.01) details.push(`Inventory Mismatch: Rs. ${invDiff.toLocaleString()}`);
                                 details.push(`Database Synced: ${syncRes.ledger} Ledger Entries`);
                                 setFixResults({ fixed: fixRes.found + (Math.abs(invDiff) > 0.01 ? 1 : 0), details });
                              } catch (e: any) {
                                 showNotification("Audit Failed: " + e.message, "ERROR");
                              } finally {
                                 setIsFixing(false);
                              }
                           }} 
                        />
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
// 🏛️ PROFESSIONAL BALANCE SHEET (MOBILE-FIRST)
// ==========================================
const ProfessionalBalanceSheet = ({ data, onRepair }: { data: any, onRepair: () => void }) => {
   const displayTotalAssets = data.totalAssets || 0;
   const displayTotalLiabilities = data.totalLiabilities || 0;
   const displayTotalEquity = data.totalEquity || 0;
   const totalClaimReceivable = data.totalClaimReceivable || 0;
   const totalClaimPayable = data.totalClaimPayable || 0;
   const difference = data.suspenseAmount || 0;

   const fmt = (n: number) => Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2 });

   // ── Reusable sub-components ──────────────────────────────────────

   const SectionCard = ({ children, color }: { children: React.ReactNode; color: string }) => (
      <div className={`rounded-2xl border p-4 md:p-6 ${color}`}>{children}</div>
   );

   const SectionTitle = ({ label, sub, icon }: { label: string; sub: string; icon: React.ReactNode }) => (
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-current/10">
         <div>
            <h4 className="text-sm md:text-base font-black uppercase tracking-widest">{label}</h4>
            <p className="text-[10px] font-bold opacity-60 uppercase tracking-wider mt-0.5">{sub}</p>
         </div>
         <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-current/10 shrink-0">{icon}</div>
      </div>
   );

   const Row = ({ name, amount, dim = false }: { name: string; amount: number; dim?: boolean }) => (
      <div className={`flex items-center justify-between py-2 border-b border-current/5 last:border-0 ${dim ? 'opacity-60' : ''}`}>
         <span className="text-xs md:text-sm font-semibold pr-4 leading-snug">{name}</span>
         <span className="font-mono font-bold text-sm md:text-base tabular-nums shrink-0">
            {amount < 0 ? `(${fmt(amount)})` : fmt(amount)}
         </span>
      </div>
   );

   const SubTotal = ({ label, amount, color }: { label: string; amount: number; color: string }) => (
      <div className={`flex items-center justify-between mt-3 pt-3 border-t-2 border-current/20`}>
         <span className="text-xs font-black uppercase tracking-widest opacity-80">{label}</span>
         <span className={`font-mono font-black text-base md:text-lg tabular-nums ${color}`}>{fmt(amount)}</span>
      </div>
   );

   const EmptyRow = ({ msg }: { msg: string }) => (
      <p className="text-xs italic opacity-50 text-center py-3">{msg}</p>
   );

   return (
      <div className="space-y-6 md:space-y-8 animate-in fade-in duration-500 pb-12">
         
         {/* --- TOP SUMMARY CARDS (Mobile Scrollable) --- */}
         <div className="flex overflow-x-auto pb-4 gap-4 no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-3">
            <div className="min-w-[280px] md:min-w-0 bg-emerald-600 text-white rounded-3xl p-6 shadow-xl shadow-emerald-500/20 relative overflow-hidden group">
               <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-700"></div>
               <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">Total Assets</p>
               <h3 className="text-2xl md:text-3xl font-black tabular-nums tracking-tighter">{fmt(displayTotalAssets)}</h3>
               <div className="mt-4 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center"><Scale size={14} /></div>
                  <span className="text-[10px] font-bold opacity-70 uppercase tracking-wider">Financial Position</span>
               </div>
            </div>

            <div className="min-w-[280px] md:min-w-0 bg-slate-900 dark:bg-white dark:text-slate-900 text-white rounded-3xl p-6 shadow-xl shadow-slate-900/20 relative overflow-hidden group">
               <div className="absolute -left-4 -bottom-4 w-24 h-24 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all duration-700"></div>
               <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">Liabilities + Equity</p>
               <h3 className="text-2xl md:text-3xl font-black tabular-nums tracking-tighter">{fmt(displayTotalLiabilities + displayTotalEquity)}</h3>
               <div className="mt-4 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-blue-500/20 flex items-center justify-center"><TrendingDown size={14} /></div>
                  <span className="text-[10px] font-bold opacity-70 uppercase tracking-wider">{Math.abs(difference) < 0.01 ? '✓ Balanced' : '⚠ Out of Balance'}</span>
               </div>
            </div>

            <div className={`min-w-[280px] md:min-w-0 rounded-3xl p-6 shadow-xl relative overflow-hidden group ${Math.abs(difference) < 0.01 ? 'bg-indigo-600' : 'bg-rose-600'} text-white`}>
               <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/10 rounded-full blur-2xl"></div>
               <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">Suspense / Diff</p>
               <h3 className="text-2xl md:text-3xl font-black tabular-nums tracking-tighter">{fmt(difference)}</h3>
               <div className="mt-4 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center"><Filter size={14} /></div>
                  <span className="text-[10px] font-bold opacity-70 uppercase tracking-wider">{Math.abs(difference) < 0.01 ? 'System Balanced' : 'Action Required'}</span>
               </div>
            </div>
         </div>

         {/* --- MAIN CONTENT GRID --- */}
         <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-10">
            
            {/* ASSETS COLUMN */}
            <div className="space-y-6">
               <div className="flex items-center justify-between px-2">
                  <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Assets Matrix</h3>
                  <div className="h-0.5 flex-1 bg-gradient-to-r from-emerald-500/20 to-transparent mx-4 hidden md:block"></div>
               </div>

               {/* Cash & Bank Group */}
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SectionCard color="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
                     <SectionTitle label="Cash & Bank" sub="Liquid Liquidity" icon={<Zap size={18} className="text-emerald-500" />} />
                     {[...(data.cashAccounts || []), ...(data.bankAccounts || [])].length > 0
                        ? [...(data.cashAccounts || []), ...(data.bankAccounts || [])].map((item: any, i: number) => <Row key={i} name={item.accountName} amount={item.amount} />)
                        : <EmptyRow msg="No cash balances" />
                     }
                  </SectionCard>

                  <SectionCard color="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
                     <SectionTitle label="Fixed Assets" sub="Non-Current" icon={<Layers size={18} className="text-teal-500" />} />
                     {data.assets.length > 0
                        ? data.assets.map((item: any, i: number) => <Row key={i} name={item.accountName} amount={item.amount} />)
                        : <EmptyRow msg="No fixed assets" />
                     }
                  </SectionCard>
               </div>

               {/* Claim Receivables - HIGHLIGHTED */}
               <div className="relative group">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-[2.5rem] blur opacity-10 group-hover:opacity-20 transition duration-1000"></div>
                  <div className="relative bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-900/50 rounded-[2rem] p-6 md:p-8 shadow-premium">
                     <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-4">
                           <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center text-blue-600">
                              <TrendingUp size={24} strokeWidth={2.5} />
                           </div>
                           <div>
                              <h4 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tighter">Claim Receivables</h4>
                              <p className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mt-0.5">Asset Side Claims</p>
                           </div>
                        </div>
                        <div className="text-right">
                           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Active</p>
                           <p className="text-xl font-mono font-black text-blue-600 tabular-nums leading-none">{fmt(totalClaimReceivable)}</p>
                        </div>
                     </div>
                     
                     <div className="space-y-1">
                        {data.claimReceivables?.length > 0
                           ? data.claimReceivables.map((item: any, i: number) => <Row key={i} name={item.accountName} amount={item.amount} />)
                           : <EmptyRow msg="No active claim receivables" />
                        }
                     </div>
                  </div>
               </div>
            </div>

            {/* LIABILITIES & EQUITY COLUMN */}
            <div className="space-y-6">
               <div className="flex items-center justify-between px-2">
                  <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Liabilities & Ownership</h3>
                  <div className="h-0.5 flex-1 bg-gradient-to-r from-amber-500/20 to-transparent mx-4 hidden md:block"></div>
               </div>

               <div className="grid grid-cols-1 gap-6">
                  {/* Standard Liabilities */}
                  <SectionCard color="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
                     <SectionTitle label="General Liabilities" sub="External Debt" icon={<TrendingDown size={18} className="text-amber-500" />} />
                     {data.liabilities.length > 0
                        ? data.liabilities.map((item: any, i: number) => <Row key={i} name={item.accountName} amount={item.amount} />)
                        : <EmptyRow msg="No liabilities" />
                     }
                     <SubTotal label="Sub-Total" amount={displayTotalLiabilities - totalClaimPayable} color="text-amber-600" />
                  </SectionCard>

                  {/* Claim Payables - HIGHLIGHTED */}
                  <div className="relative group">
                     <div className="absolute -inset-0.5 bg-gradient-to-r from-rose-600 to-orange-600 rounded-[2.5rem] blur opacity-10 group-hover:opacity-20 transition duration-1000"></div>
                     <div className="relative bg-white dark:bg-slate-900 border border-rose-100 dark:border-rose-900/50 rounded-[2rem] p-6 md:p-8 shadow-premium">
                        <div className="flex items-center justify-between mb-6">
                           <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-900/40 flex items-center justify-center text-rose-600">
                                 <TrendingDown size={24} strokeWidth={2.5} />
                              </div>
                              <div>
                                 <h4 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tighter">Claim Payables</h4>
                                 <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest mt-0.5">Liability Side Claims</p>
                              </div>
                           </div>
                           <div className="text-right">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Payable</p>
                              <p className="text-xl font-mono font-black text-rose-600 tabular-nums leading-none">{fmt(totalClaimPayable)}</p>
                           </div>
                        </div>
                        
                        <div className="space-y-1">
                           {data.claimPayables?.length > 0
                              ? data.claimPayables.map((item: any, i: number) => <Row key={i} name={item.accountName} amount={item.amount} />)
                              : <EmptyRow msg="No active claim payables" />
                           }
                        </div>
                     </div>
                  </div>

                  {/* Equity Section */}
                  <SectionCard color="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 shadow-inner">
                     <SectionTitle label="Equity Valuation" sub="Owner's Stake" icon={<Briefcase size={18} className="text-purple-500" />} />
                     {data.equity.length > 0
                        ? data.equity.map((item: any, i: number) => <Row key={i} name={item.accountName} amount={item.amount} dim={item.amount < 0} />)
                        : <EmptyRow msg="No equity recorded" />
                     }
                     <SubTotal label="Net Equity" amount={displayTotalEquity} color="text-purple-600" />
                  </SectionCard>
               </div>
            </div>
         </div>

         {/* --- WARNING FOR UNBALANCED --- */}
         {Math.abs(difference) >= 0.01 && (
            <div className="mt-8 p-6 bg-rose-50 dark:bg-rose-900/10 border-2 border-rose-200 dark:border-rose-900 rounded-[2rem] flex flex-col md:flex-row items-center justify-between gap-6 no-print">
               <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-rose-600 text-white flex items-center justify-center animate-pulse shadow-lg shadow-rose-500/40">
                     <Scale size={28} />
                  </div>
                  <div>
                     <h4 className="text-lg font-black text-rose-900 dark:text-rose-100 uppercase tracking-tighter">Balance Mismatch Detected</h4>
                     <p className="text-xs font-medium text-rose-700 dark:text-rose-400 max-w-md">Your accounting equation is not balanced by <span className="font-bold underline">{fmt(difference)}</span>. Please run a smart repair or check your recent journal entries.</p>
                  </div>
               </div>
               <div className="flex gap-3 w-full md:w-auto">
                  <button
                     onClick={() => {
                        if (window.confirm("Run Audit to find discrepancies?")) onRepair();
                     }}
                     className="flex-1 md:flex-none h-12 px-8 bg-rose-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-rose-500/20 hover:bg-rose-700 transition-all active:scale-95"
                  >
                     Smart Audit
                  </button>
               </div>
            </div>
         )}
      </div>
   );
};


   const RowItem = ({ name, amount, isNegative = false }: { name: string, amount: number, isNegative?: boolean }) => (
      <div className="flex items-center justify-between py-2 group hover:bg-slate-50/50 dark:hover:bg-slate-800/50 rounded-lg px-2 transition-colors -mx-2">
         <span className="font-semibold text-[13px] md:text-sm text-slate-700 dark:text-slate-300 relative pl-3 before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1.5 before:h-1.5 before:bg-slate-200 dark:before:bg-slate-700 before:rounded-full group-hover:before:bg-indigo-400 transition-all">{name}</span>
         <span className={`font-mono font-bold text-sm md:text-base tabular-nums ${isNegative ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
            {isNegative ? `(${Math.abs(amount).toLocaleString(undefined, { minimumFractionDigits: 2 })})` : amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
         </span>
      </div>
   );

   const SectionHeader = ({ title, type }: { title: string, type: 'asset'|'liab'|'equity'|'claim' }) => {
      const colors = {
         asset: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 ring-emerald-500/20',
         liab: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 ring-amber-500/20',
         equity: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 ring-purple-500/20',
         claim: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 ring-blue-500/20'
      };
      
      return (
         <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full ring-1 ring-inset ${colors[type]} mb-4`}>
            <div className="w-1.5 h-1.5 rounded-full bg-current opacity-60"></div>
            <h4 className="text-[10px] font-black uppercase tracking-widest">{title}</h4>
         </div>
      );
   };

   return (
      <div className="flex flex-col space-y-8 print:space-y-4">
         <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 xl:gap-12 print:grid-cols-2 print:gap-x-12 mt-6">

            {/* LEFT COLUMN: ASSETS */}
            <div className="flex flex-col h-full bg-slate-50/50 dark:bg-[#151515] rounded-3xl p-6 md:p-8 border border-slate-100 dark:border-slate-800 shadow-[inset_0_2px_20px_rgba(0,0,0,0.02)]">
               <div className="flex justify-between items-end mb-8 border-b-2 border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                     <h3 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 to-teal-500">Assets</h3>
                     <p className="text-[10px] md:text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">Resources Owned (Dr)</p>
                  </div>
                  <div className="h-10 w-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                     <Scale size={20} />
                  </div>
               </div>

               <div className="space-y-8 flex-1">

                  {/* Cash Section */}
                  {data.cashAccounts && data.cashAccounts.length > 0 && (
                     <div className="animate-in fade-in slide-in-from-left-2 duration-300">
                        <SectionHeader title="Liquid Assets: Cash" type="asset" />
                        <div className="space-y-1">
                           {data.cashAccounts.map((item: any, i: number) => (
                              <RowItem key={i} name={item.accountName} amount={item.amount} />
                           ))}
                        </div>
                     </div>
                  )}

                  {/* Bank Section */}
                  {data.bankAccounts && data.bankAccounts.length > 0 && (
                     <div className="animate-in fade-in slide-in-from-left-2 duration-500 backdrop-blur-sm">
                        <SectionHeader title="Liquid Assets: Bank" type="asset" />
                        <div className="space-y-1">
                           {data.bankAccounts.map((item: any, i: number) => (
                              <RowItem key={i} name={item.accountName} amount={item.amount} />
                           ))}
                        </div>
                     </div>
                  )}

                  {/* Other Assets */}
                  <div className="animate-in fade-in slide-in-from-left-2 duration-700">
                     <SectionHeader title="Fixed & Other Assets" type="asset" />
                     <div className="space-y-1">
                        {data.assets.filter((a: any) => a.accountId !== 'ar_claim_main').map((item: any, i: number) => (
                           <RowItem key={i} name={item.accountName} amount={item.amount} />
                        ))}
                     </div>
                  </div>

                  {/* Claim Receivables - Highlighted Card */}
                  <div className="animate-in fade-in slide-in-from-left-2 duration-1000 mt-6 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/10 p-5 rounded-2xl border border-blue-100 dark:border-blue-800/30 print:bg-transparent print:border-none print:p-0 shadow-sm relative overflow-hidden group">
                     {/* Decorative background element */}
                     <div className="absolute -right-6 -top-6 w-24 h-24 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-colors"></div>
                     
                     <div className="flex flex-col sm:flex-row sm:items-end justify-between py-1 mb-4 relative z-10 gap-2">
                        <span className="font-black text-blue-900 dark:text-blue-300 uppercase text-xs tracking-widest flex items-center gap-2">
                           <LayoutDashboard size={14} className="text-blue-500" /> Accounts Receivable
                        </span>
                        <span className="font-mono font-black text-blue-700 dark:text-blue-100 bg-white/80 dark:bg-slate-800/80 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-sm border border-blue-200/50 dark:border-blue-700/50">
                           {data.totalClaimReceivable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                     </div>
                     <div className="space-y-2 relative z-10">
                        {data.claimReceivables && data.claimReceivables.length > 0 ? (
                           data.claimReceivables.map((item: any, i: number) => (
                              <div key={i} className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 bg-white/50 dark:bg-slate-900/50 px-3 py-2 rounded-lg">
                                 <span className="font-semibold truncate pr-4">{item.accountName}</span>
                                 <span className="font-mono font-bold">{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                              </div>
                           ))
                        ) : (
                           <div className="text-[11px] text-slate-400 font-medium italic bg-white/50 dark:bg-slate-900/50 px-3 py-2 rounded-lg text-center">No active receivables</div>
                        )}
                     </div>
                  </div>
               </div>

               {/* ASSET TOTAL CHUNK */}
               <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 dark:border-slate-800 relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500"></div>
                  <span className="font-black text-slate-500 dark:text-slate-400 uppercase text-xs tracking-widest">Total Assets Position</span>
                  <div className="text-right flex flex-col items-end">
                     <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-2xl md:text-3xl tabular-nums leading-none tracking-tight">
                        {displayTotalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                     </span>
                     <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">Calculated Total</span>
                  </div>
               </div>
            </div>

            {/* RIGHT COLUMN: LIABILITIES & EQUITY */}
            <div className="flex flex-col h-full space-y-6 print:space-y-6">

               {/* LIABILITIES SECTION */}
               <div className="flex flex-col bg-slate-50/50 dark:bg-[#151515] rounded-3xl p-6 md:p-8 border border-slate-100 dark:border-slate-800 shadow-[inset_0_2px_20px_rgba(0,0,0,0.02)]">
                  <div className="flex justify-between items-end mb-8 border-b-2 border-slate-200 dark:border-slate-800 pb-4">
                     <div>
                        <h3 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-amber-600 to-orange-500">Liabilities</h3>
                        <p className="text-[10px] md:text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">External Obligations (Cr)</p>
                     </div>
                     <div className="h-10 w-10 rounded-2xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400">
                        <TrendingDown size={20} />
                     </div>
                  </div>

                  <div className="space-y-6 flex-1">
                     <div>
                        <SectionHeader title="Current & Long-Term Liabilities" type="liab" />
                        <div className="space-y-1">
                           {data.liabilities.filter((l: any) => l.accountId !== 'ap_claim_main').map((item: any, i: number) => (
                              <RowItem key={i} name={item.accountName} amount={item.amount} />
                           ))}
                        </div>
                     </div>

                     {/* Claim Payables Highlight */}
                     <div className="bg-gradient-to-br from-rose-50 to-orange-50 dark:from-rose-900/20 dark:to-orange-900/10 p-5 rounded-2xl border border-rose-100 dark:border-rose-800/30 print:bg-transparent print:border-none print:p-0 shadow-sm relative overflow-hidden">
                        <div className="absolute -left-6 -bottom-6 w-32 h-32 bg-rose-500/10 rounded-full blur-3xl"></div>
                        
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between py-1 mb-4 relative z-10 gap-2">
                           <span className="font-black text-rose-900 dark:text-rose-300 uppercase text-xs tracking-widest flex items-center gap-2">
                              <LayoutDashboard size={14} className="text-rose-500" /> Accounts Payable
                           </span>
                           <span className="font-mono font-black text-rose-700 dark:text-rose-100 bg-white/80 dark:bg-slate-800/80 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-sm border border-rose-200/50 dark:border-rose-700/50">
                              {data.totalClaimPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </span>
                        </div>
                        <div className="space-y-2 relative z-10">
                           {data.claimPayables && data.claimPayables.length > 0 ? (
                              data.claimPayables.map((item: any, i: number) => (
                                 <div key={i} className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 bg-white/50 dark:bg-slate-900/50 px-3 py-2 rounded-lg">
                                    <span className="font-semibold truncate pr-4">{item.accountName}</span>
                                    <span className="font-mono font-bold">{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                 </div>
                              ))
                           ) : (
                              <div className="text-[11px] text-slate-400 font-medium italic bg-white/50 dark:bg-slate-900/50 px-3 py-2 rounded-lg text-center">No active payables</div>
                           )}
                        </div>
                     </div>
                  </div>

                  <div className="mt-8 pt-4 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center text-xs font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                     <span>Total Liabilities</span>
                     <span className="font-mono font-black text-lg text-amber-600 dark:text-amber-500">{displayTotalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
               </div>

               {/* EQUITY SECTION */}
               <div className="flex flex-col bg-slate-50/50 dark:bg-[#151515] rounded-3xl p-6 md:p-8 border border-slate-100 dark:border-slate-800 shadow-[inset_0_2px_20px_rgba(0,0,0,0.02)]">
                  <div className="flex justify-between items-end mb-8 border-b-2 border-slate-200 dark:border-slate-800 pb-4">
                     <div>
                        <h3 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-indigo-500">Equity</h3>
                        <p className="text-[10px] md:text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">Ownership Interest</p>
                     </div>
                     <div className="h-10 w-10 rounded-2xl bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400">
                        <Layers size={20} />
                     </div>
                  </div>

                  <div className="space-y-1 pl-2 border-l-2 border-purple-100 dark:border-purple-900/50 pb-4 flex-1">
                     {data.equity.map((item: any, i: number) => (
                        <RowItem key={i} name={item.accountName} amount={item.amount} isNegative={item.amount < 0} />
                     ))}
                  </div>

                  <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center text-xs font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                     <span>Total Equity Valuation</span>
                     <span className="font-mono font-black text-lg text-purple-600 dark:text-purple-500">{displayTotalEquity.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
               </div>

               {/* L + E GRAND TOTAL */}
               <div className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-3xl p-6 flex flex-col sm:flex-row justify-between items-center gap-4 shadow-xl translate-y-2">
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                     <div className="w-2 h-12 bg-emerald-400 rounded-full hidden sm:block"></div>
                     <div className="flex flex-col">
                        <span className="font-black uppercase text-xs tracking-widest opacity-80">Combined Position</span>
                        <span className="font-semibold text-[15px] leading-tight">Liabilities + Equity</span>
                     </div>
                  </div>
                  <div className="text-right w-full sm:w-auto mt-2 sm:mt-0 pt-3 sm:pt-0 border-t border-slate-700 sm:border-0">
                     <span className="font-mono font-black text-3xl md:text-4xl tabular-nums leading-none tracking-tight block mb-1">
                        {/* If balanced with assets, show emerald, else show white/dark */}
                        <span className={Math.abs(difference) < 0.01 ? "text-emerald-400" : ""}>
                           {((displayTotalLiabilities + displayTotalEquity) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                     </span>
                     <span className="text-[9px] font-bold uppercase tracking-widest opacity-60 block">Target matches assets</span>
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
                     {difference.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
               </div>
               <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium leading-relaxed mb-3">
                  The accounting equation <span className="font-bold italic">Assets = Liabilities + Equity</span> is currently not balanced. This typically indicates unbalanced journal entries or missing opening adjustments.
               </p>
               <div className="flex gap-2">
                  <button
                     onClick={onRepair}
                     className="erp-button erp-button-outline text-[10px] px-4 py-2"
                  >
                     Analyze Errors
                  </button>
                  <button
                     onClick={onRepair}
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
                  {netProfit.toLocaleString()}
               </span>
            </div>
         </div>

      </div>
   );
}

export default Reports;
