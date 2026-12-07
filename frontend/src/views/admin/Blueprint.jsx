import { ArrowDownUp, ChefHat, Database, LineChart, QrCode, Server, Smartphone } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { cx } from '../../lib/format.js';
import { Card, PageHead } from './shared.jsx';

const ENDPOINTS = [
  ['POST', '/api/auth/register · /login', 'Sign up (customer, +50 pts) / sign in, JWT 7 days'],
  ['GET', '/api/menu', 'Public menu with options & Sold Out flags'],
  ['POST', '/api/orders/checkout', 'Server re-prices cart, creates PENDING order + KHQR (3 min)'],
  ['GET', '/api/payments/khqr/:md5', 'Polled by the pay screen; checks Bakong if a token is set'],
  ['POST', '/api/payments/khqr/webhook', 'Gateway confirmation (shared secret) → PAID'],
  ['PATCH', '/api/orders/:id/status', 'Barista: pending → making → ready → completed'],
  ['PATCH', '/api/menu/:id', 'Owner edits; barista may only toggle Sold Out'],
  ['GET', '/api/admin/dashboard', 'Money in / out, profit, 7-day chart, top sellers'],
  ['*', '/api/admin/users · inventory · promos · expenses', 'Owner CRUD'],
  ['WS', '/ws?token=…', 'NEW_PAID_ORDER, ORDER_STATUS_CHANGED, MENU_UPDATED, USER_UPDATED']
];

const FLOW = [
  'Customer builds bag & chooses pick-up or delivery',
  'Server prices the bag and returns a KHQR code',
  'Customer scans with ABA, ACLEDA, Wing or Bakong',
  'Payment confirmed → points added, stock deducted',
  'Order appears instantly on the Barista KDS',
  'Barista marks Making → Ready → Handover; customer sees each step live'
];

function Box({ icon: Icon, title, lines, className }) {
  return (
    <div className={cx('rounded-2xl border p-4 space-y-2', className)}>
      <div className="flex items-center gap-2 font-extrabold text-sm"><Icon className="w-4 h-4" />{title}</div>
      <ul className="text-[11px] space-y-1 opacity-90">{lines.map(l => <li key={l}>• {l}</li>)}</ul>
    </div>
  );
}

function Arrow({ label }) {
  return <div className="flex flex-col items-center justify-center text-[10px] font-bold text-espresso-500 py-1"><ArrowDownUp className="w-4 h-4" />{label}</div>;
}

export default function Blueprint() {
  const { t } = useApp();
  return (
    <>
      <PageHead title={t('blueprintTitle')} sub={t('blueprintSub')} />
      <Card>
        <div className="grid md:grid-cols-3 gap-3">
          <Box icon={Smartphone} title={`${t('roleCustomer')} App`} lines={['Menu, search & filters', 'Size, milk, sweetness, ice, toppings', 'Pick-up or delivery', 'KHQR pay, points & promo codes', 'Live order tracker']} className="border-amber-200 bg-amber-50 text-amber-950" />
          <Box icon={ChefHat} title={`${t('roleBarista')} KDS`} lines={['Live queue, oldest first', 'Start → Ready → Handover', 'Late-order highlight', 'Toggle Sold Out']} className="border-sky-200 bg-sky-50 text-sky-950" />
          <Box icon={LineChart} title={`${t('roleAdmin')} Console`} lines={['Sales & profit reports', 'Menu CRUD', 'Users, staff & points', 'Stock, restock & promos']} className="border-emerald-200 bg-emerald-50 text-emerald-950" />
        </div>
        <Arrow label="HTTPS REST (JWT) + WebSocket" />
        <div className="grid md:grid-cols-[2fr_1fr] gap-3">
          <Box icon={Server} title="Node.js · Express API" lines={['Role-based access (customer / barista / admin)', 'Server-side pricing & promo validation', 'Auto stock deduction on payment', 'Real-time events per role & per customer']} className="border-espresso-300 bg-espresso-950 text-white" />
          <Box icon={QrCode} title="Bakong KHQR" lines={['EMVCo QR + CRC16', 'MD5 lookup / webhook', '3-minute expiry']} className="border-rose-200 bg-rose-50 text-rose-950" />
        </div>
        <Arrow label="Prisma ORM" />
        <Box icon={Database} title="SQLite (dev) / PostgreSQL (prod)" lines={['User · Product · Order · PromoCode · InventoryItem · Expense']} className="border-espresso-200 bg-espresso-50 text-espresso-950" />
        <div className="mt-3 text-center text-[10px] font-bold text-espresso-500">Frontend: React 19 · Vite · Tailwind CSS</div>
      </Card>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <h2 className="text-sm font-extrabold mb-3">Order flow</h2>
          <ol className="space-y-2.5 text-xs">
            {FLOW.map((s, i) => (
              <li key={s} className="flex gap-3"><span className="w-6 h-6 rounded-lg bg-caramel-500 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">{i + 1}</span><span className="pt-1">{s}</span></li>
            ))}
          </ol>
        </Card>
        <Card>
          <h2 className="text-sm font-extrabold mb-3">API</h2>
          <div className="space-y-1.5">
            {ENDPOINTS.map(([m, p, d]) => (
              <div key={p} className="text-[11px] grid grid-cols-[48px_1fr] gap-2">
                <span className="font-mono font-extrabold text-caramel-600">{m}</span>
                <div><div className="font-mono font-bold break-all">{p}</div><div className="text-espresso-500">{d}</div></div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
