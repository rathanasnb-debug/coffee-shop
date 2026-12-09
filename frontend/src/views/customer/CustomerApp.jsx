import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Search, ShoppingBag, Star, UserRound } from 'lucide-react';
import { useApp, useLive } from '../../context/AppContext.jsx';
import { api } from '../../lib/api.js';
import { money } from '../../lib/format.js';
import { cartTotals, priceLine } from '../../lib/pricing.js';
import { LangToggle, LiveDot, Logo } from '../../components/ui.jsx';
import { LiveTracker, HeroAndRewards, ModePill, CategoryChips, MenuGrid } from './Storefront.jsx';
import CartPanel from './CartPanel.jsx';
import ProductModal from './ProductModal.jsx';
import KhqrModal from './KhqrModal.jsx';
import OrdersModal from './OrdersModal.jsx';
import Modal from '../../components/Modal.jsx';

const CustomerCtx = createContext(null);
export const useCustomer = () => useContext(CustomerCtx);

function loadCart() {
  try { return JSON.parse(sessionStorage.getItem('roast_cart') || '[]'); } catch { return []; }
}

// All customer-side state and actions live here and are shared via context.
function useCustomerStore() {
  const app = useApp();
  const { config, user, setUser, toast, t, lang } = app;
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState(loadCart);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [fulfillment, setFulfillment] = useState('pickup');
  const [deliveryDraft, setDeliveryDraft] = useState(user.address || '');
  const [pickupNoteDraft, setPickupNoteDraft] = useState('');
  const [promo, setPromo] = useState(null);
  const [promoInput, setPromoInput] = useState('');
  const [redeem, setRedeem] = useState(false);
  const [payment, setPayment] = useState(null);
  const [paying, setPaying] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [productId, setProductId] = useState(null);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const paymentRef = useRef(null);
  paymentRef.current = payment;

  useEffect(() => { sessionStorage.setItem('roast_cart', JSON.stringify(cart)); }, [cart]);

  const loadData = useCallback(async () => {
    const [m, o] = await Promise.all([api('/menu'), api('/orders')]);
    setMenu(m);
    setOrders(o);
  }, []);

  useEffect(() => { loadData().catch(err => toast(err.message, true)); }, [loadData, toast]);

  // Re-price the bag whenever the menu changes; drop items that were deleted.
  useEffect(() => {
    if (!menu.length) return;
    setCart(prev => {
      const next = prev.filter(i => menu.some(p => p.id === i.productId)).map(i => {
        const p = menu.find(x => x.id === i.productId);
        return { ...i, name: p.name, category: p.category, ...priceLine(p, i.selections, i.qty, config.optionGroups) };
      });
      if (next.length !== prev.length) toast(lang === 'kh' ? 'មុខទំនិញខ្លះត្រូវបានដកចេញពីម៉ឺនុយ។' : 'Some items were removed from the menu.', true);
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu]);

  const totals = useMemo(
    () => cartTotals({ cart, fulfillment, promo, redeem, points: user.points, config }),
    [cart, fulfillment, promo, redeem, user.points, config]
  );

  const addToCart = useCallback((product, selections, qty) => {
    const line = priceLine(product, selections, qty, config.optionGroups);
    const key = JSON.stringify(line.selections);
    setCart(prev => {
      const existing = prev.find(i => i.productId === product.id && JSON.stringify(i.selections) === key);
      if (existing) return prev.map(i => (i === existing ? { ...i, qty: Math.min(20, i.qty + qty) } : i));
      return [...prev, { cartId: Date.now() + Math.floor(Math.random() * 1000), productId: product.id, name: product.name, category: product.category, ...line }];
    });
  }, [config.optionGroups]);

  const changeQty = (cartId, delta) => setCart(prev => prev
    .map(i => (i.cartId === cartId ? { ...i, qty: Math.min(20, i.qty + delta) } : i))
    .filter(i => i.qty > 0));
  const removeItem = cartId => setCart(prev => prev.filter(i => i.cartId !== cartId));

  const openCart = () => setCartOpen(true);
  const flashOrderMethod = () => { setCartOpen(true); setFlashKey(k => k + 1); };

  const applyPromo = async code => {
    code = String(code || '').trim();
    if (!code) return;
    try {
      const p = await api('/promos/validate', { method: 'POST', body: { code } });
      setPromo(p);
      setPromoInput(p.code);
      toast(t('promoApplied', { code: p.code, pct: p.discount }));
    } catch (err) {
      toast(err.message, true);
    }
  };

  const checkout = async () => {
    if (!cart.length || paying) return;
    const location = fulfillment === 'delivery' ? deliveryDraft.trim() : '';
    if (fulfillment === 'delivery' && !location) {
      toast(lang === 'kh' ? 'សូមបញ្ចូល ឬជ្រើសរើសទីតាំងដឹកជញ្ជូនរបស់អ្នកជាមុនសិន។' : 'Please type, use current location, or tap a spot for delivery.', true);
      flashOrderMethod();
      return;
    }
    setPaying(true);
    try {
      const res = await api('/orders/checkout', {
        method: 'POST',
        body: {
          items: cart.map(i => ({ productId: i.productId, selections: i.selections, qty: i.qty })),
          type: fulfillment,
          pickupNote: fulfillment === 'pickup' ? pickupNoteDraft.trim() : '',
          deliveryLocation: location,
          promoCode: promo?.code || null,
          redeemPoints: redeem && user.points >= config.redeemPoints
        }
      });
      setPayment(res);
    } catch (err) {
      toast(err.message, true);
      if (/sold out|no longer/i.test(err.message)) api('/menu').then(setMenu).catch(() => {});
    } finally {
      setPaying(false);
    }
  };

  /** Called once per payment, from polling, the simulate button, or a live event. */
  const completePayment = useCallback(async res => {
    const current = paymentRef.current;
    if (!current) return;
    paymentRef.current = null;
    setPayment(null);
    const pts = res.ptsEarned ?? res.order?.pointsEarned ?? 0;
    const code = res.order?.code || current.order.code;
    setCart([]);
    setPromo(null);
    setPromoInput('');
    setRedeem(false);
    setPickupNoteDraft('');
    setCartOpen(false);
    try {
      const [me, o] = await Promise.all([api('/auth/me'), api('/orders')]);
      setUser(me);
      setOrders(o);
      setDeliveryDraft(me.address || '');
    } catch { /* data refreshes on the next live event */ }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast(lang === 'kh' ? `បានទូទាត់ KHQR! ការកុម្ម៉ង់ ${code} បានផ្ញើទៅអ្នកឆុងកាហ្វេ (+${pts} ពិន្ទុ)។` : `KHQR Paid! Order ${code} sent to Barista (+${pts} pts).`);
  }, [lang, setUser, toast]);

  const cancelPayment = async () => {
    const p = paymentRef.current;
    paymentRef.current = null;
    setPayment(null);
    if (p) await api(`/orders/${p.order.id}/cancel`, { method: 'POST' }).catch(() => {});
  };

  const reorder = order => {
    let added = 0;
    for (const line of order.items) {
      const p = menu.find(x => x.id === line.productId);
      if (!p || p.soldOut) continue;
      addToCart(p, line.selections || {}, line.qty);
      added++;
    }
    setOrdersOpen(false);
    toast(added ? `${order.code} → ${t('secYourItems')}` : t('soldOutBtn'), !added);
    if (added) openCart();
  };

  useLive(msg => {
    switch (msg.type) {
      case 'NEW_PAID_ORDER':
        if (paymentRef.current && msg.payload.id === paymentRef.current.order.id) {
          completePayment({ order: msg.payload, ptsEarned: msg.payload.pointsEarned });
        }
        break;
      case 'ORDER_STATUS_CHANGED':
        setOrders(prev => {
          const i = prev.findIndex(o => o.id === msg.payload.id);
          if (i < 0) return [msg.payload, ...prev];
          const next = [...prev];
          next[i] = msg.payload;
          return next;
        });
        if (msg.payload.status === 'ready') {
          toast(`${msg.payload.code}: ${msg.payload.type === 'pickup' ? t('readyPickup') : t('readyDelivery')}`);
        }
        break;
      case 'USER_UPDATED':
        setUser(u => ({ ...u, ...msg.payload }));
        break;
      case 'MENU_UPDATED':
      case 'DATA_RESET':
        api('/menu').then(setMenu).catch(() => {});
        if (msg.type === 'DATA_RESET') loadData().catch(() => {});
        break;
    }
  });

  return {
    menu, orders, cart, category, setCategory, search, setSearch, sort, setSort,
    fulfillment, setFulfillment, deliveryDraft, setDeliveryDraft, pickupNoteDraft, setPickupNoteDraft,
    promo, setPromo, promoInput, setPromoInput, redeem, setRedeem, payment, paying, totals,
    cartOpen, setCartOpen, openCart, flashKey, flashOrderMethod, productId, setProductId, ordersOpen, setOrdersOpen,
    addToCart, changeQty, removeItem, applyPromo, checkout, completePayment, cancelPayment, reorder
  };
}

export default function CustomerApp() {
  const store = useCustomerStore();
  const { t, user, signOut } = useApp();
  const [accountOpen, setAccountOpen] = useState(false);
  const product = store.menu.find(p => p.id === store.productId);

  return (
    <CustomerCtx.Provider value={store}>
      <header className="bg-white/95 backdrop-blur border-b border-espresso-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Logo />
            <span className="hidden md:inline text-[11px] font-semibold text-espresso-500 border-l border-espresso-200 pl-3">{t('custTagline')}</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline-flex"><LiveDot /></span>
            <LangToggle />
            <span className="header-action inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
              <Star className="w-3 h-3" />{user.points} {t('pts')}
            </span>
            <button type="button" onClick={() => setAccountOpen(true)} className="inline-flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-espresso-50" aria-label={t('accountTitle')}>
              <span className="w-8 h-8 rounded-full bg-espresso-950 text-white flex items-center justify-center font-extrabold text-xs">{user.name.slice(0, 1).toUpperCase()}</span>
              <span className="hidden lg:block text-left max-w-28">
                <span className="block text-xs font-extrabold text-espresso-950 truncate">{user.name}</span>
                <span className="block text-[10px] text-espresso-500 truncate">{user.emailOrPhone}</span>
              </span>
            </button>
            <button type="button" onClick={() => signOut()} className="p-2 rounded-lg text-espresso-600 hover:text-rose-600 hover:bg-rose-50" title={t('signOut')} aria-label={t('signOut')}>
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 pb-28 lg:pb-10 grid lg:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <LiveTracker />
          <HeroAndRewards />
          <section className="space-y-4">
            <ModePill />
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-espresso-400" />
                <input type="search" value={store.search} onChange={e => store.setSearch(e.target.value)} placeholder={t('searchPlaceholder')}
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white border border-espresso-200 text-sm focus:outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-500/20" />
              </label>
              <select value={store.sort} onChange={e => store.setSort(e.target.value)} className="px-4 py-3 rounded-2xl bg-white border border-espresso-200 text-sm font-semibold focus:outline-none focus:border-caramel-500">
                <option value="featured">{t('sortFeatured')}</option>
                <option value="low">{t('sortLowHigh')}</option>
                <option value="high">{t('sortHighLow')}</option>
              </select>
            </div>
            <CategoryChips />
            <MenuGrid />
          </section>
        </div>

        <div id="cart-shell" className={store.cartOpen ? 'open' : ''} onClick={e => { if (e.target === e.currentTarget) store.setCartOpen(false); }}>
          <div className="cart-sheet"><CartPanel /></div>
        </div>
      </main>

      {store.totals.count > 0 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 p-3 bg-gradient-to-t from-espresso-50 via-espresso-50/90">
          <button type="button" onClick={store.openCart} className="w-full flex items-center justify-between px-5 py-3.5 rounded-2xl bg-espresso-950 text-white shadow-xl">
            <span className="flex items-center gap-2 text-sm font-extrabold"><ShoppingBag className="w-4 h-4 text-caramel-400" />{t('viewBag')} · {store.totals.count} {t('itemsCount')}</span>
            <span className="text-sm font-extrabold">{money(store.totals.total)}</span>
          </button>
        </div>
      )}

      {product && !product.soldOut && <ProductModal product={product} onClose={() => store.setProductId(null)} />}
      {store.payment && <KhqrModal />}
      {store.ordersOpen && <OrdersModal />}
      {accountOpen && (
        <Modal onClose={() => setAccountOpen(false)}>
          <div className="p-5 space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 rounded-2xl bg-espresso-950 text-white flex items-center justify-center">
                <UserRound className="w-6 h-6" />
              </span>
              <div>
                <div className="font-serif text-xl font-extrabold text-espresso-950">{t('accountTitle')}</div>
                <div className="text-xs text-espresso-500">{t('accountSub')}</div>
              </div>
            </div>
            <div className="rounded-2xl border border-espresso-200 divide-y divide-espresso-100">
              <div className="p-4"><div className="text-[10px] uppercase font-extrabold text-espresso-500">{t('fullName')}</div><div className="text-sm font-bold text-espresso-950 mt-1">{user.name}</div></div>
              <div className="p-4"><div className="text-[10px] uppercase font-extrabold text-espresso-500">{t('emailOrPhone')}</div><div className="text-sm font-bold text-espresso-950 mt-1 break-all">{user.emailOrPhone}</div></div>
              <div className="grid grid-cols-2 divide-x divide-espresso-100">
                <div className="p-4"><div className="text-[10px] uppercase font-extrabold text-espresso-500">{t('points')}</div><div className="text-lg font-extrabold text-caramel-700 mt-1">{user.points}</div></div>
                <div className="p-4"><div className="text-[10px] uppercase font-extrabold text-espresso-500">{t('ordersLabel')}</div><div className="text-lg font-extrabold text-espresso-950 mt-1">{store.orders.length}</div></div>
              </div>
            </div>
            <button type="button" onClick={() => { setAccountOpen(false); store.setOrdersOpen(true); }} className="w-full py-3 rounded-2xl bg-espresso-950 text-white text-sm font-extrabold">
              {t('myOrders')}
            </button>
          </div>
        </Modal>
      )}
    </CustomerCtx.Provider>
  );
}
