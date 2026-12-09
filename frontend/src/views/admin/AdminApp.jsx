import { useEffect, useRef, useState } from 'react';
import { Coffee, LayoutDashboard, LogOut, Network, Package, RotateCcw, Users } from 'lucide-react';
import { useApp, useLive } from '../../context/AppContext.jsx';
import { api } from '../../lib/api.js';
import { cx } from '../../lib/format.js';
import { LangToggle, LiveDot, Logo } from '../../components/ui.jsx';
import Overview from './Overview.jsx';
import MenuSection from './MenuSection.jsx';
import UsersSection from './UsersSection.jsx';
import StockSection from './StockSection.jsx';
import Blueprint from './Blueprint.jsx';

const NAV = [
  { id: 'overview', key: 'navOverview', icon: LayoutDashboard, view: Overview },
  { id: 'menu', key: 'navMenuCrud', icon: Coffee, view: MenuSection },
  { id: 'users', key: 'navUsersStaff', icon: Users, view: UsersSection },
  { id: 'stock', key: 'navStockPromos', icon: Package, view: StockSection },
  { id: 'blueprint', key: 'navBlueprint', icon: Network, view: Blueprint }
];

// Which live events make each section refetch.
const RELOAD_ON = {
  overview: ['NEW_PAID_ORDER', 'ORDER_STATUS_CHANGED', 'STOCK_UPDATED'],
  menu: ['MENU_UPDATED'],
  users: ['USER_UPDATED', 'NEW_USER', 'NEW_PAID_ORDER'],
  stock: ['STOCK_UPDATED'],
  blueprint: []
};

export default function AdminApp() {
  const { t, user, config, signOut, toast, confirm } = useApp();
  const [section, setSection] = useState('overview');
  const [tick, setTick] = useState(0);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const reload = () => {
    // Debounce bursts of events into one refresh.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setTick(n => n + 1), 800);
  };

  useLive(msg => {
    if (msg.type === 'STOCK_UPDATED' && msg.payload?.lowStock?.length) {
      toast(`${t('lowStock')}: ${msg.payload.lowStock.map(i => i.name).join(', ')}`, true);
    }
    if (msg.type === 'NEW_USER') toast(`New customer: ${msg.payload.name}`);
    if (msg.type === 'NEW_PAID_ORDER' && section === 'overview') toast(t('newOrderArrived', { code: msg.payload.code }));
    if (msg.type === 'DATA_RESET' || RELOAD_ON[section].includes(msg.type)) reload();
  });

  const resetDemo = async () => {
    if (!(await confirm(t('resetConfirm'), { confirmLabel: t('resetDemo'), danger: true }))) return;
    try {
      await api('/admin/reset', { method: 'POST' });
      setTick(n => n + 1);
      toast(t('resetDone'));
    } catch (err) {
      toast(err.message, true);
    }
  };

  const View = NAV.find(n => n.id === section).view;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="bg-espresso-950 text-white lg:min-h-screen lg:sticky lg:top-0 lg:h-screen flex flex-col">
        <div className="px-5 h-16 flex items-center justify-between lg:justify-start gap-3 border-b border-white/10">
          <Logo dark />
          <div className="lg:hidden flex items-center gap-2">
            <LangToggle dark />
            <button type="button" onClick={() => signOut()} className="p-2 rounded-lg text-amber-300 hover:bg-white/10" aria-label={t('signOut')}><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
        <div className="hidden lg:block px-5 pt-5 pb-2 text-[10px] font-extrabold uppercase tracking-wider text-espresso-400">{t('ownerConsole')}</div>
        <nav className="flex lg:flex-col gap-1 px-3 py-2 lg:py-0 overflow-x-auto no-scrollbar">
          {NAV.map(n => {
            const Icon = n.icon;
            return (
              <button key={n.id} type="button" onClick={() => setSection(n.id)} aria-current={section === n.id ? 'page' : undefined}
                className={cx('admin-nav-button shrink-0 flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition', section === n.id ? 'bg-caramel-500 text-white' : 'text-espresso-200 hover:bg-white/10 hover:text-white')}>
                <Icon className="w-4 h-4" /><span className="whitespace-nowrap">{t(n.key)}</span>
              </button>
            );
          })}
        </nav>
        <div className="hidden lg:flex mt-auto p-4 flex-col gap-3 border-t border-white/10">
          <div className="flex items-center justify-between"><LiveDot dark /><LangToggle dark /></div>
          {config.demoMode && (
            <button type="button" onClick={resetDemo} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-white/15 text-[11px] font-bold text-espresso-200 hover:bg-white/10">
              <RotateCcw className="w-3.5 h-3.5" />{t('resetDemo')}
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">{user.name}</div>
              <div className="text-[10px] text-espresso-400 truncate">{user.emailOrPhone}</div>
            </div>
            <button type="button" onClick={() => signOut()} className="p-2 rounded-lg text-amber-300 hover:bg-white/10" title={t('signOut')} aria-label={t('signOut')}><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
      </aside>
      <main className="p-4 sm:p-6 lg:p-8 min-w-0">
        <div key={section} className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <View tick={tick} />
        </div>
      </main>
    </div>
  );
}
