
import React, { useEffect, useState } from 'react';
import {
  TrendingUp, TrendingDown, DollarSign, Briefcase,
  ArrowUpRight, ArrowDownRight, ChevronRight, Wallet, Users, ArrowRight
} from 'lucide-react';
import Chart from 'react-apexcharts';
import {
  getInvoices, getAccountBalance, getPartners, getAccounts, getPartnerBalance, getCompanyProfile, getLedgerEntries
} from '../services/erpService';

import { ModuleType } from '../types';

interface DashboardProps {
  onNavigate: (page: ModuleType, params?: any) => void;
}

// PREMIUM GLASS CARD COMPONENT
const KPICard = ({ title, amount, trendValue, onClick, icon: Icon, colorClass, bgClass, subtitle }: any) => {
  const isUp = trendValue > 0;
  const isDown = trendValue < 0;
  const trend = isUp ? 'up' : isDown ? 'down' : 'neutral';

  return (
    <div
      onClick={onClick}
      className={`erp-card p-4 md:p-6 cursor-pointer flex flex-col justify-between group overflow-hidden relative ${bgClass} bg-opacity-5 hover:bg-opacity-10`}
    >
      <div className={`absolute top-0 right-0 p-12 md:p-16 rounded-full opacity-5 group-hover:opacity-10 transition-opacity -mr-6 -mt-6 ${bgClass}`}></div>

      <div className="flex justify-between items-start mb-4 md:mb-5 relative z-10">
        <div className={`p-2.5 md:p-3.5 rounded-2xl ${bgClass} ${colorClass} shadow-sm group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300`}>
          <Icon className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
        </div>
        <div className={`flex items-center text-[9px] md:text-xs font-bold px-2 py-1 md:px-2.5 md:py-1 rounded-xl border ${
          trend === 'up' ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' :
          trend === 'down' ? 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800' :
          'bg-slate-100 text-black border-slate-200 dark:bg-slate-800 dark:text-white dark:border-slate-700'
        }`}>
          {trend === 'up' ? <ArrowUpRight size={12} className="mr-0.5" /> :
            trend === 'down' ? <ArrowDownRight size={12} className="mr-0.5" /> : null}
          {trendValue === 0 ? '0%' : `${isUp ? '+' : ''}${trendValue.toFixed(1)}%`}
        </div>
      </div>
      <div className="relative z-10 mt-auto">
        <p className="text-black dark:text-slate-400 text-[10px] md:text-sm font-bold tracking-wider uppercase mb-0.5">{title}</p>
        <h3 className={`text-xl md:text-3xl font-heading font-extrabold tracking-tight group-hover:text-primary transition-colors truncate ${amount > 0 ? 'amount-positive' : amount < 0 ? 'amount-negative' : 'amount-zero'}`}>
          PKR {amount > 1000000 ? (amount / 1000000).toFixed(1) + 'M' : amount > 1000 ? (amount / 1000).toFixed(1) + 'k' : amount.toLocaleString()}
        </h3>
        {subtitle && <p className="text-[9px] md:text-xs text-black/70 dark:text-slate-500 mt-1 md:mt-2 font-medium truncate">{subtitle}</p>}
      </div>
    </div>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const company = getCompanyProfile();
  const [isDarkMode, setIsDarkMode] = useState(document.documentElement.classList.contains('dark'));
  const [activeFilter, setActiveFilter] = useState('This Month');
  const [stats, setStats] = useState({
    revenue: 0,
    operatingExpense: 0,
    cogs: 0,
    profit: 0,
    capital: 0,
    receivables: [] as { name: string, amount: number }[],
    payables: [] as { name: string, amount: number }[],
    topCustomers: [] as any[],
    topItems: [] as any[],
    cashPosition: [] as { name: string, value: number }[],
    trends: {
      revenue: 0,
      expense: 0,
      profit: 0
    }
  });

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDarkMode(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const loadStats = () => {
      try {
        // 1. DATE RANGE LOGIC
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        let startDate = today;
        let endDate = today;

        if (activeFilter === 'Today') {
          startDate = today;
          endDate = today;
        } else if (activeFilter === 'This Month') {
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          startDate = start.toISOString().split('T')[0];
        } else if (activeFilter === 'Last Quarter') {
          // Changed to "Last 3 Months" rolling window as per user request
          const start = new Date(now);
          start.setMonth(now.getMonth() - 3);
          startDate = start.toISOString().split('T')[0];
          endDate = today;
        } else if (activeFilter === 'YTD') {
          const start = new Date(now.getFullYear(), 0, 1);
          startDate = start.toISOString().split('T')[0];
        }

        // 2. FETCH & FILTER DATA
        const allLedger = getLedgerEntries();
        const allInvoices = getInvoices();
        const allAccounts = getAccounts();

        // Filter Entries for P&L (Revenue, Expense, Profit)
        const periodEntries = allLedger.filter(e => e.date >= startDate && e.date <= endDate);

        // Revenue (4000)
        const revenueEntries = periodEntries.filter(e => e.accountId === '4000');
        const totalRevenue = revenueEntries.reduce((sum, e) => sum + (e.credit - e.debit), 0);

        // COGS (5000)
        const cogsEntries = periodEntries.filter(e => e.accountId === '5000');
        const totalCogs = cogsEntries.reduce((sum, e) => sum + (e.debit - e.credit), 0);

        // Operating Expenses (All EXPENSE types excluding 5000)
        const expenseAccountIds = allAccounts
          .filter(a => a.type === 'EXPENSE' && a.id !== '5000')
          .map(a => a.id);
        const expenseEntries = periodEntries.filter(e => expenseAccountIds.includes(e.accountId));
        const totalOpExpense = expenseEntries.reduce((sum, e) => sum + (e.debit - e.credit), 0);

        const profit = totalRevenue - (totalCogs + totalOpExpense);

        // Capital (Position - Total)
        const capital = getAccountBalance('3000') + getAccountBalance('3100');

        // Receivables/Payables (Position - Total)
        const allPartners = getPartners();
        const receivablesList: { name: string, amount: number }[] = [];
        const payablesList: { name: string, amount: number }[] = [];

        allPartners.forEach(p => {
          const balance = getPartnerBalance(p.id);
          if (p.type === 'CUSTOMER' && balance > 0) receivablesList.push({ name: p.name, amount: balance });
          else if (p.type === 'SUPPLIER' && balance > 0) payablesList.push({ name: p.name, amount: balance });
        });

        // 3. TOP CUSTOMERS (Filtered by Period)
        const periodInvoices = allInvoices.filter(inv => inv.type === 'SALES' && inv.date >= startDate && inv.date <= endDate);
        const custMap = new Map<string, { name: string, value: number, id: string }>();

        periodInvoices.forEach(inv => {
          const pid = inv.partnerId;
          const current = custMap.get(pid) || { name: inv.partnerName || 'Unknown', value: 0, id: pid };
          current.value += inv.grandTotal;
          custMap.set(pid, current);
        });

        const topCustomers = Array.from(custMap.values())
          .sort((a, b) => b.value - a.value)
          .slice(0, 10);

        // 4. TOP ITEMS (Filtered by Period)
        const itemMap = new Map<string, { name: string, quantity: number, id: string }>();

        periodInvoices.forEach(inv => {
          inv.items.forEach(item => {
            const current = itemMap.get(item.productId) || { name: item.productName, quantity: 0, id: item.productId };
            current.quantity += item.quantity;
            itemMap.set(item.productId, current);
          });
        });

        const topItems = Array.from(itemMap.values())
          .sort((a, b) => b.quantity - a.quantity)
          .slice(0, 10);

        // 5. CASH POSITION (Position - Total)
        const cashInHand = getAccountBalance('1001');
        const bankAccts = allAccounts.filter(a => a.isBank);

        const cashPosition = [
          { name: 'Cash in Hand', value: cashInHand },
          ...bankAccts.map(a => ({ name: a.name, value: getAccountBalance(a.id) }))
        ].filter(i => i.value > 0);

        // Calculate Trends (Period over Period)
        const startObj = new Date(startDate);
        const endObj = new Date(endDate);
        const diffDays = Math.ceil((endObj.getTime() - startObj.getTime()) / (1000 * 60 * 60 * 24)) || 30;
        const prevStart = new Date(startObj);
        prevStart.setDate(startObj.getDate() - diffDays);
        const pDate = prevStart.toISOString().split('T')[0];
        
        const prevEntries = allLedger.filter(e => e.date >= pDate && e.date < startDate);
        const pRev = prevEntries.filter(e => e.accountId === '4000').reduce((sum, e) => sum + (e.credit - e.debit), 0);
        const pExp = prevEntries.filter(e => expenseAccountIds.includes(e.accountId)).reduce((sum, e) => sum + (e.debit - e.credit), 0);
        const pProf = pRev - pExp;

        const calcTrend = (curr: number, prev: number) => {
          if (prev <= 0) return curr > 0 ? 100 : 0;
          return ((curr - prev) / prev) * 100;
        };

        setStats({
          revenue: totalRevenue,
          operatingExpense: totalOpExpense,
          cogs: totalCogs,
          profit,
          capital,
          receivables: receivablesList.sort((a, b) => b.amount - a.amount),
          payables: payablesList.sort((a, b) => b.amount - a.amount),
          topCustomers,
          topItems,
          cashPosition,
          trends: {
            revenue: calcTrend(totalRevenue, pRev),
            expense: calcTrend(totalOpExpense, pExp),
            profit: calcTrend(profit, pProf)
          }
        });
      } catch (err) {
        console.error("Error in Dashboard stats preparation:", err);
      }
    };

    loadStats();
    window.addEventListener('erp-data-updated', loadStats);
    return () => {
      window.removeEventListener('erp-data-updated', loadStats);
    };
  }, [activeFilter]);

  const COLORS = ['#9146ff', '#a855f7', '#c084fc', '#d8b4fe', '#7c3aed', '#6d28d9', '#a78bfa', '#8b5cf6'];

  const totalReceivableAmount = stats.receivables.reduce((acc, curr) => acc + curr.amount, 0);
  const totalPayableAmount = stats.payables.reduce((acc, curr) => acc + curr.amount, 0);
  const totalVolume = stats.topCustomers.reduce((acc, curr) => acc + curr.value, 0);

  return (
    <div className="space-y-8 pb-12">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center pb-8 border-b border-slate-200/60 gap-6">
        <div className="flex items-center gap-5">
          {company.logoUrl ? (
            <div className="relative group">
              <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
              <img
                src={company.logoUrl}
                alt="Logo"
                className="h-12 md:h-16 w-auto object-contain drop-shadow-md relative z-10 hover:scale-105 transition-transform duration-500"
                onError={(e: any) => e.target.style.display = 'none'}
              />
            </div>
          ) : (
            <div className="h-12 w-12 md:h-16 md:w-16 bg-[#9146ff] rounded-full flex items-center justify-center text-white shadow-2xl shadow-[#9146ff]/20 relative group overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <Briefcase size={28} strokeWidth={2.5} className="relative z-10" />
            </div>
          )}
          <div>
            <h1 className="text-2xl md:text-4xl font-heading font-black text-slate-900 tracking-tight leading-none">Executive Dashboard</h1>
            <p className="text-[10px] md:text-sm text-slate-500 font-bold uppercase tracking-[0.2em] mt-1.5 opacity-70">Asset Intelligence Hub &bull; Live Network</p>
          </div>
        </div>
        
        <div className="flex w-full lg:w-auto bg-slate-100/80 dark:bg-[#222]/80 backdrop-blur-md p-1 rounded-[1.5rem] border border-slate-200 dark:border-neutral-800 shadow-inner shrink-0 mt-2 lg:mt-0 overflow-hidden">
          <div className="flex w-full md:w-auto gap-0.5 overflow-x-auto hide-scrollbar">
            {['Today', 'This Month', 'Last Quarter', 'YTD'].map((t) => (
              <button
                key={t}
                onClick={() => setActiveFilter(t)}
                className={`flex-1 md:flex-none px-3 md:px-6 py-2.5 rounded-[1.25rem] text-[9px] md:text-xs font-black uppercase tracking-wider transition-all duration-500 active:scale-95 flex items-center justify-center text-center whitespace-nowrap shrink-0 ${activeFilter === t
                  ? 'bg-[#9146ff] !text-white shadow-lg shadow-[#9146ff]/30'
                  : 'text-slate-400 hover:text-slate-900 hover:bg-white/40 dark:hover:text-white'
                  }`}
              >
                <span>{t}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        <KPICard
          title="Revenue" amount={stats.revenue} trendValue={stats.trends.revenue} onClick={() => onNavigate('SALES')}
          icon={TrendingUp} colorClass="text-emerald-600" bgClass="bg-emerald-100"
          subtitle={activeFilter}
        />
        <KPICard
          title="Op. Expenses" amount={stats.operatingExpense} trendValue={stats.trends.expense} onClick={() => onNavigate('REPORTS')}
          icon={TrendingDown} colorClass="text-rose-600" bgClass="bg-rose-100" subtitle={`Excl. COGS (${activeFilter})`}
        />
        <KPICard
          title="Net Profit" amount={stats.profit} trendValue={stats.trends.profit} onClick={() => onNavigate('REPORTS')}
          icon={DollarSign} colorClass="text-black" bgClass="bg-purple-100" subtitle={`After COGS (${activeFilter})`}
        />
        <KPICard
          title="Owner Capital" amount={stats.capital} trendValue={0} onClick={() => onNavigate('ACCOUNTING')}
          icon={Briefcase} colorClass="text-black" bgClass="bg-indigo-100" subtitle="Total Equity"
        />
      </div>

      {/* CHARTS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* TOP CUSTOMERS (DONUT CHART) */}
        <div className="erp-card p-5 md:p-6 flex flex-col min-h-[400px] md:min-h-[500px]">
          <div className="w-full flex justify-between items-center mb-6 border-b border-slate-100 pb-2">
            <h3 className="text-sm md:text-lg font-bold text-slate-800 dark:text-white flex items-center">
              <Users className="mr-2 text-[#9146ff]" size={20} />
              Top Customers
            </h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">By Sales ({activeFilter})</span>
          </div>

          <div style={{ width: '100%', height: '350px' }} className="bg-white dark:bg-[#1a1a1a] rounded-xl relative">
            {stats.topCustomers.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center">
                <Users size={48} className="text-slate-200 mb-2" />
                <h2 className="text-xl font-bold text-slate-300 italic uppercase tracking-widest">No Sales Data</h2>
                <p className="text-xs text-slate-400 mt-1">for {activeFilter}</p>
              </div>
            ) : (
              <Chart
                options={{
                  chart: {
                    type: 'donut',
                    fontFamily: 'inherit',
                    events: {
                      dataPointSelection: (event, chartContext, config) => {
                        const customer = stats.topCustomers[config.dataPointIndex];
                        if (customer && customer.id) {
                          onNavigate('SALES', { tab: 'LEDGER', entityId: customer.id });
                        }
                      }
                    }
                  },
                  theme: {
                    mode: isDarkMode ? 'dark' : 'light'
                  },
                  labels: stats.topCustomers.map(c => c.name),
                  colors: COLORS,
                  legend: {
                    position: 'bottom',
                    horizontalAlign: 'center',
                  },
                  plotOptions: {
                    pie: {
                      donut: {
                        size: '65%',
                        labels: {
                          show: true,
                          total: {
                            show: true,
                            label: 'Total',
                            fontSize: '12px',
                            formatter: () => `Rs. ${totalVolume.toLocaleString()}`
                          }
                        }
                      }
                    }
                  },
                  tooltip: {
                    y: {
                      formatter: (val) => `Rs. ${val.toLocaleString()}`
                    }
                  },
                  dataLabels: { enabled: false }
                }}
                series={stats.topCustomers.map(c => c.value)}
                type="donut"
                width="100%"
                height="100%"
              />
            )}
          </div>
        </div>

        {/* CASH & BANK POSITION (POLAR AREA CHART) */}
        <div className="erp-card p-5 md:p-6 flex flex-col min-h-[400px] md:min-h-[500px]">
          <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-2">
            <h3 className="text-sm md:text-lg font-bold text-slate-800 dark:text-white flex items-center">
              <Wallet className="mr-2 text-[#9146ff]" size={20} />
              Cash Position
            </h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">Current Balance</span>
          </div>
          <div style={{ width: '100%', height: '350px' }} className="bg-white dark:bg-[#1a1a1a] rounded-xl relative">
            {stats.cashPosition.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center">
                <Wallet size={48} className="text-slate-200 mb-2" />
                <h2 className="text-xl font-bold text-slate-300 italic uppercase tracking-widest">No Cash Data</h2>
              </div>
            ) : (
              <Chart
                options={{
                  chart: {
                    type: 'polarArea',
                    fontFamily: 'inherit',
                    events: {
                      dataPointSelection: (event, chartContext, config) => {
                        const account = stats.cashPosition[config.dataPointIndex];
                        if (account && account.name) {
                          // Find the account ID by name since we only have names in the chart
                          const accounts = getAccounts();
                          const fullAccount = accounts.find(a => a.name === account.name);
                          if (fullAccount) {
                            onNavigate('ACCOUNTING', { tab: 'LEDGER', entityId: fullAccount.id });
                          }
                        }
                      }
                    }
                  },
                  theme: {
                    mode: isDarkMode ? 'dark' : 'light',
                    monochrome: {
                      enabled: false,
                      shadeTo: 'light',
                      shadeIntensity: 0.6
                    }
                  },
                  colors: ['#9146ff', '#a855f7', '#c084fc', '#d8b4fe', '#7c3aed'],
                  tooltip: {
                    y: {
                      formatter: (val) => `Rs. ${val.toLocaleString()}`
                    }
                  }
                }}
                series={stats.cashPosition.map(c => c.value)}
                type="polarArea"
                width="100%"
                height="100%"
              />
            )}
          </div>
        </div>

        {/* TOP SELLING ITEMS (COLUMN CHART) */}
        <div className="erp-card p-5 md:p-6 flex flex-col min-h-[400px] md:min-h-[500px]">
          <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-2">
            <h3 className="text-sm md:text-lg font-bold text-slate-800 dark:text-white flex items-center">
              <Briefcase className="mr-2 text-[#9146ff]" size={20} />
              Top Items
            </h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">By Quantity ({activeFilter})</span>
          </div>
          <div style={{ width: '100%', height: '350px' }} className="bg-white dark:bg-[#1a1a1a] rounded-xl relative">
            {stats.topItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center">
                <Briefcase size={48} className="text-slate-200 mb-2" />
                <h2 className="text-xl font-bold text-slate-300 italic uppercase tracking-widest">No Item Data</h2>
                <p className="text-xs text-slate-400 mt-1">for {activeFilter}</p>
              </div>
            ) : (
              <Chart
                options={{
                  chart: {
                    type: 'bar',
                    height: 350,
                    toolbar: { show: false },
                    fontFamily: 'inherit',
                    events: {
                      dataPointSelection: (event, chartContext, config) => {
                        const item = stats.topItems[config.dataPointIndex];
                        if (item && item.id) {
                          onNavigate('INVENTORY', { tab: 'LEDGER', entityId: item.id });
                        }
                      }
                    }
                  },
                  theme: {
                    mode: isDarkMode ? 'dark' : 'light'
                  },
                  plotOptions: {
                    bar: {
                      borderRadius: 8,
                      dataLabels: {
                        position: 'top', // top, center, bottom
                      },
                      columnWidth: '55%',
                      distributed: true,
                    }
                  },
                  dataLabels: {
                    enabled: true,
                    formatter: function (val) {
                      return val.toString();
                    },
                    offsetY: -20,
                    style: {
                      fontSize: '12px',
                      colors: [isDarkMode ? "#cbd5e1" : "#304758"],
                      fontWeight: 'bold'
                    }
                  },
                  colors: COLORS,
                  xaxis: {
                    categories: stats.topItems.map(item => item.name.length > 12 ? item.name.substring(0, 10) + '...' : item.name),
                    position: 'bottom',
                    axisBorder: { show: false },
                    axisTicks: { show: false },
                    tooltip: { enabled: true },
                    labels: {
                      style: {
                        colors: isDarkMode ? "#94a3b8" : "#64748b"
                      }
                    }
                  },
                  yaxis: {
                    axisBorder: { show: false },
                    axisTicks: { show: false },
                    labels: {
                      show: true,
                      style: {
                        colors: isDarkMode ? "#94a3b8" : "#64748b"
                      }
                    }
                  },
                  grid: {
                    borderColor: isDarkMode ? '#334155' : '#f1f5f9',
                  },
                  tooltip: {
                    y: {
                      formatter: (val) => `${val} units`
                    }
                  },
                  legend: { show: false }
                }}
                series={[{
                  name: 'Quantity Sold',
                  data: stats.topItems.map(item => item.quantity)
                }]}
                type="bar"
                width="100%"
                height="100%"
              />
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-2 gap-3 md:gap-8">
        <SummaryPanel
          title="Receivables (In)"
          amount={totalReceivableAmount}
          color="emerald"
          onClick={() => onNavigate('SALES', { tab: 'PARTNERS' })}
          label="View All Customers"
        />
        <SummaryPanel
          title="Payables (Out)"
          amount={totalPayableAmount}
          color="rose"
          onClick={() => onNavigate('PURCHASE', { tab: 'PARTNERS' })}
          label="View All Suppliers"
        />
      </div>

    </div>
  );
};

const SummaryPanel = ({ title, amount, color, onClick, label }: any) => (
  <div
    onClick={onClick}
    className="erp-card p-4 md:p-8 cursor-pointer group relative overflow-hidden flex flex-col justify-between"
  >
    <div className={`absolute -right-6 md:-right-12 -top-6 md:-top-12 w-32 h-32 md:w-48 md:h-48 bg-${color}-500/10 rounded-full opacity-30 group-hover:scale-125 transition-transform duration-500 blur-2xl`}></div>
    <div className="relative z-10 flex flex-col h-full justify-between">
      <div className="flex justify-between items-center mb-4 md:mb-6">
        <h3 className="font-bold text-slate-800 dark:text-white text-xs md:text-lg flex items-center shrink-0">
          <div className={`w-2 md:w-3 h-6 md:h-8 bg-${color}-500 rounded-full mr-1.5 md:mr-3 shadow-lg`}></div> {title}
        </h3>
        <div className={`hidden md:block p-2 rounded-full bg-${color}-50 dark:bg-${color}-900/20 text-${color}-600 dark:text-${color}-400 group-hover:scale-110 transition-transform`}>
          <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
      <div>
        <p className="text-slate-400 dark:text-slate-500 text-[9px] md:text-sm font-bold uppercase tracking-wider mb-0.5 md:mb-1">Total Outstanding</p>
        <div className={`text-xl md:text-4xl font-extrabold text-${color}-600 dark:text-${color}-400 tracking-tight truncate`}>
          PKR {amount > 1000000 ? (amount / 1000000).toFixed(2) + 'M' : amount > 1000 ? (amount / 1000).toFixed(1) + 'k' : amount.toLocaleString()}
        </div>
      </div>
      <div className="mt-4 md:mt-6 pt-3 md:pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-slate-500 dark:text-slate-400 font-medium text-[9px] md:text-sm group-hover:text-primary transition-colors">
        <span className="truncate">{label}</span>
        <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform shrink-0 hidden md:block" />
      </div>
    </div>
  </div>
);
