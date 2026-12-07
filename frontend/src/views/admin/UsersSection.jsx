import { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { api } from '../../lib/api.js';
import { cx } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';
import { Field } from '../../components/ui.jsx';
import { ModalFoot, ModalHead, PageHead, PrimaryButton, SelectField, useAct } from './shared.jsx';

export default function UsersSection({ tick }) {
  const { t, user: me, toast, confirm } = useApp();
  const act = useAct();
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('all');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try { setUsers(await api('/admin/users')); } catch (err) { toast(err.message, true); }
  }, [toast]);
  useEffect(() => { load(); }, [load, tick]);

  const patch = (u, body, msg) => act(async () => {
    const saved = await api(`/admin/users/${u.id}`, { method: 'PATCH', body });
    setUsers(prev => prev.map(x => (x.id === u.id ? { ...x, ...saved } : x)));
  }, msg);

  const remove = async u => {
    if (!(await confirm(t('deleteUserConfirm', { name: u.name }), { confirmLabel: t('delete'), danger: true }))) return;
    act(async () => {
      await api(`/admin/users/${u.id}`, { method: 'DELETE' });
      setUsers(prev => prev.filter(x => x.id !== u.id));
    }, t('deleted'));
  };

  const roleLabel = { customer: t('roleCustomer'), barista: t('roleBarista'), admin: t('roleAdmin') };
  const filters = [['all', t('filterAll')], ['customer', t('filterCustomers')], ['staff', t('filterStaff')]];
  const list = users.filter(u => filter === 'all' || (filter === 'customer' ? u.role === 'customer' : u.role !== 'customer'));

  return (
    <>
      <PageHead title={t('usersTitle')} sub={t('usersSub')}>
        <PrimaryButton icon={UserPlus} onClick={() => setAdding(true)}>{t('addUserBtn')}</PrimaryButton>
      </PageHead>
      <div className="flex gap-2">
        {filters.map(([id, l]) => (
          <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id}
            className={cx('px-4 py-2 rounded-full text-xs font-bold border', filter === id ? 'bg-espresso-950 text-white border-espresso-950' : 'bg-white border-espresso-200')}>{l}</button>
        ))}
      </div>
      <div className="bg-white rounded-3xl border border-espresso-200 overflow-x-auto">
        <table className="w-full text-xs min-w-[760px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-espresso-500 border-b border-espresso-100">
              <th className="p-4 font-extrabold">{t('name')}</th>
              <th className="p-4 font-extrabold">{t('role')}</th>
              <th className="p-4 font-extrabold">{t('points')}</th>
              <th className="p-4 font-extrabold">{t('ordersLabel')}</th>
              <th className="p-4 font-extrabold">{t('status')}</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-espresso-100">
            {list.map(u => {
              const self = u.id === me.id;
              return (
                <tr key={u.id} className={u.active ? '' : 'bg-espresso-50 text-espresso-500'}>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-espresso-100 text-espresso-800 font-extrabold flex items-center justify-center">{u.name.slice(0, 1).toUpperCase()}</span>
                      <div>
                        <div className="font-bold text-espresso-950">{u.name}{self && <span className="text-[10px] text-caramel-600"> (you)</span>}</div>
                        <div className="text-[11px] text-espresso-500">{u.emailOrPhone}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <select value={u.role} disabled={self} onChange={e => patch(u, { role: e.target.value })} aria-label={t('role')}
                      className="px-2.5 py-1.5 rounded-lg border border-espresso-200 bg-white text-xs font-bold">
                      {Object.entries(roleLabel).map(([r, l]) => <option key={r} value={r}>{l}</option>)}
                    </select>
                  </td>
                  <td className="p-4">
                    {u.role === 'customer' ? (
                      // Keyed by points so a live update replaces a stale value.
                      <input key={`${u.id}-${u.points}`} type="number" min="0" step="10" defaultValue={u.points} aria-label={t('points')}
                        onBlur={e => { const v = Number(e.target.value); if (v !== u.points && v >= 0) patch(u, { points: v }); }}
                        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-espresso-200 text-xs font-bold" />
                    ) : <span className="text-espresso-400">—</span>}
                  </td>
                  <td className="p-4 font-semibold">{u.role === 'customer' ? u.orderCount : '—'}</td>
                  <td className="p-4">
                    <span className={cx('text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full', u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700')}>
                      {u.active ? t('activeLabel') : t('suspendedLabel')}
                    </span>
                  </td>
                  <td className="p-4 text-right whitespace-nowrap">
                    {!self && (
                      <>
                        <button type="button" onClick={() => patch(u, { active: !u.active })} className="px-3 py-1.5 rounded-lg border border-espresso-200 text-[11px] font-bold hover:bg-espresso-50">
                          {u.active ? t('suspend') : t('activate')}
                        </button>
                        <button type="button" onClick={() => remove(u)} className="p-1.5 rounded-lg text-espresso-400 hover:text-rose-600 hover:bg-rose-50 align-middle ml-1" aria-label={t('delete')}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {adding && <UserForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />}
    </>
  );
}

function UserForm({ onClose, onSaved }) {
  const { t } = useApp();
  const act = useAct();
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    const ok = await act(() => api('/admin/users', { method: 'POST', body: Object.fromEntries(fd) }));
    setBusy(false);
    if (ok) onSaved();
  };

  return (
    <Modal onClose={onClose}>
      <ModalHead title={t('newUser')} onClose={onClose} />
      <form onSubmit={submit} className="p-5 grid sm:grid-cols-2 gap-3">
        <Field label={t('fullName')} name="name" required maxLength={60} full />
        <Field label={t('emailOrPhone')} name="emailOrPhone" required maxLength={80} full />
        <Field label={t('password')} name="password" type="password" required minLength={6} autoComplete="new-password" />
        <SelectField label={t('role')} name="role" defaultValue="barista">
          <option value="barista">{t('roleBarista')}</option>
          <option value="admin">{t('roleAdmin')}</option>
          <option value="customer">{t('roleCustomer')}</option>
        </SelectField>
        <ModalFoot onClose={onClose} label={t('addUserBtn')} busy={busy} />
      </form>
    </Modal>
  );
}
