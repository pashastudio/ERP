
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
const KPICard = ({ title, amount, trend, onClick, icon: Icon, colorClass, bgClass, subtitle }: any) => {
  return (
    <div
      onClick={onClick}
      className="glass-panel rounded-2xl p-6 cursor-pointer hover:shadow-premium hover:-translate-y-1 transition-all duration-300 group relative overflow-hidden"
    >
      <div className={`absolute top-0 right-0 p-16 rounded-full opacity-5 group-hover:opacity-10 transition-opacity -mr-8 -mt-8 ${bgClass}`}></div>

      <div className="flex justify-between items-start mb-4 relative z-10">
        <div className={`p-3.5 rounded-xl ${bgClass} ${colorClass} shadow-sm group-hover:scale-110 transition-transform duration-300`}>
          <Icon size={24} strokeWidth={2.5} />
        </div>
        <div className={`flex items-center text-xs font-bold px-2.5 py-1 rounded-full border ${trend === 'up' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
            trend === 'down' ? 'bg-rose-50 text-rose-600 border-rose-100' : 'bg-slate-50 text-slate-600 border-slate-100'
          }`}>
          {trend === 'up' ? <ArrowUpRight size={14} className="mr-1" /> :
            trend === 'down' ? <ArrowDownRight size={14} className="mr-1" /> : null}
          {trend === 'up' ? '+8.2%' : trend === 'down' ? '-2.4%' : '0%'}
        </div>
      </div>
      <div className="relative z-10">
        <p className="text-slate-500 text-sm font-semibold tracking-wide uppercase mb-1">{title}</p>
        <h3 className="text-3xl font-heading font-extrabold text-slate-800 tracking-tight group-hover:text-blue-600 transition-colors">
          Rs. {amount.toLocaleString(undefined, { minimumFractionDigits: 0 })}
        </h3>
        {subtitle && <p className="text-xs text-slate-400 mt-2 font-medium">{subtitle}</p>}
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
    cashPosition: [] as { name: string, value: number }[]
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
          cashPosition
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

  const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#6366f1', '#14b8a6'];

  const totalReceivableAmount = stats.receivables.reduce((acc, curr) => acc + curr.amount, 0);
  const totalPayableAmount = stats.payables.reduce((acc, curr) => acc + curr.amount, 0);
  const totalVolume = stats.topCustomers.reduce((acc, curr) => acc + curr.value, 0);

  return (
    <div className="space-y-8 pb-12">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end pb-4 border-b border-slate-200/60 gap-4">
        <div className="flex items-center gap-4">
          {company.logoUrl ? (
            <img
              src={company.logoUrl}
              alt="Logo"
              className="h-10 md:h-12 w-auto object-contain drop-shadow-sm"
              onError={(e: any) => e.target.style.display = 'none'}
            />
          ) : (
            <div className="h-10 w-10 md:h-12 md:w-12 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg">
              <Briefcase size={20} />
            </div>
          )}
          <div>
            <h1 className="text-xl md:text-3xl font-heading font-extrabold text-slate-800 tracking-tight">Executive Dashboard</h1>
            <p className="text-[10px] md:text-sm text-slate-500 font-medium mt-0.5 md:mt-1">Financial overview & real-time analytics</p>
          </div>
        </div>
        <div className="flex w-full md:w-auto bg-white rounded-lg p-1 shadow-sm border border-slate-200 overflow-x-auto">
          {['Today', 'This Month', 'Last Quarter', 'YTD'].map((t) => (
            <button
              key={t}
              onClick={() => setActiveFilter(t)}
              className={`flex-1 md:flex-none px-3 md:px-4 py-1.5 text-[10px] md:text-xs font-bold rounded-md transition-all whitespace-nowrap ${activeFilter === t
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'text-slate-500 hover:bg-slate-50'
                }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard
          title="Revenue" amount={stats.revenue} trend="up" onClick={() => onNavigate('SALES')}
          icon={TrendingUp} colorClass="text-emerald-600" bgClass="bg-emerald-100"
          subtitle={activeFilter}
        />
        <KPICard
          title="Op. Expenses" amount={stats.operatingExpense} trend="down" onClick={() => onNavigate('REPORTS')}
          icon={TrendingDown} colorClass="text-rose-600" bgClass="bg-rose-100" subtitle={`Excl. COGS (${activeFilter})`}
        />
        <KPICard
          title="Net Profit" amount={stats.profit} trend={stats.profit >= 0 ? "up" : "down"} onClick={() => onNavigate('REPORTS')}
          icon={DollarSign} colorClass="text-blue-600" bgClass="bg-blue-100" subtitle={`After COGS (${activeFilter})`}
        />
        <KPICard
          title="Owner Capital" amount={stats.capital} trend="neutral" onClick={() => onNavigate('ACCOUNTING')}
          icon={Briefcase} colorClass="text-indigo-600" bgClass="bg-indigo-100" subtitle="Total Equity"
        />
      </div>

      {/* CHARTS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* TOP CUSTOMERS (DONUT CHART) */}
        <div className="glass-panel rounded-2xl p-6 shadow-sm flex flex-col min-h-[500px]">
          <div className="w-full flex justify-between items-center mb-6 border-b border-slate-100 pb-2">
            <h3 className="text-lg font-bold text-slate-800 flex items-center">
              <Users className="mr-2 text-blue-500" size={20} />
              Top Customers
            </h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-2 py-1 rounded">By Sales ({activeFilter})</span>
          </div>

          <div style={{ width: '100%', height: '350px' }} className="bg-white rounded-xl relative">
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
        <div className="glass-panel rounded-2xl p-6 shadow-sm flex flex-col min-h-[500px]">
          <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-2">
            <h3 className="text-lg font-bold text-slate-800 flex items-center">
              <Wallet className="mr-2 text-emerald-500" size={20} />
              Cash & Bank Position
            </h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-2 py-1 rounded">Current Balance</span>
          </div>
          <div style={{ width: '100%', height: '350px' }} className="bg-white rounded-xl relative">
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
                  colors: ['#10b981', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899'],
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
        <div className="glass-panel rounded-2xl p-6 shadow-sm flex flex-col min-h-[500px]">
          <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-2">
            <h3 className="text-lg font-bold text-slate-800 flex items-center">
              <Briefcase className="mr-2 text-indigo-500" size={20} />
              Top Selling Items
            </h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-2 py-1 rounded">By Quantity ({activeFilter})</span>
          </div>
          <div style={{ width: '100%', height: '350px' }} className="bg-white rounded-xl relative">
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 cursor-pointer hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group relative overflow-hidden"
  >
    <div className={`absolute -right-12 -top-12 w-48 h-48 bg-${color}-50 rounded-full opacity-50 group-hover:scale-110 transition-transform`}></div>
    <div className="relative z-10 flex flex-col h-full justify-between">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-slate-800 text-lg flex items-center">
          <div className={`w-3 h-8 bg-${color}-500 rounded-full mr-3 shadow-${color}`}></div> {title}
        </h3>
        <div className={`p-2 rounded-full bg-${color}-100 text-${color}-600`}>
          <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
      <div>
        <p className="text-slate-400 text-sm font-bold uppercase tracking-wider mb-1">Total Outstanding</p>
        <div className={`text-4xl font-extrabold text-${color}-600 tracking-tight`}>
          Rs. {amount.toLocaleString()}
        </div>
      </div>
      <div className="mt-6 pt-6 border-t border-slate-100 flex items-center text-slate-500 font-medium text-sm group-hover:text-blue-600 transition-colors">
        {label} <ChevronRight size={16} className="ml-1" />
      </div>
    </div>
  </div>
);
