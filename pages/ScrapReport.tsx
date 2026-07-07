import React, { useState, useMemo } from 'react';
import {
  Battery, TrendingUp, TrendingDown, Scale, ShoppingCart, Briefcase,
  BarChart3, Users, Package, Target, Layers, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import { getInvoices, getPartners, getProducts } from '../services/erpService';
import { Invoice } from '../types';

const fmt = (n: number) => n.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtDec = (n: number) => n.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtKg = (n: number) => `${fmtDec(n)} kg`;
const fmtRs = (n: number) => `Rs. ${fmt(n)}`;

const PERIODS = [
  { label: 'Today', days: 0 },
  { label: 'This Week', days: 7 },
  { label: 'This Month', days: 30 },
  { label: 'Last 3 Months', days: 90 },
  { label: 'All Time', days: -1 },
];

function filterByPeriod(invoices: Invoice[], days: number): Invoice[] {
  if (days === -1) return invoices;
  const cutoff = new Date();
  if (days === 0) { cutoff.setHours(0, 0, 0, 0); } else { cutoff.setDate(cutoff.getDate() - days); }
  return invoices.filter(inv => new Date(inv.date) >= cutoff);
}

function getWeight(inv: Invoice): number {
  if (inv.totalWeight && inv.totalWeight > 0) return inv.totalWeight;
  return inv.items.reduce((s, it) => {
    if (it.totalWeight && it.totalWeight > 0) return s + it.totalWeight;
    if (it.itemWeight && it.itemWeight > 0) return s + it.itemWeight * it.quantity;
    return s;
  }, 0);
}

const StatCard = ({ label, value, sub, icon: Icon, color, trend, trendLabel }: any) => (
  <div className={`relative overflow-hidden rounded-3xl p-6 text-white shadow-xl transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl cursor-default ${color}`}>
    <div className="absolute -right-6 -top-6 w-32 h-32 bg-white/10 rounded-full blur-3xl pointer-events-none" />
    <div className="absolute -left-4 -bottom-4 w-20 h-20 bg-black/10 rounded-full blur-2xl pointer-events-none" />
    <div className="flex justify-between items-start mb-5 relative z-10">
      <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md border border-white/15 shadow-sm">
        <Icon size={20} strokeWidth={2.5} />
      </div>
      {trend && trendLabel && (
        <div className="flex items-center gap-1 bg-white/20 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest backdrop-blur-sm border border-white/15">
          {trend === 'up' ? <ArrowUpRight size={10} /> : trend === 'down' ? <ArrowDownRight size={10} /> : null}
          {trendLabel}
        </div>
      )}
    </div>
    <div className="relative z-10">
      <p className="text-[9px] font-black uppercase tracking-[0.3em] opacity-70 mb-2">{label}</p>
      <h3 className="text-2xl md:text-3xl font-black font-mono leading-none tracking-tight drop-shadow-sm">{value}</h3>
      {sub && (
        <p className="text-[10px] font-semibold mt-3 opacity-75 flex items-center gap-1.5 bg-black/15 px-2.5 py-1.5 rounded-xl w-max border border-white/10 backdrop-blur-sm">{sub}</p>
      )}
    </div>
  </div>
);

const SectionTitle = ({ icon: Icon, title, subtitle }: any) => (
  <div className="flex items-center gap-3 mb-5">
    <div className="p-2.5 bg-[#9146ff]/10 dark:bg-[#9146ff]/20 rounded-2xl text-[#9146ff] border border-[#9146ff]/15">
      <Icon size={18} />
    </div>
    <div>
      <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">{title}</h3>
      {subtitle && <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{subtitle}</p>}
    </div>
  </div>
);

const ScrapReport: React.FC = () => {
  const [periodIdx, setPeriodIdx] = useState(2);
  const period = PERIODS[periodIdx];

  const allSales = useMemo(() => getInvoices('SALES').filter((i: Invoice) => i.type === 'SALES'), []);
  const allPurchase = useMemo(() => getInvoices('PURCHASE').filter((i: Invoice) => i.type === 'PURCHASE'), []);
  const partners = useMemo(() => getPartners(), []);
  const products = useMemo(() => getProducts(), []);

  const sales = useMemo(() => filterByPeriod(allSales, period.days), [allSales, period.days]);
  const purchases = useMemo(() => filterByPeriod(allPurchase, period.days), [allPurchase, period.days]);

  const totalSalesAmt = sales.reduce((s: number, i: Invoice) => s + i.grandTotal, 0);
  const totalPurchaseAmt = purchases.reduce((s: number, i: Invoice) => s + i.grandTotal, 0);
  const grossProfit = totalSalesAmt - totalPurchaseAmt;
  const profitMarginPct = totalSalesAmt > 0 ? (grossProfit / totalSalesAmt) * 100 : 0;
  const totalSalesWeight = sales.reduce((s: number, i: Invoice) => s + getWeight(i), 0);
  const totalPurchaseWeight = purchases.reduce((s: number, i: Invoice) => s + getWeight(i), 0);
  const avgSaleRatePerKg = totalSalesWeight > 0 ? totalSalesAmt / totalSalesWeight : 0;
  const avgBuyRatePerKg = totalPurchaseWeight > 0 ? totalPurchaseAmt / totalPurchaseWeight : 0;
  const profitPerKg = avgSaleRatePerKg - avgBuyRatePerKg;

  const itemSummary = useMemo(() => {
    const map: Record<string, any> = {};
    const process = (inv: Invoice, isSale: boolean) => {
      inv.items.forEach((item: any) => {
        const cond = item.scrapType === 'REPAIR' ? 'Repair' : 'Genuine';
        const key = `${item.productId || 'unknown'}_${cond}`;
        const name = `${item.productName || 'Unknown Item'} (${cond})`;
        const kg = item.totalWeight || (item.itemWeight ? item.itemWeight * item.quantity : 0);
        if (!map[key]) map[key] = { name, soldKg: 0, boughtKg: 0, soldAmt: 0, boughtAmt: 0, soldQty: 0, boughtQty: 0 };
        if (isSale) { map[key].soldKg += kg; map[key].soldAmt += item.total; map[key].soldQty += item.quantity; }
        else { map[key].boughtKg += kg; map[key].boughtAmt += item.total; map[key].boughtQty += item.quantity; }
      });
    };
    sales.forEach((inv: Invoice) => process(inv, true));
    purchases.forEach((inv: Invoice) => process(inv, false));
    return Object.values(map).sort((a, b) => (b.soldAmt + b.boughtAmt) - (a.soldAmt + a.boughtAmt));
  }, [sales, purchases]);

  const topBuyers = useMemo(() => {
    const map: Record<string, any> = {};
    sales.forEach((inv: Invoice) => {
      const k = inv.partnerId || inv.partnerName;
      const partner = partners.find((p: any) => p.id === inv.partnerId);
      const name = (partner as any)?.name || inv.partnerName || 'Unknown';
      if (!map[k]) map[k] = { name, total: 0, weight: 0, count: 0 };
      map[k].total += inv.grandTotal; map[k].weight += getWeight(inv); map[k].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 8);
  }, [sales, partners]);

  const topSuppliers = useMemo(() => {
    const map: Record<string, any> = {};
    purchases.forEach((inv: Invoice) => {
      const k = inv.partnerId || inv.partnerName;
      const partner = partners.find((p: any) => p.id === inv.partnerId);
      const name = (partner as any)?.name || inv.partnerName || 'Unknown';
      if (!map[k]) map[k] = { name, total: 0, weight: 0, count: 0 };
      map[k].total += inv.grandTotal; map[k].weight += getWeight(inv); map[k].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 8);
  }, [purchases, partners]);

  const dailyData = useMemo(() => {
    const days: any[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short' });
      const sold = allSales.filter((inv: Invoice) => inv.date.startsWith(iso)).reduce((s: number, inv: Invoice) => s + inv.grandTotal, 0);
      const bought = allPurchase.filter((inv: Invoice) => inv.date.startsWith(iso)).reduce((s: number, inv: Invoice) => s + inv.grandTotal, 0);
      days.push({ date: iso, label, sold, bought });
    }
    return days;
  }, [allSales, allPurchase]);

  const maxDaily = Math.max(...dailyData.map((d: any) => Math.max(d.sold, d.bought)), 1);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0d0d12] p-4 md:p-8 pb-28 transition-colors duration-300">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-[#9146ff] to-indigo-600 rounded-2xl shadow-lg shadow-[#9146ff]/30 border border-white/10">
            <Battery size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight leading-none">Battery Scrap Report</h1>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Weight-based performance analytics</p>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-white dark:bg-[#1a1a24] border border-slate-200 dark:border-neutral-800 rounded-2xl p-1.5 shadow-sm flex-wrap">
          {PERIODS.map((p, i) => (
            <button key={p.label} onClick={() => setPeriodIdx(i)}
              className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${periodIdx === i ? 'bg-gradient-to-r from-[#9146ff] to-indigo-600 text-white shadow-md shadow-[#9146ff]/25' : 'text-slate-500 hover:text-[#9146ff] dark:text-neutral-500 dark:hover:text-[#a97cff]'}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Scrap Sold" value={fmtRs(totalSalesAmt)} sub={`${fmtKg(totalSalesWeight)} - ${sales.length} invoices`} icon={ShoppingCart} color="bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700" trend="up" trendLabel={`${fmt(sales.length)} txns`} />
        <StatCard label="Total Scrap Bought" value={fmtRs(totalPurchaseAmt)} sub={`${fmtKg(totalPurchaseWeight)} - ${purchases.length} bills`} icon={Briefcase} color="bg-gradient-to-br from-amber-500 via-orange-500 to-orange-700" trend="down" trendLabel={`${fmt(purchases.length)} txns`} />
        <StatCard label="Gross Profit" value={fmtRs(Math.abs(grossProfit))} sub={`${fmtDec(Math.abs(profitMarginPct))}% margin`} icon={TrendingUp} color={grossProfit >= 0 ? "bg-gradient-to-br from-violet-600 via-indigo-600 to-indigo-800" : "bg-gradient-to-br from-rose-500 via-rose-600 to-red-700"} trend={grossProfit >= 0 ? 'up' : 'down'} trendLabel={grossProfit >= 0 ? 'Profitable' : 'Loss'} />
        <StatCard label="Est. Stock Weight" value={fmtKg(Math.abs(totalPurchaseWeight - totalSalesWeight))} sub={`Bought ${fmtKg(totalPurchaseWeight)}`} icon={Scale} color="bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900" trend="neutral" trendLabel="In Stock" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Avg Sell Rate / KG', value: `Rs. ${fmtDec(avgSaleRatePerKg)}`, icon: TrendingUp, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30', iconBg: 'bg-emerald-100 dark:bg-emerald-900/30' },
          { label: 'Avg Buy Rate / KG', value: `Rs. ${fmtDec(avgBuyRatePerKg)}`, icon: TrendingDown, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30', iconBg: 'bg-amber-100 dark:bg-amber-900/30' },
          { label: 'Profit per KG', value: `Rs. ${fmtDec(profitPerKg)}`, icon: Target, color: profitPerKg >= 0 ? 'text-[#9146ff] dark:text-[#a97cff]' : 'text-rose-600 dark:text-rose-400', bg: 'bg-violet-50 dark:bg-violet-950/20 border-violet-100 dark:border-violet-900/30', iconBg: 'bg-violet-100 dark:bg-violet-900/30' },
        ].map(k => (
          <div key={k.label} className={`${k.bg} border rounded-2xl p-5 flex items-center gap-4 transition-all hover:shadow-md`}>
            <div className={`p-2.5 ${k.iconBg} rounded-xl shadow-sm border border-white/50 dark:border-white/5`}>
              <k.icon size={18} className={k.color} />
            </div>
            <div>
              <p className="text-[9px] font-black text-slate-400 dark:text-neutral-500 uppercase tracking-widest mb-0.5">{k.label}</p>
              <p className={`text-xl font-black ${k.color} font-mono`}>{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 mb-8">
        <div className="xl:col-span-3 bg-white dark:bg-[#1a1a24] border border-slate-100 dark:border-neutral-800 rounded-3xl p-6 shadow-sm">
          <SectionTitle icon={BarChart3} title="14-Day Activity" subtitle="Daily buy vs sell volume" />
          <div className="flex items-end gap-1.5 h-44 mt-2">
            {dailyData.map((d: any, i: number) => (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-0.5 group relative" title={d.label}>
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[9px] font-black px-2 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 shadow-lg">
                  {d.label}
                </div>
                <div className="w-full flex flex-col-reverse gap-0.5 flex-1 justify-end">
                  <div className="w-full bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-sm group-hover:from-emerald-700 group-hover:to-emerald-500 transition-all duration-200" style={{ height: `${(d.sold / maxDaily) * 100}%`, minHeight: d.sold > 0 ? 4 : 0 }} />
                  <div className="w-full bg-gradient-to-t from-amber-500 to-amber-300 rounded-t-sm opacity-80 group-hover:opacity-100 transition-all duration-200" style={{ height: `${(d.bought / maxDaily) * 100}%`, minHeight: d.bought > 0 ? 4 : 0 }} />
                </div>
                <span className="text-[8px] font-bold text-slate-400 dark:text-neutral-500 mt-1 hidden md:block">{d.label.split(' ')[0]}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-6 mt-4 pt-4 border-t border-slate-100 dark:border-neutral-800">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500" /><span className="text-[10px] font-black text-slate-500 dark:text-neutral-400 uppercase tracking-wider">Sold</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-400" /><span className="text-[10px] font-black text-slate-500 dark:text-neutral-400 uppercase tracking-wider">Bought</span></div>
          </div>
        </div>
        <div className="xl:col-span-2 bg-white dark:bg-[#1a1a24] border border-slate-100 dark:border-neutral-800 rounded-3xl p-6 shadow-sm">
          <SectionTitle icon={Battery} title="Battery Items" subtitle="By volume" />
          <div className="space-y-4 overflow-y-auto max-h-56 pr-1">
            {itemSummary.length === 0 ? (
              <div className="text-center py-10 text-slate-400 dark:text-neutral-500 text-xs font-bold uppercase">No data for this period</div>
            ) : itemSummary.map((item: any, i: number) => {
              const total = item.soldAmt + item.boughtAmt;
              const grand = itemSummary.reduce((s: number, x: any) => s + x.soldAmt + x.boughtAmt, 0);
              const pct = grand > 0 ? (total / grand) * 100 : 0;
              return (
                <div key={i}>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[11px] font-black text-slate-700 dark:text-slate-200 truncate max-w-[65%]">{item.name}</span>
                    <span className="text-[10px] font-black text-slate-400 dark:text-neutral-500 tabular-nums bg-slate-100 dark:bg-neutral-800 px-2 py-0.5 rounded-lg">{fmtDec(pct)}%</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-neutral-800 rounded-full h-2 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#9146ff] to-indigo-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold">Sold: {fmtKg(item.soldKg)}</span>
                    <span className="text-[9px] text-amber-600 dark:text-amber-400 font-bold">Bought: {fmtKg(item.boughtKg)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
        <div className="bg-white dark:bg-[#1a1a24] border border-slate-100 dark:border-neutral-800 rounded-3xl p-6 shadow-sm">
          <SectionTitle icon={Users} title="Top Scrap Buyers" subtitle={`${sales.length} sale transactions`} />
          {topBuyers.length === 0 ? <div className="text-center py-8 text-slate-400 dark:text-neutral-500 text-xs font-bold uppercase">No sales recorded</div> : (
            <div className="space-y-1">
              {topBuyers.map((b: any, i: number) => (
                <div key={i} className="flex items-center gap-3 py-3 border-b border-slate-50 dark:border-neutral-900/60 last:border-0 hover:bg-slate-50 dark:hover:bg-neutral-900/40 px-2 rounded-xl transition-colors -mx-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0 shadow-sm ${i === 0 ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : i === 1 ? 'bg-gradient-to-br from-emerald-400 to-teal-500' : i === 2 ? 'bg-gradient-to-br from-teal-400 to-cyan-500' : 'bg-slate-300 dark:bg-neutral-700'}`}>{i + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-black text-slate-800 dark:text-white truncate">{b.name}</p>
                    <p className="text-[10px] text-slate-400 dark:text-neutral-500 font-bold">{fmtKg(b.weight)} - {b.count} invoice{b.count > 1 ? 's' : ''}</p>
                  </div>
                  <span className="text-[12px] font-black text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0 font-mono">{fmtRs(b.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="bg-white dark:bg-[#1a1a24] border border-slate-100 dark:border-neutral-800 rounded-3xl p-6 shadow-sm">
          <SectionTitle icon={Package} title="Top Scrap Suppliers" subtitle={`${purchases.length} purchase transactions`} />
          {topSuppliers.length === 0 ? <div className="text-center py-8 text-slate-400 dark:text-neutral-500 text-xs font-bold uppercase">No purchases recorded</div> : (
            <div className="space-y-1">
              {topSuppliers.map((s: any, i: number) => (
                <div key={i} className="flex items-center gap-3 py-3 border-b border-slate-50 dark:border-neutral-900/60 last:border-0 hover:bg-slate-50 dark:hover:bg-neutral-900/40 px-2 rounded-xl transition-colors -mx-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0 shadow-sm ${i === 0 ? 'bg-gradient-to-br from-amber-500 to-orange-600' : i === 1 ? 'bg-gradient-to-br from-amber-400 to-orange-500' : i === 2 ? 'bg-gradient-to-br from-orange-400 to-red-500' : 'bg-slate-300 dark:bg-neutral-700'}`}>{i + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-black text-slate-800 dark:text-white truncate">{s.name}</p>
                    <p className="text-[10px] text-slate-400 dark:text-neutral-500 font-bold">{fmtKg(s.weight)} - {s.count} bill{s.count > 1 ? 's' : ''}</p>
                  </div>
                  <span className="text-[12px] font-black text-amber-600 dark:text-amber-400 tabular-nums shrink-0 font-mono">{fmtRs(s.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#1a1a24] border border-slate-100 dark:border-neutral-800 rounded-3xl p-6 shadow-sm">
        <SectionTitle icon={Layers} title="Battery Item Analysis" subtitle="Full breakdown by scrap item" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-[#9146ff] to-indigo-600">
                {['Battery Item','Sold Qty','Sold Wt (kg)','Sold Amount','Bought Qty','Bought Wt (kg)','Bought Amount','Net Profit'].map((h, idx) => (
                  <th key={h} className={`py-3.5 px-4 text-[9px] font-black text-white uppercase tracking-widest whitespace-nowrap ${idx === 0 ? 'text-left' : 'text-right'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {itemSummary.length === 0 ? (
                <tr><td colSpan={8} className="py-14 text-center text-slate-400 dark:text-neutral-500 text-xs font-bold uppercase italic">No battery scrap recorded for this period</td></tr>
              ) : itemSummary.map((item: any, i: number) => {
                const profit = item.soldAmt - item.boughtAmt;
                return (
                  <tr key={i} className={`border-b border-slate-50 dark:border-neutral-800/60 hover:bg-[#9146ff]/5 dark:hover:bg-[#9146ff]/10 transition-colors ${i % 2 === 0 ? '' : 'bg-slate-50/50 dark:bg-neutral-900/20'}`}>
                    <td className="py-3.5 px-4 font-black text-slate-800 dark:text-white text-xs">{item.name}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-600 dark:text-slate-300 text-xs tabular-nums font-mono">{fmt(item.soldQty)}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400 text-xs tabular-nums font-mono">{fmtDec(item.soldKg)}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400 text-xs tabular-nums font-mono">{fmtRs(item.soldAmt)}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-600 dark:text-slate-300 text-xs tabular-nums font-mono">{fmt(item.boughtQty)}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-amber-600 dark:text-amber-400 text-xs tabular-nums font-mono">{fmtDec(item.boughtKg)}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-amber-600 dark:text-amber-400 text-xs tabular-nums font-mono">{fmtRs(item.boughtAmt)}</td>
                    <td className={`py-3.5 px-4 text-right font-black text-xs tabular-nums font-mono ${profit >= 0 ? 'text-[#9146ff] dark:text-[#a97cff]' : 'text-rose-500 dark:text-rose-400'}`}>
                      {profit >= 0 ? '+' : '-'}{fmtRs(Math.abs(profit))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {itemSummary.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[#9146ff]/20 dark:border-[#9146ff]/30 bg-gradient-to-r from-[#f7f1ff] to-white dark:from-[#1e1a2e] dark:to-[#1a1a24]">
                  <td className="py-3.5 px-4 font-black text-slate-800 dark:text-white text-xs uppercase tracking-wider">Totals</td>
                  <td className="py-3.5 px-4 text-right font-black text-slate-700 dark:text-white text-xs tabular-nums font-mono">{fmt(itemSummary.reduce((s: number, x: any) => s + x.soldQty, 0))}</td>
                  <td className="py-3.5 px-4 text-right font-black text-emerald-600 dark:text-emerald-400 text-xs tabular-nums font-mono">{fmtDec(totalSalesWeight)}</td>
                  <td className="py-3.5 px-4 text-right font-black text-emerald-600 dark:text-emerald-400 text-xs tabular-nums font-mono">{fmtRs(totalSalesAmt)}</td>
                  <td className="py-3.5 px-4 text-right font-black text-slate-700 dark:text-white text-xs tabular-nums font-mono">{fmt(itemSummary.reduce((s: number, x: any) => s + x.boughtQty, 0))}</td>
                  <td className="py-3.5 px-4 text-right font-black text-amber-600 dark:text-amber-400 text-xs tabular-nums font-mono">{fmtDec(totalPurchaseWeight)}</td>
                  <td className="py-3.5 px-4 text-right font-black text-amber-600 dark:text-amber-400 text-xs tabular-nums font-mono">{fmtRs(totalPurchaseAmt)}</td>
                  <td className={`py-3.5 px-4 text-right font-black text-xs tabular-nums font-mono ${grossProfit >= 0 ? 'text-[#9146ff] dark:text-[#a97cff]' : 'text-rose-500 dark:text-rose-400'}`}>
                    {grossProfit >= 0 ? '+' : '-'}{fmtRs(Math.abs(grossProfit))}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default ScrapReport;
