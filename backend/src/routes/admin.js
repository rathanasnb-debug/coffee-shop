import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma, DEMO_MODE } from '../lib/config.js';
import { h, str, num, fail, startOfDay } from '../lib/http.js';
import { authenticateToken, requireRole, publicUser } from '../middleware/auth.js';
import { realtime } from '../lib/realtime.js';
import { formatOrder, expireStalePayments } from '../lib/orders.js';
import { round2 } from '../lib/catalog.js';
import { seedDatabase } from '../lib/seedData.js';

const router = Router();
router.use(authenticateToken, requireRole('admin'));

const sum = (arr, f) => round2(arr.reduce((s, x) => s + f(x), 0));
const dayKey = d => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

// -------------------------------------------------------------------------
// Overview & sales reports
// -------------------------------------------------------------------------
router.get('/dashboard', h(async (req, res) => {
  await expireStalePayments();
  const today = startOfDay();
  const weekStart = startOfDay(new Date(), -6);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const since = weekStart < monthStart ? weekStart : monthStart;

  const [paid, expenses, inventory, customers, activeOrders, recent] = await Promise.all([
    prisma.order.findMany({ where: { paymentStatus: 'PAID', paidAt: { gte: since } } }),
    prisma.expense.findMany({ where: { createdAt: { gte: since } } }),
    prisma.inventoryItem.findMany(),
    prisma.user.aggregate({ where: { role: 'customer' }, _count: true, _sum: { points: true } }),
    prisma.order.count({ where: { paymentStatus: 'PAID', status: { not: 'completed' } } }),
    prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 15 })
  ]);

  const paidToday = paid.filter(o => o.paidAt >= today);
  const paidMonth = paid.filter(o => o.paidAt >= monthStart);
  const expToday = expenses.filter(e => e.createdAt >= today);
  const expMonth = expenses.filter(e => e.createdAt >= monthStart);

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = startOfDay(new Date(), -i);
    const key = dayKey(d);
    const dayOrders = paid.filter(o => dayKey(o.paidAt) === key);
    const dayCosts = expenses.filter(e => dayKey(e.createdAt) === key);
    days.push({ date: key, revenue: sum(dayOrders, o => o.total), costs: sum(dayCosts, e => e.amount), orders: dayOrders.length });
  }

  const weekOrders = paid.filter(o => o.paidAt >= weekStart);
  const itemStats = {};
  const categoryStats = {};
  for (const o of weekOrders) {
    for (const line of JSON.parse(o.itemsJson)) {
      itemStats[line.name] ??= { name: line.name, qty: 0, revenue: 0 };
      itemStats[line.name].qty += line.qty;
      itemStats[line.name].revenue = round2(itemStats[line.name].revenue + line.lineTotal);
      categoryStats[line.category] = round2((categoryStats[line.category] || 0) + line.lineTotal);
    }
  }

  const costByCategory = {};
  for (const e of expToday) costByCategory[e.category] = round2((costByCategory[e.category] || 0) + e.amount);

  res.json({
    today: {
      revenue: sum(paidToday, o => o.total),
      costs: sum(expToday, e => e.amount),
      profit: round2(sum(paidToday, o => o.total) - sum(expToday, e => e.amount)),
      orders: paidToday.length,
      avgOrder: paidToday.length ? round2(sum(paidToday, o => o.total) / paidToday.length) : 0,
      delivery: paidToday.filter(o => o.type === 'delivery').length,
      pickup: paidToday.filter(o => o.type === 'pickup').length,
      costByCategory
    },
    month: {
      revenue: sum(paidMonth, o => o.total),
      costs: sum(expMonth, e => e.amount),
      profit: round2(sum(paidMonth, o => o.total) - sum(expMonth, e => e.amount)),
      orders: paidMonth.length
    },
    days,
    topItems: Object.values(itemStats).sort((a, b) => b.qty - a.qty).slice(0, 5),
    salesByCategory: categoryStats,
    activeOrders,
    customers: customers._count,
    pointsOutstanding: customers._sum.points || 0,
    lowStock: inventory.filter(i => i.qty <= i.threshold).length,
    recentOrders: recent.map(formatOrder)
  });
}));

// -------------------------------------------------------------------------
// Users & staff
// -------------------------------------------------------------------------
const ROLES = ['customer', 'barista', 'admin'];

router.get('/users', h(async (req, res) => {
  const users = await prisma.user.findMany({ orderBy: [{ role: 'desc' }, { createdAt: 'asc' }], include: { _count: { select: { orders: { where: { paymentStatus: 'PAID' } } } } } });
  res.json(users.map(u => ({ ...publicUser(u), orderCount: u._count.orders, _count: undefined })));
}));

router.post('/users', h(async (req, res) => {
  const name = str(req.body.name, { max: 80, required: true, field: 'Full name' });
  const emailOrPhone = str(req.body.emailOrPhone, { max: 120, required: true, field: 'Email or phone' }).toLowerCase();
  const password = String(req.body.password || '');
  if (password.length < 6) fail(400, 'Password must be at least 6 characters.');
  const role = ROLES.includes(req.body.role) ? req.body.role : 'barista';
  if (await prisma.user.findUnique({ where: { emailOrPhone } })) fail(409, 'An account with this email or phone already exists.');
  const user = await prisma.user.create({
    data: { name, emailOrPhone, role, passwordHash: await bcrypt.hash(password, 10), points: role === 'customer' ? 50 : 0 }
  });
  res.status(201).json(publicUser(user));
}));

router.patch('/users/:id', h(async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) fail(404, 'User not found.');
  const self = target.id === req.user.id;
  const data = {};
  if (req.body.name !== undefined) data.name = str(req.body.name, { max: 80, required: true, field: 'Full name' });
  if (req.body.points !== undefined) data.points = Math.round(num(req.body.points, { min: 0, max: 1000000, field: 'Points' }));
  if (req.body.role !== undefined) {
    if (!ROLES.includes(req.body.role)) fail(400, 'Unknown role.');
    if (self && req.body.role !== 'admin') fail(400, 'You cannot remove your own admin role.');
    data.role = req.body.role;
  }
  if (req.body.active !== undefined) {
    if (self && !req.body.active) fail(400, 'You cannot suspend your own account.');
    data.active = !!req.body.active;
  }
  if (req.body.password) {
    if (String(req.body.password).length < 6) fail(400, 'Password must be at least 6 characters.');
    data.passwordHash = await bcrypt.hash(String(req.body.password), 10);
  }
  const user = await prisma.user.update({ where: { id: target.id }, data });
  if (data.active === false || (data.role && data.role !== target.role)) realtime.kick(user.id);
  else if (data.points !== undefined) realtime.toUser(user.id, 'USER_UPDATED', { points: user.points });
  res.json(publicUser(user));
}));

router.delete('/users/:id', h(async (req, res) => {
  if (req.params.id === req.user.id) fail(400, 'You cannot delete your own account.');
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) fail(404, 'User not found.');
  await prisma.user.delete({ where: { id: target.id } });
  realtime.kick(target.id);
  res.json({ success: true });
}));

// -------------------------------------------------------------------------
// Stock
// -------------------------------------------------------------------------
router.get('/inventory', h(async (req, res) => {
  res.json(await prisma.inventoryItem.findMany({ orderBy: { name: 'asc' } }));
}));

router.post('/inventory', h(async (req, res) => {
  const name = str(req.body.name, { max: 80, required: true, field: 'Name' });
  const sku = (str(req.body.sku, { max: 40 }) || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (await prisma.inventoryItem.findUnique({ where: { sku } })) fail(409, 'A stock item with this code already exists.');
  const item = await prisma.inventoryItem.create({
    data: {
      sku,
      name,
      unit: str(req.body.unit, { max: 10, required: true, field: 'Unit' }),
      qty: num(req.body.qty ?? 0, { min: 0, max: 1e6, field: 'Quantity' }),
      threshold: num(req.body.threshold ?? 0, { min: 0, max: 1e6, field: 'Alert level' })
    }
  });
  res.status(201).json(item);
}));

router.patch('/inventory/:id', h(async (req, res) => {
  const data = {};
  if (req.body.name !== undefined) data.name = str(req.body.name, { max: 80, required: true, field: 'Name' });
  if (req.body.qty !== undefined) data.qty = num(req.body.qty, { min: 0, max: 1e6, field: 'Quantity' });
  if (req.body.threshold !== undefined) data.threshold = num(req.body.threshold, { min: 0, max: 1e6, field: 'Alert level' });
  if (req.body.unit !== undefined) data.unit = str(req.body.unit, { max: 10, required: true, field: 'Unit' });
  const item = await prisma.inventoryItem.update({ where: { id: req.params.id }, data }).catch(() => fail(404, 'Stock item not found.'));
  res.json(item);
}));

// Restocking adds quantity and (optionally) records the purchase as an expense.
router.post('/inventory/:id/restock', h(async (req, res) => {
  const amount = num(req.body.amount, { min: 0.001, max: 1e6, field: 'Amount' });
  const cost = req.body.cost ? num(req.body.cost, { min: 0, max: 1e6, field: 'Cost' }) : 0;
  const existing = await prisma.inventoryItem.findUnique({ where: { id: req.params.id } });
  if (!existing) fail(404, 'Stock item not found.');
  const item = await prisma.inventoryItem.update({ where: { id: existing.id }, data: { qty: round2(existing.qty + amount) } });
  if (cost > 0) {
    await prisma.expense.create({ data: { label: `Restock: ${item.name} (+${amount} ${item.unit})`, category: 'ingredients', amount: round2(cost) } });
  }
  res.json(item);
}));

router.delete('/inventory/:id', h(async (req, res) => {
  await prisma.inventoryItem.delete({ where: { id: req.params.id } }).catch(() => fail(404, 'Stock item not found.'));
  res.json({ success: true });
}));

// -------------------------------------------------------------------------
// Expenses (money out)
// -------------------------------------------------------------------------
const EXPENSE_CATEGORIES = ['ingredients', 'rent', 'salary', 'utilities', 'delivery', 'marketing', 'other'];

router.get('/expenses', h(async (req, res) => {
  const days = Math.min(90, Math.max(1, parseInt(req.query.days, 10) || 1));
  res.json(await prisma.expense.findMany({ where: { createdAt: { gte: startOfDay(new Date(), 1 - days) } }, orderBy: { createdAt: 'desc' } }));
}));

router.post('/expenses', h(async (req, res) => {
  const expense = await prisma.expense.create({
    data: {
      label: str(req.body.label, { max: 120, required: true, field: 'Description' }),
      category: EXPENSE_CATEGORIES.includes(req.body.category) ? req.body.category : 'other',
      amount: round2(num(req.body.amount, { min: 0.01, max: 1e6, field: 'Amount' }))
    }
  });
  res.status(201).json(expense);
}));

router.delete('/expenses/:id', h(async (req, res) => {
  await prisma.expense.delete({ where: { id: req.params.id } }).catch(() => fail(404, 'Expense not found.'));
  res.json({ success: true });
}));

// -------------------------------------------------------------------------
// Promotions
// -------------------------------------------------------------------------
router.get('/promos', h(async (req, res) => {
  res.json(await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } }));
}));

function parseExpiry(v) {
  if (v === null || v === '' || v === undefined) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) fail(400, 'Expiry date is not valid.');
  d.setHours(23, 59, 59, 999);
  return d;
}

router.post('/promos', h(async (req, res) => {
  const code = str(req.body.code, { max: 20, required: true, field: 'Code' }).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(code)) fail(400, 'Code can only use letters, numbers, - and _.');
  if (await prisma.promoCode.findUnique({ where: { code } })) fail(409, 'This promo code already exists.');
  const promo = await prisma.promoCode.create({
    data: { code, discount: Math.round(num(req.body.discount, { min: 1, max: 90, field: 'Discount %' })), active: true, expiresAt: parseExpiry(req.body.expiresAt) }
  });
  res.status(201).json(promo);
}));

router.patch('/promos/:code', h(async (req, res) => {
  const data = {};
  if (req.body.active !== undefined) data.active = !!req.body.active;
  if (req.body.discount !== undefined) data.discount = Math.round(num(req.body.discount, { min: 1, max: 90, field: 'Discount %' }));
  if (req.body.expiresAt !== undefined) data.expiresAt = parseExpiry(req.body.expiresAt);
  const promo = await prisma.promoCode.update({ where: { code: req.params.code }, data }).catch(() => fail(404, 'Promo not found.'));
  res.json(promo);
}));

router.delete('/promos/:code', h(async (req, res) => {
  await prisma.promoCode.delete({ where: { code: req.params.code } }).catch(() => fail(404, 'Promo not found.'));
  res.json({ success: true });
}));

// -------------------------------------------------------------------------
// Demo reset
// -------------------------------------------------------------------------
router.post('/reset', h(async (req, res) => {
  if (!DEMO_MODE) fail(404, 'Reset is only available in demo mode.');
  await seedDatabase(prisma, { wipe: true });
  realtime.toAll('DATA_RESET', {});
  res.json({ success: true });
}));

export default router;
