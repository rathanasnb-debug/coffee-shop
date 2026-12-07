import { Receipt, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useCustomer } from './CustomerApp.jsx';
import { dateTimeOf, money } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';
import { CloseButton, StatusBadge, TypeBadge } from '../../components/ui.jsx';

export default function OrdersModal() {
  const { t } = useApp();
  const { orders, setOrdersOpen, reorder } = useCustomer();
  const close = () => setOrdersOpen(false);

  return (
    <Modal onClose={close}>
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-bold">{t('myOrders')}</h3>
          <CloseButton onClick={close} />
        </div>
        {orders.length === 0 ? (
          <div className="text-center py-10 text-sm text-espresso-500"><Receipt className="w-8 h-8 mx-auto mb-2 opacity-50" />{t('noOrders')}</div>
        ) : (
          <div className="space-y-3">
            {orders.map(o => (
              <div key={o.id} className="p-4 rounded-2xl border border-espresso-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-full bg-espresso-950 text-caramel-400">{o.code}</span>
                    <StatusBadge status={o.status} />
                    <TypeBadge type={o.type} />
                  </div>
                  <span className="text-[11px] text-espresso-500">{dateTimeOf(o.createdAt)}</span>
                </div>
                <ul className="text-xs text-espresso-800 space-y-0.5">
                  {o.items.map((i, n) => <li key={n}><strong>{i.qty}× {i.name}</strong> <span className="text-espresso-500">· {i.details}</span></li>)}
                </ul>
                <div className="flex items-center justify-between pt-2 border-t border-espresso-100">
                  <span className="text-[11px] font-bold text-amber-800">+{o.pointsEarned} {t('ptsEarned')}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold">{money(o.total)}</span>
                    <button type="button" onClick={() => reorder(o)} className="px-3 py-1.5 rounded-xl bg-espresso-100 hover:bg-espresso-950 hover:text-white text-[11px] font-bold transition flex items-center gap-1">
                      <RotateCcw className="w-3 h-3" />{t('reorder')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
