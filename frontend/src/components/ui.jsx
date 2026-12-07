import { useState } from 'react';
import { Coffee, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { cx } from '../lib/format.js';

export function LangToggle({ dark = false }) {
  const { lang, setLang } = useApp();
  const on = dark ? 'bg-caramel-500 text-white' : 'bg-espresso-950 text-white';
  const off = dark ? 'text-espresso-200 hover:text-white' : 'text-espresso-700 hover:text-espresso-950';
  return (
    <div role="group" aria-label="Language" className={cx('inline-flex items-center rounded-xl border p-0.5 text-[11px] font-extrabold', dark ? 'bg-white/10 border-white/15' : 'bg-espresso-100 border-espresso-200')}>
      <button type="button" onClick={() => setLang('en')} className={cx('px-2 py-1 rounded-lg transition', lang === 'en' ? on : off)}>EN</button>
      <button type="button" onClick={() => setLang('kh')} className={cx('px-2 py-1 rounded-lg transition', lang === 'kh' ? on : off)}>ខ្មែរ</button>
    </div>
  );
}

export function LiveDot({ dark = false }) {
  const { live, t } = useApp();
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-[11px] font-bold', dark ? 'text-espresso-200' : 'text-espresso-600')} title="WebSocket">
      <span className="relative flex h-2 w-2">
        {live && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
        <span className={cx('relative inline-flex rounded-full h-2 w-2', live ? 'bg-emerald-500' : 'bg-amber-500')} />
      </span>
      <span>{live ? t('liveOn') : t('liveOff')}</span>
    </span>
  );
}

export function Logo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/coffee-shop-logo.png" alt="" aria-hidden="true" className="w-9 h-9 shrink-0 rounded-xl object-cover" />
      <div className="leading-tight max-[420px]:hidden">
        <div className={cx('font-serif font-extrabold text-base sm:text-lg whitespace-nowrap', dark ? 'text-white' : 'text-espresso-950')}>Coffee Shop</div>
      </div>
    </div>
  );
}

const STATUS_STYLE = {
  pending: 'bg-sky-100 text-sky-800',
  making: 'bg-amber-100 text-amber-900',
  ready: 'bg-emerald-100 text-emerald-800',
  completed: 'bg-espresso-100 text-espresso-700'
};
export function StatusBadge({ status }) {
  const { t } = useApp();
  return <span className={cx('text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full', STATUS_STYLE[status] || 'bg-espresso-100')}>{t('status_' + status)}</span>;
}

const PAY_STYLE = { PAID: 'bg-emerald-100 text-emerald-800', PENDING: 'bg-amber-100 text-amber-900', EXPIRED: 'bg-espresso-100 text-espresso-500', CANCELLED: 'bg-rose-100 text-rose-700' };
export function PaymentBadge({ order }) {
  return <span className={cx('text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap', PAY_STYLE[order.paymentStatus])}>{order.paymentMethod} · {order.paymentStatus}</span>;
}

export function TypeBadge({ type }) {
  const { t } = useApp();
  const pickup = type === 'pickup';
  return <span className={cx('text-[10px] font-bold uppercase px-2 py-0.5 rounded-full whitespace-nowrap', pickup ? 'bg-amber-100 text-amber-900' : 'bg-purple-100 text-purple-900')}>{pickup ? t('storePickup') : t('deliveryOpt')}</span>;
}

/** Product photo over a gradient placeholder; the placeholder shows if the photo fails. */
export function ProductImage({ product, className }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={cx('img-fallback relative overflow-hidden', className)}>
      <Coffee className="absolute inset-0 m-auto w-8 h-8 text-white/70" />
      {product.image && !failed && (
        <img src={product.image} alt={product.name} loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 w-full h-full object-cover" />
      )}
    </div>
  );
}

export function CloseButton({ onClick, className = '' }) {
  const { t } = useApp();
  return (
    <button type="button" onClick={onClick} aria-label={t('close')} className={cx('p-1.5 rounded-lg hover:bg-espresso-100', className)}>
      <X className="w-4 h-4" />
    </button>
  );
}

export function Field({ label, className = '', full = false, ...props }) {
  return (
    <label className={cx('block space-y-1', full && 'sm:col-span-2', className)}>
      <span className="text-[11px] font-bold uppercase tracking-wider text-espresso-700">{label}</span>
      <input {...props} className="w-full px-3 py-2.5 rounded-xl bg-white border border-espresso-200 text-sm focus:outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-500/20" />
    </label>
  );
}

export function Toggle({ on, onClick, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} title={label} onClick={onClick}
      className={cx('relative w-11 h-6 rounded-full transition shrink-0', on ? 'bg-emerald-500' : 'bg-espresso-200')}>
      <span className={cx('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}
