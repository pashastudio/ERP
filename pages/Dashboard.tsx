import React, { useEffect, useState, useMemo } from 'react';
import {
  Battery, TrendingUp, TrendingDown, Scale, ShoppingCart, Briefcase,
  ArrowUpRight, ArrowDownRight, Users, Package, Zap, ChevronRight,
  BarChart3, Target, Layers
} from 'lucide-react';
import Chart from 'react-apexcharts';
import {
  getInvoices, getPartners, getCompanyProfile, getPartnerBalance, getAccountBalance
} from '../services/erpService';
import { Invoice, ModuleType } from '../types';

interface DashboardProps {
  onNavigate: (page: ModuleType, params?: any) => void;
}

const fmt   = (n: number) => n.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtD  = (n: number) => n.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtRs = (n: number) => `Rs. ${fmt(n)}`;
const fmtKg = (n: number) => `${fmtD(n)} kg`;

const FILTERS = ['Today', 'This Week', 'This Month', 'Last 3 Months', 'All Time'];
const COLORS  = ['#9146ff','#10b981','#f59e0b','#3b82f6','#ef4444','#8b5cf6','#06b6d4','#f97316'];

function getWeight(inv: Invoice): number {
  if (inv.totalWeight && inv.totalWeight > 0) return inv.totalWeight;
  return inv.items.reduce((s, it) => {
    if (it.totalWeight && it.totalWeight > 0) return s + it.totalWeight;
    if (it.itemWeight && it.itemWeight > 0) return s + it.itemWeight * it.quantity;
    return s;
  }, 0);
}

function cutoff(filter: string): Date {
  const d = new Date();
  if (filter === 'Today')         { d.setHours(0,0,0,0); return d; }
  if (filter === 'This Week')     { d.setDate(d.getDate()-7); return d; }
  if (filter === 'This Month')    { return new Date(d.getFullYear(), d.getMonth(), 1); }
  if (filter === 'Last 3 Months') { d.setMonth(d.getMonth()-3); return d; }
  return new Date(0); // All Time
}

// ── Stat Card ────────────────────────────────────────────────────────────────
const StatCard = ({ label, value, sub, icon: Icon, gradient, onClick, badge }: any) => (
  <div onClick={onClick} className={`relative overflow-hidden rounded-3xl p-5 md:p-6 text-white shadow-xl cursor-pointer group transition-transform hover:scale-[1.02] active:scale-[0.98] ${gradient}`}>
    <div className="absolute -right-6 -top-6 w-28 h-28 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700" />
    <div className="flex justify-between items-start mb-4">
      <div className="p-2.5 bg-white/15 rounded-2xl backdrop-blur-sm"><Icon size={20} /></div>
      {badge && <div className="flex items-center gap-1 bg-white/20 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider">{badge}</div>}
    </div>
    <p className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] opacity-80 mb-0.5">{label}</p>
    <h3 className="text-xl md:text-2xl font-black tabular-nums leading-tight tracking-tight">{value}</h3>
    {sub && <p className="text-[10px] font-semibold mt-1.5 opacity-70">{sub}</p>}
    <div className="absolute bottom-3 right-4 opacity-20 group-hover:opacity-40 transition-opacity">
      <Icon size={40} />
    </div>
  </div>
);

// ── Card Shell ───────────────────────────────────────────────────────────────
const Card = ({ children, className = '' }: any) => (
  <div className={`bg-white dark:bg-[#1a1a1a] border border-slate-100 dark:border-neutral-800 rounded-3xl shadow-sm ${className}`}>
    {children}
  </div>
);

const CardHeader = ({ icon: Icon, title, badge }: any) => (
  <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-100 dark:border-neutral-800">
    <div className="flex items-center gap-3">
      <div className="p-2 bg-[#9146ff]/10 rounded-xl text-[#9146ff]"><Icon size={16} /></div>
      <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">{title}</h3>
    </div>
    {badge && <span className="text-[9px] font-black text-slate-400 bg-slate-100 dark:bg-neutral-800 px-2.5 py-1 rounded-full uppercase tracking-wider">{badge}</span>}
  </div>
);

// ── Main Dashboard ───────────────────────────────────────────────────────────
export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const company  = getCompanyProfile();
  const [filter, setFilter]   = useState('This Month');
  const [isDark, setIsDark]   = useState(document.documentElement.classList.contains('dark'));

  useEffect(() => {
    const obs = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  // ── Raw data ──
  const [allSales, allPurchase, allPartners] = useMemo(() => [
    getInvoices('SALES').filter((i: Invoice) => i.type === 'SALES'),
    getInvoices('PURCHASE').filter((i: Invoice) => i.type === 'PURCHASE'),
    getPartners()
  ], []);

  // Listen for data changes
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const h = () => setTick(t => t + 1);
    window.addEventListener('erp-data-updated', h);
    return () => window.removeEventListener('erp-data-updated', h);
  }, []);

  // ── Filtered data ──
  const { sales, purchases } = useMemo(() => {
    const c = cutoff(filter);
    return {
      sales:     allSales.filter((i: Invoice) => new Date(i.date) >= c),
      purchases: allPurchase.filter((i: Invoice) => new Date(i.date) >= c),
    };
  }, [filter, allSales, allPurchase, tick]);

  // ── KPIs ──
  const totalSold   = sales.reduce((s: number, i: Invoice) => s + i.grandTotal, 0);
  const totalBought = purchases.reduce((s: number, i: Invoice) => s + i.grandTotal, 0);
  const grossProfit = totalSold - totalBought;
  const soldWeight  = sales.reduce((s: number, i: Invoice) => s + getWeight(i), 0);
  const boughtWeight= purchases.reduce((s: number, i: Invoice) => s + getWeight(i), 0);
  const avgSellRate = soldWeight > 0 ? totalSold / soldWeight : 0;
  const avgBuyRate  = boughtWeight > 0 ? totalBought / boughtWeight : 0;
  const profitPerKg = avgSellRate - avgBuyRate;
  const cashPos     = getAccountBalance('1001');
  const receivables = allPartners.filter((p: any) => p.type === 'CUSTOMER')
    .map((p: any) => ({ name: p.name, id: p.id, bal: getPartnerBalance(p.id) }))
    .filter((p: any) => p.bal > 0).sort((a: any, b: any) => b.bal - a.bal);
  const payables    = allPartners.filter((p: any) => p.type === 'SUPPLIER')
    .map((p: any) => ({ name: p.name, id: p.id, bal: getPartnerBalance(p.id) }))
    .filter((p: any) => p.bal > 0).sort((a: any, b: any) => b.bal - a.bal);

  // ── 14-Day timeline ──
  const daily = useMemo(() => {
    const days: { label: string; sold: number; bought: number; profit: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short' });
      const sold   = allSales.filter((inv: Invoice) => inv.date.startsWith(iso)).reduce((s: number, inv: Invoice) => s + inv.grandTotal, 0);
      const bought = allPurchase.filter((inv: Invoice) => inv.date.startsWith(iso)).reduce((s: number, inv: Invoice) => s + inv.grandTotal, 0);
      days.push({ label, sold, bought, profit: sold - bought });
    }
    return days;
  }, [allSales, allPurchase, tick]);

  // ── Top buyers (donut) ──
  const topBuyers = useMemo(() => {
    const map: Record<string, { name: string; val: number; id: string }> = {};
    sales.forEach((inv: Invoice) => {
      const k = inv.partnerId || inv.partnerName;
      const p = allPartners.find((p: any) => p.id === inv.partnerId);
      const name = (p as any)?.name || inv.partnerName || 'Unknown';
      if (!map[k]) map[k] = { name, val: 0, id: inv.partnerId };
      map[k].val += inv.grandTotal;
    });
    return Object.values(map).sort((a, b) => b.val - a.val).slice(0, 8);
  }, [sales, allPartners]);

  // ── Top battery items (bar) ──
  const topItems = useMemo(() => {
    const map: Record<string, { name: string; weight: number; amount: number; id: string }> = {};
    sales.forEach((inv: Invoice) => {
      inv.items.forEach((item: any) => {
        const k = item.productId || item.productName;
        const kg = item.totalWeight || (item.itemWeight ? item.itemWeight * item.quantity : 0);
        if (!map[k]) map[k] = { name: item.productName, weight: 0, amount: 0, id: item.productId };
        map[k].weight += kg;
        map[k].amount += item.total;
      });
    });
    return Object.values(map).sort((a, b) => b.amount - a.amount).slice(0, 8);
  }, [sales]);

  const chartBase = {
    chart: { toolbar: { show: false }, fontFamily: 'inherit', background: 'transparent' },
    theme: { mode: (isDark ? 'dark' : 'light') as 'dark' | 'light' },
    grid: { borderColor: isDark ? '#1e293b' : '#f1f5f9', strokeDashArray: 4 },
  };

  return (
    <div className="space-y-6 pb-24 px-1">

      {/* ── HEADER ── */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-6 border-b border-slate-200/60 dark:border-neutral-800">
        <div className="flex items-center gap-4">
          {company.logoUrl ? (
            <img src={company.logoUrl} alt="Logo" className="h-12 md:h-14 w-auto object-contain drop-shadow-md" onError={(e: any) => e.target.style.display='none'} />
          ) : (
            <div className="h-12 w-12 bg-[#9146ff] rounded-2xl flex items-center justify-center shadow-lg shadow-[#9146ff]/30">
              <Battery size={24} className="text-white" />
            </div>
          )}
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
              🔋 Battery Scrap Dashboard
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1">{company.name} · Live Analytics</p>
          </div>
        </div>

        {/* Period Filter */}
        <div className="flex bg-slate-100/80 dark:bg-[#222] p-1 rounded-2xl border border-slate-200 dark:border-neutral-800 gap-0.5 flex-wrap">
          {FILTERS.map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 md:px-4 py-2 rounded-xl text-[9px] md:text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap ${filter === f ? 'bg-[#9146ff] text-white shadow-md shadow-[#9146ff]/30' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* ── TOP KPI CARDS ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard label="Scrap Sold" value={fmtRs(totalSold)} sub={`${fmtKg(soldWeight)} · ${sales.length} invoices`}
          icon={ShoppingCart} gradient="bg-gradient-to-br from-emerald-500 to-teal-600"
          onClick={() => onNavigate('SALES')} badge={`${sales.length} txns`} />
        <StatCard label="Scrap Bought" value={fmtRs(totalBought)} sub={`${fmtKg(boughtWeight)} · ${purchases.length} bills`}
          icon={Briefcase} gradient="bg-gradient-to-br from-amber-500 to-orange-600"
          onClick={() => onNavigate('PURCHASE')} badge={`${purchases.length} txns`} />
        <StatCard label="Gross Profit" value={fmtRs(Math.abs(grossProfit))}
          sub={`Rs. ${fmtD(Math.abs(profitPerKg))} / kg`}
          icon={grossProfit >= 0 ? TrendingUp : TrendingDown}
          gradient={grossProfit >= 0 ? 'bg-gradient-to-br from-violet-600 to-indigo-600' : 'bg-gradient-to-br from-rose-500 to-red-600'}
          onClick={() => onNavigate('SCRAP_REPORT')} badge={grossProfit >= 0 ? '↑ Profit' : '↓ Loss'} />
        <StatCard label="Cash in Hand" value={fmtRs(cashPos)} sub={`Receivable: ${fmtRs(receivables.reduce((s: number, p: any) => s + p.bal, 0))}`}
          icon={Zap} gradient="bg-gradient-to-br from-slate-700 to-slate-900"
          onClick={() => onNavigate('FINANCIAL', { tab: 'CASH' })} />
      </div>

      {/* ── RATE PILLS ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {[
          { label: 'Avg Sell Rate / KG', val: `Rs. ${fmtD(avgSellRate)}`, color: 'text-emerald-600', bg: 'border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/50 dark:bg-emerald-900/10', icon: TrendingUp },
          { label: 'Avg Buy Rate / KG',  val: `Rs. ${fmtD(avgBuyRate)}`,  color: 'text-amber-600',   bg: 'border-amber-100 dark:border-amber-900/30 bg-amber-50/50 dark:bg-amber-900/10',   icon: TrendingDown },
          { label: 'Profit / KG',        val: `Rs. ${fmtD(profitPerKg)}`, color: profitPerKg>=0 ? 'text-[#9146ff]' : 'text-rose-600', bg: 'border-purple-100 dark:border-purple-900/30 bg-purple-50/50 dark:bg-purple-900/10', icon: Target },
        ].map(k => (
          <div key={k.label} className={`border rounded-2xl p-4 flex items-center gap-3 ${k.bg}`}>
            <div className="p-2 bg-white dark:bg-slate-900 rounded-xl shadow-sm"><k.icon size={16} className={k.color} /></div>
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{k.label}</p>
              <p className={`text-base font-black ${k.color} tabular-nums`}>{k.val}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── CHARTS ROW ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">

        {/* 14-Day Activity Area Chart */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader icon={BarChart3} title="14-Day Buy vs Sell Activity" badge={filter} />
            <div className="p-4">
              {daily.every(d => d.sold === 0 && d.bought === 0) ? (
                <div className="h-56 flex flex-col items-center justify-center text-slate-300">
                  <BarChart3 size={40} className="mb-2" />
                  <p className="text-xs font-bold uppercase">No transactions yet</p>
                </div>
              ) : (
                <Chart
                  options={{
                    ...chartBase,
                    chart: { ...chartBase.chart, type: 'area', id: 'activity' },
                    colors: ['#10b981', '#f59e0b'],
                    stroke: { curve: 'smooth', width: 2.5 },
                    fill: { type: 'gradient', gradient: { opacityFrom: 0.3, opacityTo: 0.05 } },
                    xaxis: { categories: daily.map(d => d.label), labels: { style: { colors: isDark ? '#94a3b8' : '#64748b', fontSize: '9px', fontWeight: '700' } }, axisBorder: { show: false }, axisTicks: { show: false } },
                    yaxis: { labels: { formatter: (v: number) => `Rs.${fmt(v)}`, style: { colors: isDark ? '#94a3b8' : '#64748b', fontSize: '9px' } } },
                    tooltip: { y: { formatter: (v: number) => fmtRs(v) } },
                    legend: { labels: { colors: isDark ? '#cbd5e1' : '#475569' }, fontWeight: 700 },
                    dataLabels: { enabled: false },
                  }}
                  series={[
                    { name: 'Scrap Sold', data: daily.map(d => d.sold) },
                    { name: 'Scrap Bought', data: daily.map(d => d.bought) }
                  ]}
                  type="area" width="100%" height={220}
                />
              )}
            </div>
          </Card>
        </div>

        {/* Top Buyers Donut */}
        <div>
          <Card className="h-full">
            <CardHeader icon={Users} title="Top Scrap Buyers" badge="By value" />
            <div className="p-4">
              {topBuyers.length === 0 ? (
                <div className="h-52 flex flex-col items-center justify-center text-slate-300">
                  <Users size={36} className="mb-2" />
                  <p className="text-xs font-bold uppercase">No buyers yet</p>
                </div>
              ) : (
                <Chart
                  options={{
                    ...chartBase,
                    chart: { ...chartBase.chart, type: 'donut', events: {
                      dataPointSelection: (_: any, __: any, config: any) => {
                        const b = topBuyers[config.dataPointIndex];
                        if (b?.id) onNavigate('SALES', { tab: 'LEDGER', entityId: b.id });
                      }
                    }},
                    labels: topBuyers.map(b => b.name),
                    colors: COLORS,
                    legend: { position: 'bottom', horizontalAlign: 'center', fontSize: '10px', fontWeight: 700, labels: { colors: isDark ? '#94a3b8' : '#64748b' } },
                    plotOptions: { pie: { donut: { size: '60%', labels: { show: true, total: { show: true, label: 'Total Sales', fontSize: '11px', fontWeight: 700, color: isDark ? '#94a3b8' : '#475569', formatter: () => fmtRs(topBuyers.reduce((s, b) => s + b.val, 0)) } } } } },
                    tooltip: { y: { formatter: (v: number) => fmtRs(v) } },
                    dataLabels: { enabled: false },
                  }}
                  series={topBuyers.map(b => b.val)}
                  type="donut" width="100%" height={220}
                />
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ── TOP ITEMS + RECEIVABLES/PAYABLES ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">

        {/* Top Battery Items Bar Chart */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader icon={Battery} title="Top Battery Items Sold" badge="By amount" />
            <div className="p-4">
              {topItems.length === 0 ? (
                <div className="h-52 flex flex-col items-center justify-center text-slate-300">
                  <Battery size={36} className="mb-2" />
                  <p className="text-xs font-bold uppercase">No items sold yet</p>
                </div>
              ) : (
                <Chart
                  options={{
                    ...chartBase,
                    chart: { ...chartBase.chart, type: 'bar', events: {
                      dataPointSelection: (_: any, __: any, config: any) => {
                        const item = topItems[config.dataPointIndex];
                        if (item?.id) onNavigate('INVENTORY', { tab: 'LEDGER', entityId: item.id });
                      }
                    }},
                    colors: COLORS,
                    plotOptions: { bar: { borderRadius: 6, columnWidth: '50%', distributed: true } },
                    xaxis: { categories: topItems.map(i => i.name.length > 10 ? i.name.slice(0,9)+'…' : i.name), labels: { style: { colors: isDark ? '#94a3b8' : '#64748b', fontSize: '9px', fontWeight: '700' } }, axisBorder: { show: false }, axisTicks: { show: false } },
                    yaxis: { labels: { formatter: (v: number) => `Rs.${fmt(v)}`, style: { colors: isDark ? '#94a3b8' : '#64748b', fontSize: '9px' } } },
                    tooltip: { y: { formatter: (v: number) => fmtRs(v) } },
                    dataLabels: { enabled: false },
                    legend: { show: false },
                  }}
                  series={[{ name: 'Sales Amount', data: topItems.map(i => i.amount) }]}
                  type="bar" width="100%" height={220}
                />
              )}
            </div>
          </Card>
        </div>

        {/* Receivables + Payables */}
        <div className="flex flex-col gap-4">
          {/* Receivables */}
          <Card className="flex-1 cursor-pointer group" onClick={() => onNavigate('SALES', { tab: 'PARTNERS' })}>
            <div className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg text-emerald-600"><TrendingUp size={14} /></div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">Receivables</span>
                </div>
                <ChevronRight size={14} className="text-slate-300 group-hover:text-[#9146ff] group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-2xl font-black text-emerald-600 tabular-nums">{fmtRs(receivables.reduce((s: number, p: any) => s + p.bal, 0))}</p>
              <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-wider">{receivables.length} customers owe you</p>
              <div className="mt-3 space-y-1">
                {receivables.slice(0,3).map((p: any, i: number) => (
                  <div key={i} className="flex justify-between text-[10px]">
                    <span className="text-slate-500 truncate max-w-[60%]">{p.name}</span>
                    <span className="font-black text-emerald-600 tabular-nums">{fmtRs(p.bal)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          {/* Payables */}
          <Card className="flex-1 cursor-pointer group" onClick={() => onNavigate('PURCHASE', { tab: 'PARTNERS' })}>
            <div className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-rose-100 dark:bg-rose-900/30 rounded-lg text-rose-600"><TrendingDown size={14} /></div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">Payables</span>
                </div>
                <ChevronRight size={14} className="text-slate-300 group-hover:text-[#9146ff] group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-2xl font-black text-rose-600 tabular-nums">{fmtRs(payables.reduce((s: number, p: any) => s + p.bal, 0))}</p>
              <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-wider">{payables.length} suppliers to pay</p>
              <div className="mt-3 space-y-1">
                {payables.slice(0,3).map((p: any, i: number) => (
                  <div key={i} className="flex justify-between text-[10px]">
                    <span className="text-slate-500 truncate max-w-[60%]">{p.name}</span>
                    <span className="font-black text-rose-600 tabular-nums">{fmtRs(p.bal)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* ── DAILY PROFIT BARS ── */}
      <Card>
        <CardHeader icon={Layers} title="Daily Profit / Loss (14 Days)" badge="Net" />
        <div className="p-4">
          {daily.every(d => d.profit === 0) ? (
            <div className="h-32 flex items-center justify-center text-slate-300">
              <p className="text-xs font-bold uppercase">No profit data yet</p>
            </div>
          ) : (
            <Chart
              options={{
                ...chartBase,
                chart: { ...chartBase.chart, type: 'bar' },
                colors: daily.map(d => d.profit >= 0 ? '#9146ff' : '#ef4444'),
                plotOptions: { bar: { borderRadius: 4, columnWidth: '55%', distributed: true } },
                xaxis: { categories: daily.map(d => d.label), labels: { style: { colors: isDark ? '#94a3b8' : '#64748b', fontSize: '9px', fontWeight: '700' } }, axisBorder: { show: false }, axisTicks: { show: false } },
                yaxis: { labels: { formatter: (v: number) => `Rs.${fmt(v)}`, style: { colors: isDark ? '#94a3b8' : '#64748b', fontSize: '9px' } } },
                tooltip: { y: { formatter: (v: number) => (v >= 0 ? '+' : '') + fmtRs(v) } },
                dataLabels: { enabled: false },
                legend: { show: false },
              }}
              series={[{ name: 'Daily Profit', data: daily.map(d => d.profit) }]}
              type="bar" width="100%" height={160}
            />
          )}
        </div>
      </Card>

    </div>
  );
};
