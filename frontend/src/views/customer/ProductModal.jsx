import { useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useCustomer } from './CustomerApp.jsx';
import { cx, money } from '../../lib/format.js';
import { defaultSelections, optionGroupsFor, priceLine } from '../../lib/pricing.js';
import Modal from '../../components/Modal.jsx';
import { ProductImage } from '../../components/ui.jsx';

export default function ProductModal({ product, onClose }) {
  const { t, tCat, tOpt, toast, lang, config } = useApp();
  const { addToCart } = useCustomer();
  const groups = config.optionGroups;
  const [selections, setSelections] = useState(() => defaultSelections(product, groups));
  const [qty, setQty] = useState(1);
  const line = priceLine(product, selections, qty, groups);

  const pick = (gid, id) => setSelections(prev => {
    if (groups[gid].type !== 'multi') return { ...prev, [gid]: id };
    const list = prev[gid] || [];
    return { ...prev, [gid]: list.includes(id) ? list.filter(x => x !== id) : [...list, id] };
  });

  const add = () => {
    addToCart(product, selections, qty);
    toast(lang === 'kh' ? `បានដាក់ ${product.name} ចូលកន្ត្រក` : `Added ${product.name} to your bag`);
    onClose();
  };

  return (
    <Modal onClose={onClose}>
      <div className="relative">
        <ProductImage product={product} className="h-44 w-full" />
        <button type="button" onClick={onClose} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow" aria-label={t('close')}>
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 space-y-5">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-espresso-400">{tCat(product.category)}</div>
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-serif text-xl font-bold text-espresso-950">{product.name}</h3>
            <span className="font-extrabold text-espresso-950">{money(product.price)}</span>
          </div>
          <p className="text-xs text-espresso-600 mt-1">{product.description}</p>
        </div>

        {optionGroupsFor(product, groups).map(gid => {
          const g = groups[gid];
          return (
            <div key={gid} className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-espresso-700">{tOpt(g.label)}</div>
              <div className="flex flex-wrap gap-1.5">
                {g.choices.map(ch => {
                  const on = g.type === 'multi' ? selections[gid].includes(ch.id) : selections[gid] === ch.id;
                  return (
                    <button key={ch.id} type="button" aria-pressed={on} onClick={() => pick(gid, ch.id)}
                      className={cx('px-3 py-1.5 rounded-xl border text-xs font-bold transition', on ? 'bg-espresso-950 text-white border-espresso-950' : 'bg-white text-espresso-700 border-espresso-200 hover:border-caramel-500')}>
                      {tOpt(ch)}
                      {ch.price > 0 && <span className={cx('ml-1', on ? 'text-caramel-400' : 'text-caramel-600')}>+{money(ch.price)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="flex items-center gap-3 pt-2 border-t border-espresso-100">
          <div className="inline-flex items-center gap-3 bg-espresso-50 border border-espresso-200 rounded-xl px-2 py-1.5">
            <button type="button" onClick={() => setQty(q => Math.max(1, q - 1))} className="w-7 h-7 rounded-lg bg-white border border-espresso-200 font-bold" aria-label="−">−</button>
            <span className="text-sm font-extrabold w-5 text-center">{qty}</span>
            <button type="button" onClick={() => setQty(q => Math.min(20, q + 1))} className="w-7 h-7 rounded-lg bg-white border border-espresso-200 font-bold" aria-label="+">+</button>
          </div>
          <button type="button" onClick={add} className="flex-1 py-3 rounded-2xl bg-caramel-500 hover:bg-caramel-600 text-white text-sm font-extrabold flex items-center justify-center gap-2">
            <ShoppingBag className="w-4 h-4" />{t('addToBag')} · {money(line.unitPrice * qty)}
          </button>
        </div>
      </div>
    </Modal>
  );
}
