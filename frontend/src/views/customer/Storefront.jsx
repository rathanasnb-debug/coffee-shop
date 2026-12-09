import { useMemo } from 'react';
import { Award, Bike, ChevronRight, Flame, MapPin, PartyPopper, Plus, SearchX, Store, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useCustomer } from './CustomerApp.jsx';
import { cx, money } from '../../lib/format.js';
import { ProductImage, TypeBadge } from '../../components/ui.jsx';

export function LiveTracker() {
  const { t } = useApp();
  const { orders, setOrdersOpen } = useCustomer();
  const recentCutoff = Date.now() - 30 * 60000;
  const active = orders.find(o => o.status !== 'completed' || new Date(o.updatedAt).getTime() > recentCutoff);
  if (!active) return null;

  const stepIdx = active.status === 'pending' ? 1 : active.status === 'making' ? 2 : 3;
  const isPickup = active.type === 'pickup';
  const msg = active.status === 'completed' ? t('completedMsg') : active.status === 'ready' ? (isPickup ? t('readyPickup') : t('readyDelivery')) : '';

  return (
    <div className="bg-white rounded-3xl border-2 border-caramel-500/40 p-5 shadow-sm space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <span className="text-xs font-extrabold uppercase tracking-wider text-espresso-950">{t('liveOrderBadge')}</span>
          <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-espresso-950 text-caramel-400">{active.code}</span>
          <TypeBadge type={active.type} />
        </div>
        <button type="button" onClick={() => setOrdersOpen(true)} className="text-xs font-bold text-caramel-600 hover:underline flex items-center gap-1">
          <span>{t('viewAllOrders')} ({orders.length})</span><ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="text-xs text-espresso-600 flex flex-wrap items-center justify-between gap-2">
        <span>{active.items.map((i, n) => <strong key={n}>{n > 0 && ', '}{i.qty}× {i.name}</strong>)}</span>
        {!isPickup && active.deliveryLocation && <span className="text-espresso-700 font-semibold flex items-center gap-1"><MapPin className="w-3 h-3 text-caramel-600" />{active.deliveryLocation}</span>}
        {isPickup && active.pickupNote && <span className="text-espresso-700 font-semibold flex items-center gap-1"><Store className="w-3 h-3 text-caramel-600" />{active.pickupNote}</span>}
      </div>
      <div className="grid grid-cols-3 gap-2 pt-1">
        {['trackStep1', 'trackStep2', 'trackStep3'].map((key, i) => {
          const n = i + 1;
          return (
            <div key={key} className="space-y-1.5">
              <div className={cx('h-2 rounded-full transition-colors', stepIdx >= n ? 'bg-emerald-500' : 'bg-espresso-200')} />
              <div className={cx('text-[11px] font-bold', stepIdx >= n ? (n === 3 ? 'text-emerald-700' : 'text-espresso-950') : 'text-espresso-400')}>{t(key)}</div>
            </div>
          );
        })}
      </div>
      {msg && <div className="text-xs font-bold text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2 flex items-center gap-2"><PartyPopper className="w-4 h-4" />{msg}</div>}
    </div>
  );
}

export function HeroAndRewards() {
  const { t, user, config } = useApp();
  const { applyPromo, openCart } = useCustomer();
  const { redeemPoints } = config;
  const pts = user.points;
  const progress = pts >= redeemPoints ? 100 : Math.round(((pts % redeemPoints) / redeemPoints) * 100);

  return (
    <section className="grid md:grid-cols-3 gap-4">
      <div className="hero-3d md:col-span-2 relative overflow-hidden rounded-3xl bg-espresso-950 text-white p-6 sm:p-7">
        <img src="https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=60" alt="" className="absolute inset-0 w-full h-full object-cover opacity-20" onError={e => e.currentTarget.remove()} />
        <div className="relative space-y-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider bg-caramel-500/25 text-caramel-400 px-3 py-1 rounded-full">
            <Zap className="w-3.5 h-3.5" />{t('skipLine')}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-extrabold leading-tight">{t('heroTitle')}</h1>
          <p className="text-xs sm:text-sm text-espresso-200">
            {t('promoHintPrefix')}{' '}
            <button type="button" onClick={async () => { await applyPromo('ROAST20'); openCart(); }} className="font-mono font-extrabold text-caramel-400 bg-white/10 px-2 py-0.5 rounded-md hover:bg-white/20">ROAST20</button>{' '}
            {t('promoHintSuffix')}
          </p>
        </div>
      </div>
      <div className="rewards-3d rounded-3xl bg-white border border-espresso-200 p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-espresso-600">{t('memberRewards')}</span>
          <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center"><Award className="w-4 h-4" /></span>
        </div>
        <div>
          <div className="font-serif text-4xl font-extrabold text-espresso-950">{pts}<span className="text-sm font-sans font-bold text-espresso-500 ml-1">{t('pts')}</span></div>
          <div className="text-[11px] text-espresso-600 mt-1">{user.name}</div>
        </div>
        <div className="space-y-1.5">
          <div className="h-2 rounded-full bg-espresso-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-caramel-400 to-caramel-600" style={{ width: `${progress}%` }} /></div>
          <div className={cx('text-[11px] font-semibold', pts >= redeemPoints ? 'text-emerald-700' : 'text-espresso-600')}>
            {pts >= redeemPoints ? t('rewardsReady') : t('rewardsProgress', { n: redeemPoints - (pts % redeemPoints) })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ModePill() {
  const { t } = useApp();
  const { fulfillment, flashOrderMethod } = useCustomer();
  const pickup = fulfillment === 'pickup';
  const Icon = pickup ? Store : Bike;
  return (
    <div className="inline-flex items-center gap-2 bg-white border border-espresso-200 rounded-full pl-3 pr-1 py-1 text-xs font-bold text-espresso-800">
      <Icon className="w-3.5 h-3.5 text-caramel-600" />
      <span>{pickup ? t('modePillPickup') : t('modePillDelivery')}</span>
      <button type="button" onClick={flashOrderMethod} className="px-2.5 py-1 rounded-full bg-espresso-100 hover:bg-espresso-950 hover:text-white transition">{t('changeMode')}</button>
    </div>
  );
}

export function CategoryChips() {
  const { config, tCat } = useApp();
  const { category, setCategory } = useCustomer();
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
      {['All', ...config.categories].map(cat => (
        <button key={cat} type="button" onClick={() => setCategory(cat)}
          className={cx('shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition', category === cat ? 'bg-espresso-950 text-white border-espresso-950' : 'bg-white text-espresso-700 border-espresso-200 hover:border-caramel-500')}>
          {tCat(cat)}
        </button>
      ))}
    </div>
  );
}

export function MenuGrid() {
  const { t, tCat } = useApp();
  const { menu, category, search, sort, setProductId } = useCustomer();

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    let l = menu.filter(p => (category === 'All' || p.category === category) && (!q || `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q)));
    if (sort === 'low') l = [...l].sort((a, b) => a.price - b.price);
    else if (sort === 'high') l = [...l].sort((a, b) => b.price - a.price);
    else l = [...l].sort((a, b) => (b.featured - a.featured) || (a.soldOut - b.soldOut) || (a.sortOrder - b.sortOrder));
    return l;
  }, [menu, category, search, sort]);

  if (!list.length) {
    return (
      <div className="text-center py-16 rounded-3xl border border-dashed border-espresso-300 text-sm text-espresso-500">
        <SearchX className="w-8 h-8 mx-auto mb-2 opacity-60" />{t('noResults')}
      </div>
    );
  }
  return (
    <div className="perspective-grid grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
      {list.map(p => (
        <article key={p.id}
          onPointerMove={e => {
            if (p.soldOut) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const px = (e.clientX - rect.left) / rect.width - 0.5;
            const py = (e.clientY - rect.top) / rect.height - 0.5;
            e.currentTarget.style.setProperty('--card-rx', `${(-py * 8).toFixed(2)}deg`);
            e.currentTarget.style.setProperty('--card-ry', `${(px * 9).toFixed(2)}deg`);
          }}
          onPointerLeave={e => {
            e.currentTarget.style.setProperty('--card-rx', '0deg');
            e.currentTarget.style.setProperty('--card-ry', '0deg');
          }}
          className={cx('menu-card group bg-white rounded-3xl border border-espresso-200 overflow-hidden flex flex-col', p.soldOut ? 'opacity-70' : '')}>
          <div className="product-visual relative overflow-hidden">
            <ProductImage product={p} className="h-32 sm:h-40 w-full" />
            {p.featured && <span className="absolute top-2.5 left-2.5 text-[10px] font-extrabold uppercase bg-white/95 text-caramel-600 px-2 py-0.5 rounded-full flex items-center gap-1"><Flame className="w-3 h-3" />{t('popular')}</span>}
            {p.soldOut && <span className="absolute inset-0 bg-espresso-950/45 flex items-center justify-center"><span className="text-[11px] font-extrabold uppercase bg-white text-rose-600 px-3 py-1 rounded-full">{t('soldOutBtn')}</span></span>}
          </div>
          <div className="menu-card-copy p-3 sm:p-4 flex-1 flex flex-col gap-2">
            <div className="flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-espresso-400">{tCat(p.category)}</div>
              <h3 className="font-bold text-sm text-espresso-950 leading-snug mt-0.5">{p.name}</h3>
              <p className="hidden sm:block text-xs text-espresso-500 mt-1 line-clamp-2">{p.description}</p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-extrabold text-sm text-espresso-950">{money(p.price)}</span>
              <button type="button" disabled={p.soldOut} onClick={() => setProductId(p.id)}
                className={cx('inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold transition', p.soldOut ? 'bg-espresso-100 text-espresso-400' : 'bg-espresso-950 text-white hover:bg-caramel-600')}>
                {p.soldOut ? t('soldOutBtn') : <><Plus className="w-3.5 h-3.5" />{t('addBtn')}</>}
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
