import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { api } from '../../lib/api.js';
import { cx, money } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';
import { Field, ProductImage, Toggle } from '../../components/ui.jsx';
import { ModalFoot, ModalHead, PageHead, PrimaryButton, SelectField, useAct } from './shared.jsx';

export default function MenuSection({ tick }) {
  const { t, tCat, tOpt, config, toast, confirm } = useApp();
  const act = useAct();
  const [menu, setMenu] = useState([]);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit

  const load = useCallback(async () => {
    try { setMenu(await api('/menu')); } catch (err) { toast(err.message, true); }
  }, [toast]);
  useEffect(() => { load(); }, [load, tick]);

  const replace = p => setMenu(prev => prev.map(x => (x.id === p.id ? p : x)));

  const toggleSoldOut = p => act(async () => replace(await api(`/menu/${p.id}`, { method: 'PATCH', body: { soldOut: !p.soldOut } })), null);

  const remove = async p => {
    if (!(await confirm(t('deleteProductConfirm', { name: p.name }), { confirmLabel: t('delete'), danger: true }))) return;
    act(async () => {
      await api(`/menu/${p.id}`, { method: 'DELETE' });
      setMenu(prev => prev.filter(x => x.id !== p.id));
    }, t('deleted'));
  };

  const optionNames = p => (p.options ? p.options.split(',').map(g => tOpt(config.optionGroups[g]?.label || { en: g })).join(', ') : '—');

  return (
    <>
      <PageHead title={t('menuCrudTitle')} sub={t('menuCrudSub')}>
        <PrimaryButton icon={Plus} onClick={() => setEditing(null)}>{t('addProductBtn')}</PrimaryButton>
      </PageHead>
      <div className="bg-white rounded-3xl border border-espresso-200 divide-y divide-espresso-100">
        {menu.map(p => (
          <div key={p.id} className="admin-menu-row flex flex-wrap sm:flex-nowrap items-center gap-4 p-4">
            <ProductImage product={p} className="staff-product-image w-16 h-16 rounded-2xl shrink-0" />
            <div className="flex-1 min-w-[180px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold">{p.name}</span>
                {p.featured && <span className="text-[10px] font-extrabold uppercase bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">{t('popular')}</span>}
                {p.soldOut && <span className="text-[10px] font-extrabold uppercase bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">{t('soldOutBtn')}</span>}
              </div>
              <div className="text-[11px] text-espresso-500 mt-0.5">{tCat(p.category)} · {optionNames(p)}</div>
            </div>
            <div className="text-sm font-extrabold w-16 text-right">{money(p.price)}</div>
            <div className="flex items-center gap-2">
              <Toggle on={!p.soldOut} onClick={() => toggleSoldOut(p)} label={p.soldOut ? t('soldOutBtn') : t('available')} />
              <button type="button" onClick={() => setEditing(p)} className="p-2 rounded-lg hover:bg-espresso-100" aria-label={t('edit')}><Pencil className="w-4 h-4" /></button>
              <button type="button" onClick={() => remove(p)} className="p-2 rounded-lg text-espresso-500 hover:text-rose-600 hover:bg-rose-50" aria-label={t('delete')}><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
      {editing !== undefined && (
        <ProductForm
          product={editing}
          onClose={() => setEditing(undefined)}
          onSaved={saved => {
            setMenu(prev => (prev.some(x => x.id === saved.id) ? prev.map(x => (x.id === saved.id ? saved : x)) : [...prev, saved]));
            setEditing(undefined);
          }}
        />
      )}
    </>
  );
}

function ProductForm({ product, onClose, onSaved }) {
  const { t, tCat, tOpt, config } = useApp();
  const act = useAct();
  const isNew = !product;
  const [f, setF] = useState(() => {
    const p = product || {
      name: '', category: config.categories[0], price: '', description: '', image: '',
      options: config.defaultOptionsByCategory[config.categories[0]] || '', coffee: true, featured: false, soldOut: false
    };
    return { ...p, options: p.options ? p.options.split(',') : [] };
  });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));

  const changeCategory = category => {
    // Suggest the usual options for the chosen category.
    const defaults = config.defaultOptionsByCategory[category] || '';
    setF(prev => ({ ...prev, category, options: defaults ? defaults.split(',') : [] }));
  };

  const toggleOption = gid => setF(prev => ({
    ...prev,
    options: prev.options.includes(gid) ? prev.options.filter(x => x !== gid) : [...prev.options, gid]
  }));

  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    const body = {
      name: f.name, category: f.category, price: Number(f.price), description: f.description,
      image: f.image, options: f.options, coffee: f.coffee, featured: f.featured, soldOut: f.soldOut
    };
    let saved;
    const ok = await act(async () => {
      saved = await api(isNew ? '/menu' : `/menu/${product.id}`, { method: isNew ? 'POST' : 'PATCH', body });
    });
    setBusy(false);
    if (ok) onSaved(saved);
  };

  return (
    <Modal onClose={onClose} wide>
      <ModalHead title={isNew ? t('newProduct') : t('editProduct')} onClose={onClose} />
      <form onSubmit={submit} className="p-5 grid sm:grid-cols-2 gap-3">
        <Field label={t('name')} value={f.name} onChange={e => set('name', e.target.value)} required maxLength={80} full />
        <SelectField label={t('category')} value={f.category} onChange={e => changeCategory(e.target.value)}>
          {config.categories.map(c => <option key={c} value={c}>{tCat(c)}</option>)}
        </SelectField>
        <Field label={t('price')} type="number" value={f.price} onChange={e => set('price', e.target.value)} required step="0.05" min="0" />
        <Field label={t('imageUrl')} type="url" value={f.image || ''} onChange={e => set('image', e.target.value)} placeholder="https://…" full />
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-espresso-700">{t('description')}</span>
          <textarea value={f.description || ''} onChange={e => set('description', e.target.value)} rows={2} maxLength={300}
            className="w-full px-3 py-2.5 rounded-xl bg-white border border-espresso-200 text-sm focus:outline-none focus:border-caramel-500" />
        </label>
        <div className="sm:col-span-2 space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-espresso-700">{t('optionsLabel')}</span>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(config.optionGroups).map(([gid, g]) => {
              const on = f.options.includes(gid);
              return (
                <button key={gid} type="button" aria-pressed={on} onClick={() => toggleOption(gid)}
                  className={cx('px-3 py-1.5 rounded-xl border text-xs font-bold transition', on ? 'bg-espresso-950 text-white border-espresso-950' : 'border-espresso-200 hover:border-caramel-500')}>
                  {tOpt(g.label)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="sm:col-span-2 grid sm:grid-cols-3 gap-2 text-xs font-semibold">
          {[['coffee', t('containsCoffee')], ['featured', t('featuredLabel')], ['soldOut', t('soldOutLabel')]].map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 p-2.5 rounded-xl border border-espresso-200 cursor-pointer">
              <input type="checkbox" checked={!!f[k]} onChange={e => set(k, e.target.checked)} className="w-4 h-4 accent-amber-600" />{l}
            </label>
          ))}
        </div>
        <ModalFoot onClose={onClose} busy={busy} />
      </form>
    </Modal>
  );
}
