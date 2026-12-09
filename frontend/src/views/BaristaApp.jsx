import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, BellRing, CheckCheck, Clock, Coffee, Flame, Inbox, ListChecks, LogOut, MapPin, Store } from 'lucide-react';
import { useApp, useLive } from '../context/AppContext.jsx';
import { api } from '../lib/api.js';
import { cx, minutesAgo, money, timeOf } from '../lib/format.js';
import { CloseButton, LangToggle, LiveDot, Logo, ProductImage, TypeBadge } from '../components/ui.jsx';

const COLUMNS = [
  { key: 'pending', title: 'kdsCol1', next: 'making', btn: 'startMaking', icon: Inbox, head: 'bg-sky-50 text-sky-900 border-sky-200', btnCls: 'bg-sky-600 hover:bg-sky-700' },
  { key: 'making', title: 'kdsCol2', next: 'ready', btn: 'markReady', icon: Flame, head: 'bg-amber-50 text-amber-900 border-amber-200', btnCls: 'bg-caramel-500 hover:bg-caramel-600' },
  { key: 'ready', title: 'kdsCol3', next: 'completed', btn: 'completeHandoff', icon: BellRing, head: 'bg-emerald-50 text-emerald-900 border-emerald-200', btnCls: 'bg-emerald-600 hover:bg-emerald-700' }
];

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start(); osc.stop(ctx.currentTime + 0.4);
  } catch { /* browsers block audio until the user interacts */ }
}

export default function BaristaApp() {
  const { t, tCat, user, signOut, toast } = useApp();
  const [orders, setOrders] = useState([]);
  const [menu, setMenu] = useState([]);
  const [showMenu, setShowMenu] = useState(false);
  const [fresh, setFresh] = useState(() => new Set());
  const [busyId, setBusyId] = useState(null);
  const [, setTick] = useState(0);

  const load = useCallback(async () => {
    const [o, m] = await Promise.all([api('/orders'), api('/menu')]);
    setOrders(o);
    setMenu(m);
  }, []);

  const reload = useCallback(() => load().catch(err => toast(err.message, true)), [load, toast]);
  useEffect(() => { reload(); }, [reload]);
  // Re-render every 30 s so "x min ago" stays current.
  useEffect(() => { const i = setInterval(() => setTick(n => n + 1), 30000); return () => clearInterval(i); }, []);

  const upsert = order => setOrders(prev => {
    const i = prev.findIndex(o => o.id === order.id);
    if (i < 0) return [order, ...prev];
    const next = [...prev];
    next[i] = order;
    return next;
  });

  useLive(msg => {
    switch (msg.type) {
      case 'NEW_PAID_ORDER':
        upsert(msg.payload);
        setFresh(s => new Set(s).add(msg.payload.id));
        setTimeout(() => setFresh(s => { const n = new Set(s); n.delete(msg.payload.id); return n; }), 3000);
        beep();
        toast(t('newOrderArrived', { code: msg.payload.code }));
        break;
      case 'ORDER_STATUS_CHANGED':
        upsert(msg.payload);
        break;
      case 'MENU_UPDATED':
        api('/menu').then(setMenu).catch(() => {});
        break;
      case 'DATA_RESET':
        reload();
        break;
    }
  });

  const advance = async (order, next) => {
    setBusyId(order.id);
    try {
      upsert(await api(`/orders/${order.id}/status`, { method: 'PATCH', body: { status: next } }));
    } catch (err) {
      toast(err.message, true);
      reload();
    } finally {
      setBusyId(null);
    }
  };

  const toggleSoldOut = async p => {
    try {
      const updated = await api(`/menu/${p.id}`, { method: 'PATCH', body: { soldOut: !p.soldOut } });
      setMenu(prev => prev.map(x => (x.id === p.id ? updated : x)));
      toast(`${p.name}: ${updated.soldOut ? t('soldOutBtn') : t('available')}`);
    } catch (err) {
      toast(err.message, true);
    }
  };

  const count = k => orders.filter(o => o.status === k).length;
  const stats = [
    [t('kdsCol1'), count('pending'), Inbox, 'text-sky-700 bg-sky-100'],
    [t('kdsCol2'), count('making'), Flame, 'text-amber-700 bg-amber-100'],
    [t('trackStep3'), count('ready'), BellRing, 'text-emerald-700 bg-emerald-100'],
    [t('completedToday'), count('completed'), CheckCheck, 'text-espresso-700 bg-espresso-100']
  ];

  return (
    <>
      <header className="bg-espresso-950 text-white sticky top-0 z-30">
        <div className="max-w-[1500px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <Logo dark />
            <div className="hidden md:block border-l border-white/15 pl-4 leading-tight">
              <div className="text-sm font-extrabold">{t('baristaTitle')}</div>
              <div className="text-[11px] text-espresso-300">{t('baristaSub')}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <LiveDot dark />
            <button type="button" onClick={() => setShowMenu(v => !v)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold">
              <ListChecks className="w-4 h-4" /><span className="hidden sm:inline">{t('menuAvailability')}</span>
            </button>
            <LangToggle dark />
            <span className="hidden sm:inline text-xs text-espresso-300">{user.name}</span>
            <button type="button" onClick={() => signOut()} className="p-2 rounded-lg text-amber-300 hover:bg-white/10" title={t('signOut')} aria-label={t('signOut')}><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
      </header>

      <main className="max-w-[1500px] mx-auto p-4 sm:p-6 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map(([label, n, Icon, cls]) => (
            <div key={label} className="staff-stat-card bg-white rounded-2xl border border-espresso-200 p-4 flex items-center gap-3">
              <span className={cx('w-10 h-10 rounded-xl flex items-center justify-center', cls)}><Icon className="w-5 h-5" /></span>
              <div><div className="text-2xl font-extrabold leading-none">{n}</div><div className="text-[11px] font-bold text-espresso-500 mt-1">{label}</div></div>
            </div>
          ))}
        </div>

        {showMenu && (
          <div className="bg-white rounded-3xl border border-espresso-200 p-5 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-extrabold text-sm">{t('menuAvailability')}</h2>
                <p className="text-[11px] text-espresso-500">{t('menuAvailabilitySub')}</p>
              </div>
              <CloseButton onClick={() => setShowMenu(false)} />
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {menu.map(p => (
                <button key={p.id} type="button" onClick={() => toggleSoldOut(p)}
                  className={cx('staff-menu-button flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition', p.soldOut ? 'border-rose-200 bg-rose-50' : 'border-espresso-200 hover:border-caramel-500')}>
                  <ProductImage product={p} className="staff-product-image w-10 h-10 rounded-lg shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold truncate">{p.name}</span>
                    <span className="block text-[10px] text-espresso-500">{tCat(p.category)}</span>
                  </span>
                  <span className={cx('shrink-0 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full', p.soldOut ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800')}>{p.soldOut ? t('soldOutBtn') : t('available')}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-4 sm:gap-5 items-start">
          {COLUMNS.map(col => {
            // Oldest first: the barista works the queue in order.
            const list = orders.filter(o => o.status === col.key).sort((a, b) => new Date(a.paidAt || a.createdAt) - new Date(b.paidAt || b.createdAt));
            const Icon = col.icon;
            return (
              <section key={col.key} className="staff-board-column bg-white rounded-3xl border border-espresso-200 overflow-hidden">
                <div className={cx('flex items-center justify-between px-4 py-3 border-b', col.head)}>
                  <h2 className="font-extrabold text-xs uppercase tracking-wider flex items-center gap-2"><Icon className="w-4 h-4" />{t(col.title)}</h2>
                  <span className="text-xs font-extrabold bg-white/80 px-2 py-0.5 rounded-full">{list.length}</span>
                </div>
                <div className="p-3 space-y-3 min-h-[200px] max-h-[calc(100vh-260px)] overflow-y-auto thin-scroll">
                  {list.length === 0
                    ? <div className="text-center py-12 text-xs text-espresso-400"><Coffee className="w-6 h-6 mx-auto mb-2 opacity-50" />{t('emptyColumn')}</div>
                    : list.map(o => <OrderCard key={o.id} order={o} col={col} fresh={fresh.has(o.id)} busy={busyId === o.id} onAdvance={() => advance(o, col.next)} />)}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </>
  );
}

function OrderCard({ order: o, col, fresh, busy, onAdvance }) {
  const { t } = useApp();
  const mins = minutesAgo(o.paidAt || o.createdAt);
  const late = col.key !== 'ready' && mins >= 10;
  const isPickup = o.type === 'pickup';
  return (
    <article className={cx('order-card-3d rounded-2xl border bg-espresso-50 p-4 space-y-3', late ? 'border-rose-300' : 'border-espresso-200', fresh && 'new-order')}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono font-extrabold text-sm bg-espresso-950 text-caramel-400 px-2.5 py-0.5 rounded-lg">{o.code}</span>
        <TypeBadge type={o.type} />
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold text-espresso-900">{o.customerName}</span>
        <span className={cx('flex items-center gap-1', late ? 'text-rose-600 font-extrabold' : 'text-espresso-500')}>
          <Clock className="w-3 h-3" />{mins < 1 ? t('justNow') : t('minAgo', { n: mins })} · {timeOf(o.paidAt || o.createdAt)}
        </span>
      </div>
      <ul className="space-y-1.5">
        {o.items.map((i, n) => (
          <li key={n} className="bg-white rounded-xl border border-espresso-100 px-3 py-2">
            <div className="text-sm font-extrabold text-espresso-950"><span className="text-caramel-600">{i.qty}×</span> {i.name}</div>
            {i.details && i.details !== 'Standard' && <div className="text-[11px] text-espresso-600 mt-0.5">{i.details}</div>}
          </li>
        ))}
      </ul>
      {!isPickup && o.deliveryLocation && <div className="text-[11px] text-purple-900 bg-purple-50 rounded-lg px-2.5 py-1.5 flex gap-1.5"><MapPin className="w-3.5 h-3.5 shrink-0" />{o.deliveryLocation}</div>}
      {isPickup && o.pickupNote && <div className="text-[11px] text-amber-900 bg-amber-50 rounded-lg px-2.5 py-1.5 flex gap-1.5"><Store className="w-3.5 h-3.5 shrink-0" />{o.pickupNote}</div>}
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1"><BadgeCheck className="w-3.5 h-3.5" />KHQR {money(o.total)}</span>
        <button type="button" disabled={busy} onClick={onAdvance} className={cx('admin-action px-3.5 py-2 rounded-xl text-white text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-60', col.btnCls)}>
          {t(col.btn)}<ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </article>
  );
}
