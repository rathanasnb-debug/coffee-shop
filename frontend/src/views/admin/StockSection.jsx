import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { api } from '../../lib/api.js';
import { cx } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';
import { Field, Toggle } from '../../components/ui.jsx';
import { Card, ModalFoot, ModalHead, PageHead, PrimaryButton, useAct } from './shared.jsx';

const fmtQty = n => +Number(n).toFixed(2);

export default function StockSection({ tick }) {
  const { t, toast, confirm } = useApp();
  const act = useAct();
  const [inventory, setInventory] = useState([]);
  const [promos, setPromos] = useState([]);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new
  const [restocking, setRestocking] = useState(null);

  const load = useCallback(async () => {
    try {
      const [inv, pr] = await Promise.all([api('/admin/inventory'), api('/admin/promos')]);
      setInventory(inv);
      setPromos(pr);
    } catch (err) {
      toast(err.message, true);
    }
  }, [toast]);
  useEffect(() => { load(); }, [load, tick]);

  const deleteStock = async item => {
    if (!(await confirm(`${t('delete')} "${item.name}"?`, { confirmLabel: t('delete'), danger: true }))) return;
    if (await act(() => api(`/admin/inventory/${item.id}`, { method: 'DELETE' }), t('deleted'))) {
      setEditing(undefined);
      load();
    }
  };

  const togglePromo = p => act(async () => {
    const saved = await api(`/admin/promos/${encodeURIComponent(p.code)}`, { method: 'PATCH', body: { active: !p.active } });
    setPromos(prev => prev.map(x => (x.code === p.code ? saved : x)));
  }, null);

  const deletePromo = async p => {
    if (!(await confirm(`${t('delete')} ${p.code}?`, { confirmLabel: t('delete'), danger: true }))) return;
    if (await act(() => api(`/admin/promos/${encodeURIComponent(p.code)}`, { method: 'DELETE' }), t('deleted'))) load();
  };

  const addPromo = async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body = { code: fd.get('code'), discount: Number(fd.get('discount')), expiresAt: fd.get('expiresAt') || null };
    if (await act(() => api('/admin/promos', { method: 'POST', body }))) { form.reset(); load(); }
  };

  const now = Date.now();
  const done = () => { setEditing(undefined); setRestocking(null); load(); };

  return (
    <>
      <PageHead title={t('stockTitle')} sub={t('stockSub')}>
        <PrimaryButton icon={Plus} onClick={() => setEditing(null)}>{t('newStockItem')}</PrimaryButton>
      </PageHead>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {inventory.map(i => {
          const low = i.qty <= i.threshold;
          const pct = Math.min(100, (i.qty / Math.max(i.threshold * 3, 0.001)) * 100);
          return (
            <div key={i.id} className={cx('admin-card bg-white rounded-3xl border p-5 space-y-3', low ? 'border-rose-300' : 'border-espresso-200')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold">{i.name}</div>
                  <div className="text-[10px] font-mono text-espresso-400">{i.sku}</div>
                </div>
                <span className={cx('text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full', low ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800')}>{low ? t('lowStock') : t('inStock')}</span>
              </div>
              <div className="flex items-baseline gap-1"><span className="text-3xl font-extrabold">{fmtQty(i.qty)}</span><span className="text-sm font-bold text-espresso-500">{i.unit}</span></div>
              <div className="h-2 rounded-full bg-espresso-100 overflow-hidden"><div className={cx('h-full rounded-full', low ? 'bg-rose-500' : 'bg-emerald-500')} style={{ width: `${pct}%` }} /></div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-espresso-500">{t('alertLevel')} {i.threshold} {i.unit}</span>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => setRestocking(i)} className="px-3 py-1.5 rounded-lg bg-espresso-950 text-white text-[11px] font-bold flex items-center gap-1"><Plus className="w-3 h-3" />{t('restock')}</button>
                  <button type="button" onClick={() => setEditing(i)} className="p-1.5 rounded-lg border border-espresso-200 hover:bg-espresso-50" aria-label={t('edit')}><Pencil className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-2"><PageHead title={t('promosTitle')} sub={t('promosSub')} /></div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
        <div className="bg-white rounded-3xl border border-espresso-200 overflow-x-auto">
          <table className="w-full text-xs min-w-[480px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-espresso-500 border-b border-espresso-100">
                <th className="p-4 font-extrabold">{t('code')}</th>
                <th className="p-4 font-extrabold">{t('discountPct')}</th>
                <th className="p-4 font-extrabold">{t('expires')}</th>
                <th className="p-4 font-extrabold">{t('status')}</th>
                <th className="p-4" />
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso-100">
              {promos.map(p => {
                const isExpired = p.expiresAt && new Date(p.expiresAt).getTime() < now;
                return (
                  <tr key={p.code}>
                    <td className="p-4 font-mono font-extrabold text-sm">{p.code}</td>
                    <td className="p-4 font-bold">{p.discount}%</td>
                    <td className={cx('p-4', isExpired ? 'text-rose-600 font-bold' : 'text-espresso-600')}>
                      {p.expiresAt ? new Date(p.expiresAt).toLocaleDateString() + (isExpired ? ` · ${t('expired')}` : '') : t('noExpiry')}
                    </td>
                    <td className="p-4"><Toggle on={p.active} onClick={() => togglePromo(p)} label={p.code} /></td>
                    <td className="p-4 text-right">
                      <button type="button" onClick={() => deletePromo(p)} className="p-1.5 rounded-lg text-espresso-400 hover:text-rose-600 hover:bg-rose-50" aria-label={t('delete')}><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Card>
          <h3 className="text-sm font-extrabold mb-3">{t('newPromo')}</h3>
          <form onSubmit={addPromo} className="space-y-3">
            <Field label={t('code')} name="code" required maxLength={20} placeholder="WEEKEND15" />
            <Field label={t('discountPct')} name="discount" type="number" required min="1" max="90" defaultValue={15} />
            <Field label={`${t('expires')} (${t('noExpiry').toLowerCase()} = empty)`} name="expiresAt" type="date" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-caramel-500 hover:bg-caramel-600 text-white text-xs font-extrabold">{t('newPromo')}</button>
          </form>
        </Card>
      </div>

      {editing !== undefined && <StockForm item={editing} onClose={() => setEditing(undefined)} onSaved={done} onDelete={deleteStock} />}
      {restocking && <RestockForm item={restocking} onClose={() => setRestocking(null)} onSaved={done} />}
    </>
  );
}

function StockForm({ item, onClose, onSaved, onDelete }) {
  const { t } = useApp();
  const act = useAct();
  const isNew = !item;
  const it = item || { name: '', unit: 'pcs', qty: 0, threshold: 0 };
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = { name: fd.get('name'), unit: fd.get('unit'), qty: Number(fd.get('qty')), threshold: Number(fd.get('threshold')) };
    setBusy(true);
    const ok = await act(() => api(isNew ? '/admin/inventory' : `/admin/inventory/${item.id}`, { method: isNew ? 'POST' : 'PATCH', body }));
    setBusy(false);
    if (ok) onSaved();
  };

  return (
    <Modal onClose={onClose}>
      <ModalHead title={isNew ? t('newStockItem') : `${t('edit')}: ${it.name}`} onClose={onClose} />
      <form onSubmit={submit} className="p-5 grid sm:grid-cols-2 gap-3">
        <Field label={t('name')} name="name" defaultValue={it.name} required maxLength={60} full />
        <Field label={t('qty')} name="qty" type="number" defaultValue={it.qty} required step="any" min="0" />
        <Field label={t('unit')} name="unit" defaultValue={it.unit} required maxLength={12} />
        <Field label={t('alertLevel')} name="threshold" type="number" defaultValue={it.threshold} required step="any" min="0" full />
        {!isNew && (
          <div className="sm:col-span-2">
            <button type="button" onClick={() => onDelete(item)} className="text-xs font-bold text-rose-600 hover:underline">{t('delete')}</button>
          </div>
        )}
        <ModalFoot onClose={onClose} busy={busy} />
      </form>
    </Modal>
  );
}

function RestockForm({ item, onClose, onSaved }) {
  const { t } = useApp();
  const act = useAct();
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = { amount: Number(fd.get('amount')), cost: fd.get('cost') ? Number(fd.get('cost')) : 0 };
    setBusy(true);
    const ok = await act(() => api(`/admin/inventory/${item.id}/restock`, { method: 'POST', body }));
    setBusy(false);
    if (ok) onSaved();
  };

  return (
    <Modal onClose={onClose}>
      <ModalHead title={`${t('restock')}: ${item.name}`} onClose={onClose} />
      <form onSubmit={submit} className="p-5 grid gap-3">
        <div className="text-xs text-espresso-600">{fmtQty(item.qty)} {item.unit} → ?</div>
        <Field label={`${t('restockAmount')} (${item.unit})`} name="amount" type="number" required step="any" min="0.001" autoFocus />
        <Field label={t('restockCost')} name="cost" type="number" step="0.01" min="0" />
        <ModalFoot onClose={onClose} label={t('restock')} busy={busy} />
      </form>
    </Modal>
  );
}
