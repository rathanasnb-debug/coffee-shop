import { useApp } from '../../context/AppContext.jsx';
import { cx } from '../../lib/format.js';
import { CloseButton } from '../../components/ui.jsx';

export function PageHead({ title, sub, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-espresso-950">{title}</h1>
        <p className="text-sm text-espresso-600 mt-1">{sub}</p>
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ className = '', children }) {
  return <div className={cx('admin-card bg-white rounded-3xl border border-espresso-200 p-5', className)}>{children}</div>;
}

export function PrimaryButton({ icon: Icon, children, ...props }) {
  return (
    <button type="button" {...props} className="admin-action inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-espresso-950 hover:bg-espresso-800 text-white text-xs font-extrabold">
      {Icon && <Icon className="w-4 h-4" />}{children}
    </button>
  );
}

export function GhostButton({ icon: Icon, children, ...props }) {
  return (
    <button type="button" {...props} className="admin-action inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-espresso-200 bg-white hover:bg-espresso-50 text-xs font-bold">
      {Icon && <Icon className="w-3.5 h-3.5" />}{children}
    </button>
  );
}

export function ModalHead({ title, onClose }) {
  return (
    <div className="flex items-center justify-between px-5 pt-5">
      <h3 className="font-serif text-xl font-bold">{title}</h3>
      <CloseButton onClick={onClose} />
    </div>
  );
}

export function ModalFoot({ onClose, label, busy }) {
  const { t } = useApp();
  return (
    <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
      <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-espresso-200 text-xs font-bold hover:bg-espresso-50">{t('cancel')}</button>
      <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-caramel-500 hover:bg-caramel-600 disabled:opacity-60 text-white text-xs font-extrabold">{label || t('save')}</button>
    </div>
  );
}

export const selectCls = 'w-full px-3 py-2.5 rounded-xl bg-white border border-espresso-200 text-sm focus:outline-none focus:border-caramel-500';

export function SelectField({ label, children, className = '', ...props }) {
  return (
    <label className={cx('block space-y-1', className)}>
      <span className="text-[11px] font-bold uppercase tracking-wider text-espresso-700">{label}</span>
      <select {...props} className={selectCls}>{children}</select>
    </label>
  );
}

/** Run an action; toast the result or the error. Returns true on success. */
export function useAct() {
  const { toast, t } = useApp();
  return async (fn, msg = t('saved')) => {
    try {
      await fn();
      if (msg) toast(msg);
      return true;
    } catch (err) {
      toast(err.message, true);
      return false;
    }
  };
}
