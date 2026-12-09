import { useCallback, useEffect, useState } from 'react';
import { Plus, Receipt, RefreshCw, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { api } from '../../lib/api.js';
import { cx, dateTimeOf, money, timeOf } from '../../lib/format.js';
import { PaymentBadge, StatusBadge, TypeBadge } from '../../components/ui.jsx';
import { Card, GhostButton, PageHead, useAct } from './shared.jsx';

const EXPENSE_CATS = ['ingredients', 'rent', 'salary', 'utilities', 'delivery', 'marketing', 'other'];

export default function Overview({ tick }) {
  const { t, tCat, lang, toast } = useApp();
  const act = useAct();
  const [d, setD] = useState(null);
  const [expenses, setExpenses] = useState([]);

  const load = useCallback(async () => {
    try {
      const [dash, exp] = await Promise.all([api('/admin/dashboard'), api('/admin/expenses?days=1')]);
      setD(dash);
      setExpenses(exp);
    } catch (err) {
      toast(err.message, true);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load, tick]);

  const head = <PageHead title={t('bizOverviewTitle')} sub={t('bizOverviewSub')}><GhostButton icon={RefreshCw} onClick={load}>{t('refresh')}</GhostButton></PageHead>;
  if (!d) return head;

  const profitPos = d.today.profit >= 0;
  const maxBar = Math.max(1, ...d.days.map(x => Math.max(x.revenue, x.costs)));
  const catTotal = Object.values(d.salesByCategory).reduce((s, v) => s + v, 0) || 1;

  const addExpense = async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const ok = await act(() => api('/admin/expenses', { method: 'POST', body: { label: fd.get('label'), amount: fd.get('amount'), category: fd.get('category') } }));
    if (ok) { form.reset(); load(); }
  };

  const deleteExpense = async id => {
    if (await act(() => api(`/admin/expenses/${id}`, { method: 'DELETE' }), t('deleted'))) load();
  };

  return (
    <>
      {head}

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Kpi label={t('kpiRevenue')} value={money(d.today.revenue)} icon={TrendingUp} cls="bg-emerald-100 text-emerald-700" sub={`${t('monthToDate')}: ${money(d.month.revenue)}`} />
        <Kpi label={t('kpiCosts')} value={money(d.today.costs)} icon={TrendingDown} cls="bg-rose-100 text-rose-700" sub={`${t('monthToDate')}: ${money(d.month.costs)}`} />
        <Kpi label={t('kpiProfit')} value={<span className={profitPos ? 'text-emerald-700' : 'text-rose-600'}>{profitPos ? '' : '−'}{money(Math.abs(d.today.profit))}</span>}
          icon={Wallet} cls="bg-amber-100 text-amber-700" sub={`${t('monthToDate')}: ${money(d.month.profit)}`} />
        <Kpi label={t('kpiOrders')} value={d.today.orders} icon={Receipt} cls="bg-sky-100 text-sky-700" sub={`${t('storePickup')} ${d.today.pickup} · ${t('deliveryOpt')} ${d.today.delivery}`} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          [t('avgOrder'), money(d.today.avgOrder)],
          [t('activeOrders'), d.activeOrders],
          [t('customersCount'), d.customers],
          [t('pointsOutstanding'), d.pointsOutstanding.toLocaleString()],
          [t('lowStockItems'), <span className={d.lowStock ? 'text-rose-600' : 'text-emerald-700'}>{d.lowStock}</span>]
        ].map(([l, v]) => (
          <div key={l} className="admin-stat-card bg-white rounded-2xl border border-espresso-200 px-4 py-3">
            <div className="text-lg font-extrabold">{v}</div>
            <div className="text-[11px] font-semibold text-espresso-500">{l}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-extrabold">{t('weekChartTitle')}</h2>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-espresso-600">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-caramel-500" />{t('kpiRevenue')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-espresso-300" />{t('kpiCosts')}</span>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2 sm:gap-3 h-52 items-end" role="img" aria-label={t('weekChartTitle')}>
            {d.days.map(x => {
              const day = new Date(x.date + 'T00:00:00').toLocaleDateString(lang === 'kh' ? 'km-KH' : 'en-US', { weekday: 'short' });
              return (
                <div key={x.date} className="flex flex-col items-center gap-1.5 h-full justify-end group" title={`${x.date}: ${money(x.revenue)} / ${money(x.costs)} · ${x.orders} ${t('ordersLabel')}`}>
                  <div className="text-[10px] font-bold text-espresso-700 opacity-0 group-hover:opacity-100 transition">{money(x.revenue)}</div>
                  <div className="w-full flex items-end justify-center gap-1 flex-1">
                    <div className="w-1/2 max-w-[18px] rounded-t-md bg-caramel-500" style={{ height: `${(x.revenue / maxBar) * 100}%` }} />
                    <div className="w-1/2 max-w-[18px] rounded-t-md bg-espresso-300" style={{ height: `${(x.costs / maxBar) * 100}%` }} />
                  </div>
                  <div className="text-[10px] font-bold text-espresso-500">{day}</div>
                </div>
              );
            })}
          </div>
        </Card>
        <Card>
          <h2 className="text-sm font-extrabold mb-3">{t('topSellers')}</h2>
          <ol className="space-y-2.5">
            {d.topItems.length === 0 && <li className="text-xs text-espresso-500">—</li>}
            {d.topItems.map((it, i) => (
              <li key={it.name} className="flex items-center gap-3">
                <span className={cx('w-6 h-6 rounded-lg text-[11px] font-extrabold flex items-center justify-center', i === 0 ? 'bg-caramel-500 text-white' : 'bg-espresso-100 text-espresso-700')}>{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold truncate">{it.name}</div>
                  <div className="text-[11px] text-espresso-500">{it.qty} × · {money(it.revenue)}</div>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <h2 className="text-sm font-extrabold mb-3">{t('salesByCategory')}</h2>
          <div className="space-y-3">
            {Object.entries(d.salesByCategory).sort((x, y) => y[1] - x[1]).map(([cat, v]) => (
              <div key={cat}>
                <div className="flex justify-between text-xs mb-1"><span className="font-bold">{tCat(cat)}</span><span className="text-espresso-600">{money(v)} · {Math.round((v / catTotal) * 100)}%</span></div>
                <div className="h-2 rounded-full bg-espresso-100"><div className="h-full rounded-full bg-caramel-500" style={{ width: `${(v / catTotal) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-extrabold">{t('todayCosts')}</h2>
            <span className="text-sm font-extrabold text-rose-600">{money(d.today.costs)}</span>
          </div>
          <ul className="divide-y divide-espresso-100 max-h-48 overflow-y-auto thin-scroll">
            {expenses.map(e => (
              <li key={e.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{e.label}</div>
                  <div className="text-[10px] text-espresso-500 uppercase">{e.category} · {timeOf(e.createdAt)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold">{money(e.amount)}</span>
                  <button type="button" onClick={() => deleteExpense(e.id)} className="p-1 text-espresso-400 hover:text-rose-600" aria-label={t('delete')}><X className="w-3.5 h-3.5" /></button>
                </div>
              </li>
            ))}
          </ul>
          <form onSubmit={addExpense} className="grid grid-cols-[1fr_90px_auto] gap-2 mt-3">
            <input name="label" required maxLength={120} placeholder={t('expenseLabel')} className="min-w-0 px-3 py-2 rounded-xl border border-espresso-200 text-xs focus:outline-none focus:border-caramel-500" />
            <input name="amount" required type="number" step="0.01" min="0.01" placeholder="$" className="min-w-0 px-3 py-2 rounded-xl border border-espresso-200 text-xs focus:outline-none focus:border-caramel-500" />
            <button type="submit" className="px-3 py-2 rounded-xl bg-espresso-950 text-white text-xs font-bold" aria-label={t('save')}><Plus className="w-4 h-4" /></button>
            <div className="col-span-3 flex flex-wrap gap-1.5">
              {EXPENSE_CATS.map((c, i) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name="category" value={c} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="block px-2.5 py-1 rounded-lg border border-espresso-200 text-[10px] font-bold uppercase peer-checked:bg-espresso-950 peer-checked:text-white peer-checked:border-espresso-950">{c}</span>
                </label>
              ))}
            </div>
          </form>
        </Card>
      </div>

      <Card>
        <h2 className="text-sm font-extrabold mb-3">{t('recentOrdersTitle')}</h2>
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-xs min-w-[760px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-espresso-500 border-b border-espresso-100">
                {['colCode', 'colCustomer', 'colType', 'colItems', 'colTotal', 'colPayment', 'colStatus', 'colTime'].map(k => <th key={k} className="py-2 pr-3 font-extrabold">{t(k)}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso-100">
              {d.recentOrders.map(o => (
                <tr key={o.id} className="align-top">
                  <td className="py-2.5 pr-3 font-mono font-extrabold">{o.code}</td>
                  <td className="py-2.5 pr-3 font-semibold">{o.customerName}</td>
                  <td className="py-2.5 pr-3"><TypeBadge type={o.type} /></td>
                  <td className="py-2.5 pr-3 text-espresso-700 max-w-[220px]">{o.items.map(i => `${i.qty}× ${i.name}`).join(', ')}</td>
                  <td className="py-2.5 pr-3 font-extrabold">
                    {money(o.total)}
                    {o.discount > 0 && <div className="text-[10px] text-emerald-700 font-semibold">−{money(o.discount)}{o.promoCode ? ` ${o.promoCode}` : ''}</div>}
                  </td>
                  <td className="py-2.5 pr-3"><PaymentBadge order={o} /></td>
                  <td className="py-2.5 pr-3">{o.paymentStatus === 'PAID' ? <StatusBadge status={o.status} /> : <span className="text-espresso-400">—</span>}</td>
                  <td className="py-2.5 text-espresso-500 whitespace-nowrap">{dateTimeOf(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function Kpi({ label, value, icon: Icon, cls, sub }) {
  return (
    <div className="admin-kpi-card bg-white rounded-3xl border border-espresso-200 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-espresso-600">{label}</span>
        <span className={cx('w-9 h-9 rounded-xl flex items-center justify-center', cls)}><Icon className="w-4 h-4" /></span>
      </div>
      <div className="text-3xl font-extrabold text-espresso-950">{value}</div>
      <div className="text-[11px] text-espresso-500">{sub}</div>
    </div>
  );
}
