import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck, Bike, Briefcase, Building2, Check, Coffee, GraduationCap, Home, Landmark, LocateFixed,
  MapPin, QrCode, ShoppingBag, Sparkles, Store, TicketPercent, Trash2, Trees, Wallet, X
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useCustomer } from './CustomerApp.jsx';
import { cx, money } from '../../lib/format.js';
import { QUICK_LOCATION_CHIPS, PICKUP_SPOT_CHIPS } from '../../lib/i18n.js';

const CHIP_ICONS = { briefcase: Briefcase, home: Home, 'graduation-cap': GraduationCap, trees: Trees, 'shopping-bag': ShoppingBag, 'building-2': Building2, landmark: Landmark };

// Structure follows the mockup's buildCartHTML: items, order method, rewards, payment, summary.
export default function CartPanel() {
  const { t, user, config } = useApp();
  const s = useCustomer();
  const tt = s.totals;
  const canRedeem = user.points >= config.redeemPoints;

  return (
    <div className="bg-white rounded-3xl border border-espresso-200 p-5 shadow-xs space-y-5">
      <div className="flex items-center justify-between border-b border-espresso-100 pb-3">
        <h3 className="font-serif font-bold text-lg text-espresso-950">{t('yourPreOrder')}</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">{tt.count} {t('itemsCount')}</span>
          <button type="button" onClick={() => s.setCartOpen(false)} className="cart-close p-1.5 rounded-lg hover:bg-espresso-100" aria-label={t('close')}><X className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Your items */}
      <div className="space-y-2.5">
        <SectionTitle icon={ShoppingBag} label={t('secYourItems')} />
        <div className="space-y-2.5 max-h-60 overflow-y-auto thin-scroll pr-1">
          {s.cart.length === 0 ? (
            <div className="text-center py-6 px-3 rounded-2xl bg-espresso-50 border border-dashed border-espresso-200 text-espresso-400 text-xs">
              <Coffee className="w-6 h-6 mx-auto mb-1.5 opacity-60" />{t('emptyBag')}
            </div>
          ) : s.cart.map(item => (
            <div key={item.cartId} className="p-3 rounded-2xl bg-espresso-50 border border-espresso-100 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-espresso-950">{item.name}</div>
                  <div className="text-[11px] text-espresso-500 mt-0.5">{item.details}</div>
                </div>
                <span className="text-xs font-extrabold text-espresso-950 shrink-0">{money(item.unitPrice * item.qty)}</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-espresso-200/60">
                <div className="inline-flex items-center gap-2 bg-white border border-espresso-200 rounded-lg px-1.5 py-0.5">
                  <button type="button" onClick={() => s.changeQty(item.cartId, -1)} className="w-5 h-5 flex items-center justify-center text-espresso-700 hover:text-rose-600 font-bold" aria-label="−">−</button>
                  <span className="text-xs font-extrabold text-espresso-950 min-w-[14px] text-center">{item.qty}</span>
                  <button type="button" onClick={() => s.changeQty(item.cartId, 1)} className="w-5 h-5 flex items-center justify-center text-espresso-700 hover:text-caramel-600 font-bold" aria-label="+">+</button>
                </div>
                <button type="button" onClick={() => s.removeItem(item.cartId)} className="text-espresso-400 hover:text-rose-600 p-1" aria-label={t('remove')}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <OrderMethod />

      {/* Rewards & promo */}
      <div className="space-y-2.5 pt-3 border-t border-espresso-100">
        <SectionTitle icon={TicketPercent} label={t('secRewardsPromo')} />
        {s.promo ? (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            <span className="flex items-center gap-1.5"><BadgeCheck className="w-4 h-4" />{t('promoApplied', { code: s.promo.code, pct: s.promo.discount })}</span>
            <button type="button" onClick={() => { s.setPromo(null); s.setPromoInput(''); }} className="text-emerald-700 hover:text-rose-600 underline">{t('remove')}</button>
          </div>
        ) : (
          <form onSubmit={e => { e.preventDefault(); s.applyPromo(s.promoInput); }} className="flex gap-2">
            <input value={s.promoInput} onChange={e => s.setPromoInput(e.target.value)} maxLength={20} placeholder={t('promoPlaceholder')}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-espresso-200 text-xs font-mono uppercase focus:outline-none focus:border-caramel-500" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-espresso-950 hover:bg-espresso-800 text-white text-xs font-bold">{t('applyBtn')}</button>
          </form>
        )}
        <label className={cx('flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border', canRedeem ? 'border-espresso-200 bg-white cursor-pointer hover:border-caramel-500' : 'border-dashed border-espresso-200 bg-espresso-50 text-espresso-400')}>
          <span className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={s.redeem && canRedeem} disabled={!canRedeem} onChange={e => s.setRedeem(e.target.checked)} className="w-4 h-4 accent-amber-600" />
            {canRedeem ? t('redeemPtsLabel') : t('redeemNeedPts')}
          </span>
          <span className="text-[11px] font-extrabold text-amber-800">{user.points} {t('pts')}</span>
        </label>
      </div>

      {/* Payment method */}
      <div className="space-y-2.5 pt-3 border-t border-espresso-100">
        <SectionTitle icon={Wallet} label={t('secPaymentMethod')} />
        <div className="flex items-center gap-3 p-3 rounded-2xl border-2 border-rose-500/70 bg-rose-50/60">
          <span className="w-11 h-11 rounded-xl bg-rose-600 text-white flex items-center justify-center font-extrabold text-[10px] tracking-tight shrink-0">KHQR</span>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-extrabold text-espresso-950">{t('khqrTitle')}</div>
            <div className="text-[10px] text-espresso-600 leading-snug">{t('khqrSubtitle')}</div>
          </div>
          <span className="w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0"><Check className="w-2.5 h-2.5" /></span>
        </div>
      </div>

      {/* Summary */}
      <div className="space-y-1.5 pt-3 border-t border-espresso-100 text-xs">
        <Row label={t('subtotal')} value={money(tt.subtotal)} />
        <Row label={t('deliveryFee')} value={tt.deliveryFee ? money(tt.deliveryFee) : <span className="text-emerald-700 font-bold">{t('freeLabel')}</span>} />
        {tt.discount > 0 && <Row label={t('savings')} value={<span className="text-emerald-700 font-bold">−{money(tt.discount)}</span>} />}
        <div className="flex items-center justify-between pt-2 text-base font-extrabold text-espresso-950">
          <span>{t('total')}</span><span>{money(tt.total)}</span>
        </div>
        {s.cart.length > 0 && <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1"><Sparkles className="w-3 h-3" />{t('earnPtsPrefix')}{tt.ptsToEarn} {t('earnPtsSuffix')}</div>}
      </div>

      <button type="button" onClick={s.checkout} disabled={!s.cart.length || s.paying}
        className="w-full py-3.5 rounded-2xl bg-caramel-500 hover:bg-caramel-600 disabled:opacity-40 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm">
        <QrCode className="w-4 h-4" />{t('confirmAndPayBtn')} · {money(tt.total)}
      </button>
    </div>
  );
}

function OrderMethod() {
  const { t, lang, toast } = useApp();
  const s = useCustomer();
  const boxRef = useRef(null);
  const addrRef = useRef(null);
  const [locating, setLocating] = useState(false);
  const [flash, setFlash] = useState(false);

  // "Change" pill or a missing address: scroll here and pulse the box.
  useEffect(() => {
    if (!s.flashKey || !boxRef.current) return;
    boxRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlash(true);
    if (s.fulfillment === 'delivery') addrRef.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setFlash(false), 1300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.flashKey]);

  const useCurrentLocation = () => {
    if (locating) return;
    if (!navigator.geolocation) {
      toast(lang === 'kh' ? 'កម្មវិធីរុករកនេះមិនគាំទ្រ GPS ទេ។ សូមវាយទីតាំង។' : 'Location is not available in this browser. Please type your address.', true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLocating(false);
        s.setDeliveryDraft(`Current Location (${pos.coords.latitude.toFixed(5)}°N, ${pos.coords.longitude.toFixed(5)}°E)`);
        toast(lang === 'kh' ? 'បានទទួលទីតាំងបច្ចុប្បន្នរបស់អ្នករួចរាល់! សូមបន្ថែមអគារ ឬជាន់។' : 'Current location pin set! Add a building or floor if needed.');
      },
      () => {
        setLocating(false);
        toast(lang === 'kh' ? 'មិនអាចទទួលទីតាំងបានទេ។ សូមវាយ ឬជ្រើសរើសទីតាំង។' : 'Could not get your location. Please type it or tap a saved spot.', true);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  return (
    <div ref={boxRef} className={cx('space-y-2.5 pt-3 border-t border-espresso-100 rounded-2xl transition', flash && 'flash-ring')}>
      <SectionTitle icon={MapPin} label={t('secOrderMethod')} />
      <div className="grid grid-cols-2 gap-2.5">
        <MethodButton mode="pickup" icon={Store} title={t('storePickup')} sub={t('storePickupSub')} />
        <MethodButton mode="delivery" icon={Bike} title={t('deliveryOpt')} sub={t('deliveryOptSub')} />
      </div>

      {s.fulfillment === 'pickup' ? (
        <div className="p-3 rounded-2xl bg-espresso-50 border border-espresso-200 space-y-2 animate-fade-in">
          <label htmlFor="cart-pickup-note" className="block text-[10px] font-bold uppercase tracking-wider text-espresso-700">{t('pickupNoteLabel')}</label>
          <input id="cart-pickup-note" value={s.pickupNoteDraft} onChange={e => s.setPickupNoteDraft(e.target.value)} maxLength={120} placeholder={t('pickupNotePlaceholder')}
            className="w-full px-3 py-2 rounded-xl bg-white border border-espresso-200 text-xs focus:outline-none focus:border-caramel-500" />
          <div className="flex flex-wrap gap-1.5">
            {PICKUP_SPOT_CHIPS.map(chip => (
              <button key={chip.value} type="button" onClick={() => s.setPickupNoteDraft(chip.value)}
                className={cx('px-2.5 py-1 rounded-lg border text-[10px] font-bold transition', s.pickupNoteDraft === chip.value ? 'bg-espresso-950 text-white border-espresso-950' : 'bg-white text-espresso-700 border-espresso-200 hover:border-caramel-500')}>
                {t(chip.labelKey)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-2xl bg-amber-50/70 border border-caramel-400/50 space-y-2.5 animate-fade-in">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="cart-delivery-addr" className="text-[10px] font-bold uppercase tracking-wider text-espresso-800">{t('deliveryAddrLabel')}</label>
            <button type="button" onClick={useCurrentLocation} disabled={locating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-espresso-950 hover:text-white border border-caramel-500/50 text-[10px] font-extrabold text-espresso-900 shadow-2xs transition shrink-0">
              <LocateFixed className="w-3 h-3 text-caramel-600" /><span>{locating ? t('locatingBtn') : t('useCurrentLocBtn')}</span>
            </button>
          </div>
          <input id="cart-delivery-addr" ref={addrRef} value={s.deliveryDraft} onChange={e => s.setDeliveryDraft(e.target.value)} maxLength={200} placeholder={t('deliveryAddrPlaceholder')}
            className="w-full px-3 py-2 rounded-xl bg-white border border-espresso-300 text-xs focus:outline-none focus:border-caramel-500" />
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-espresso-600">{t('nearbyLandmarksLabel')}</div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_LOCATION_CHIPS.map(chip => {
                const Icon = CHIP_ICONS[chip.icon] || MapPin;
                return (
                  <button key={chip.value} type="button" onClick={() => { s.setDeliveryDraft(chip.value); toast(`${lang === 'kh' ? 'បានជ្រើសរើសទីតាំង៖' : 'Selected location:'} ${chip.value}`); }}
                    className={cx('inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-bold transition', s.deliveryDraft === chip.value ? 'bg-caramel-500 text-white border-caramel-600' : 'bg-white text-espresso-700 border-espresso-200 hover:border-caramel-500')}>
                    <Icon className="w-3 h-3" /><span>{t(chip.labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MethodButton({ mode, icon: Icon, title, sub }) {
  const { fulfillment, setFulfillment } = useCustomer();
  const on = fulfillment === mode;
  return (
    <button type="button" onClick={() => setFulfillment(mode)} aria-pressed={on}
      className={cx('p-3 rounded-2xl border-2 text-left transition', on ? 'border-caramel-500 bg-amber-50/80 shadow-2xs' : 'border-espresso-200 bg-white hover:border-espresso-300')}>
      <div className="flex items-center justify-between mb-1.5">
        <span className={cx('w-7 h-7 rounded-xl flex items-center justify-center', on ? 'bg-caramel-500 text-white' : 'bg-espresso-100 text-espresso-700')}><Icon className="w-4 h-4" /></span>
        <span className={cx('w-4 h-4 rounded-full border flex items-center justify-center', on ? 'border-caramel-600 bg-caramel-500 text-white' : 'border-espresso-300')}>{on && <Check className="w-2.5 h-2.5" />}</span>
      </div>
      <div className="text-xs font-extrabold text-espresso-950">{title}</div>
      <div className="text-[10px] text-espresso-600 mt-0.5 leading-snug">{sub}</div>
    </button>
  );
}

function SectionTitle({ icon: Icon, label }) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-espresso-700">
      <Icon className="w-3.5 h-3.5 text-caramel-600" /><span>{label}</span>
    </div>
  );
}

function Row({ label, value }) {
  return <div className="flex items-center justify-between text-espresso-700"><span>{label}</span><span className="font-semibold text-espresso-950">{value}</span></div>;
}
