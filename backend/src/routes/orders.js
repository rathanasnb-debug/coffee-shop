import { Router } from 'express';
import crypto from 'crypto';
import { prisma, DEMO_MODE, BAKONG_ACCOUNT_ID, BAKONG_KHQR_TEMPLATE, BAKONG_KHQR_STATIC, MERCHANT_NAME, BAKONG_WEBHOOK_SECRET } from '../lib/config.js';
import { h, str, fail, startOfDay } from '../lib/http.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { realtime } from '../lib/realtime.js';
import { buildKhqr, checkBakongPaid } from '../lib/khqr.js';
import { formatOrder, markOrderPaid, expireStalePayments } from '../lib/orders.js';
import { priceLine, round2, DELIVERY_FEE, REDEEM_POINTS, REDEEM_VALUE, KHQR_TTL_MS, POINTS_PER_DOLLAR } from '../lib/catalog.js';

export const ordersRouter = Router();
export const promosRouter = Router();
export const paymentsRouter = Router();

// -------------------------------------------------------------------------
// Promo codes
// -------------------------------------------------------------------------
async function findValidPromo(code) {
  const promo = await prisma.promoCode.findUnique({ where: { code: String(code || '').trim().toUpperCase() } });
  if (!promo || !promo.active) return null;
  if (promo.expiresAt && promo.expiresAt < new Date()) return null;
  return promo;
}

promosRouter.post('/validate', authenticateToken, h(async (req, res) => {
  const promo = await findValidPromo(req.body.code);
  if (!promo) fail(404, 'This promo code is invalid or has expired.');
  res.json({ code: promo.code, discount: promo.discount, expiresAt: promo.expiresAt });
}));

// -------------------------------------------------------------------------
// Orders
// -------------------------------------------------------------------------
ordersRouter.get('/', authenticateToken, h(async (req, res) => {
  await expireStalePayments();
  let where;
  if (req.user.role === 'customer') {
    where = { customerId: req.user.id, paymentStatus: 'PAID' };
  } else {
    // Staff KDS: every paid order still in progress, plus today's completed ones.
    where = {
      paymentStatus: 'PAID',
      OR: [{ status: { not: 'completed' } }, { paidAt: { gte: startOfDay() } }]
    };
  }
  const orders = await prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json(orders.map(formatOrder));
}));

/** Price the cart on the server from current menu data. */
async function quote(body, user) {
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
  if (!rawItems.length) fail(400, 'Your bag is empty.');

  const ids = [...new Set(rawItems.map(i => String(i.productId)))];
  const products = await prisma.product.findMany({ where: { id: { in: ids } } });
  const byId = Object.fromEntries(products.map(p => [p.id, p]));

  const items = rawItems.map(raw => {
    const product = byId[raw.productId];
    if (!product) fail(400, 'An item in your bag is no longer on the menu.');
    if (product.soldOut) fail(409, `${product.name} just sold out. Please remove it from your bag.`);
    return priceLine(product, raw.selections || {}, raw.qty);
  });

  const type = body.type === 'delivery' ? 'delivery' : 'pickup';
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const deliveryFee = type === 'delivery' ? DELIVERY_FEE : 0;

  let discount = 0;
  let promoCode = null;
  if (body.promoCode) {
    const promo = await findValidPromo(body.promoCode);
    if (!promo) fail(400, 'This promo code is invalid or has expired.');
    promoCode = promo.code;
    discount += subtotal * (promo.discount / 100);
  }
  let pointsRedeemed = 0;
  if (body.redeemPoints) {
    if (user.points < REDEEM_POINTS) fail(400, `You need at least ${REDEEM_POINTS} points to redeem.`);
    pointsRedeemed = REDEEM_POINTS;
    discount += REDEEM_VALUE;
  }
  discount = round2(Math.min(discount, subtotal));
  const total = round2(Math.max(0, subtotal + deliveryFee - discount));
  return { items, type, subtotal, deliveryFee, discount, promoCode, pointsRedeemed, total };
}

async function uniqueOrderCode() {
  for (let i = 0; i < 20; i++) {
    const code = 'RC-' + crypto.randomInt(1026, 10000);
    if (!(await prisma.order.findUnique({ where: { code } }))) return code;
  }
  return 'RC-' + Date.now().toString().slice(-6);
}

ordersRouter.post('/quote', authenticateToken, requireRole('customer'), h(async (req, res) => {
  const q = await quote(req.body, req.user);
  res.json({ ...q, pointsToEarn: Math.floor(q.total * POINTS_PER_DOLLAR) });
}));

ordersRouter.post('/checkout', authenticateToken, requireRole('customer'), h(async (req, res) => {
  const q = await quote(req.body, req.user);
  const deliveryLocation = q.type === 'delivery' ? str(req.body.deliveryLocation, { max: 200, field: 'Delivery location' }) : '';
  if (q.type === 'delivery' && !deliveryLocation) fail(400, 'Please enter a delivery location.');
  const pickupNote = q.type === 'pickup' ? str(req.body.pickupNote, { max: 120, field: 'Pick-up note' }) || 'Counter Pick-Up' : '';

  // Cancel any earlier unpaid checkout from this customer so it cannot be paid later.
  await prisma.order.updateMany({
    where: { customerId: req.user.id, paymentStatus: 'PENDING' },
    data: { paymentStatus: 'CANCELLED' }
  });

  const code = await uniqueOrderCode();
  const expiresAt = new Date(Date.now() + KHQR_TTL_MS);
  const khqr = buildKhqr({ accountId: BAKONG_ACCOUNT_ID, merchantName: MERCHANT_NAME, amount: q.total, billNumber: code, expiresAt, template: BAKONG_KHQR_TEMPLATE, staticTemplate: BAKONG_KHQR_STATIC });

  const order = await prisma.order.create({
    data: {
      code,
      customerId: req.user.id,
      customerName: req.user.name,
      type: q.type,
      pickupNote,
      deliveryLocation,
      itemsJson: JSON.stringify(q.items),
      subtotal: q.subtotal,
      deliveryFee: q.deliveryFee,
      discount: q.discount,
      promoCode: q.promoCode,
      pointsRedeemed: q.pointsRedeemed,
      total: q.total,
      paymentStatus: 'PENDING',
      khqrString: khqr.qrString,
      khqrMd5: khqr.md5,
      khqrExpiresAt: expiresAt
    }
  });

  res.status(201).json({
    order: formatOrder(order),
    pointsToEarn: Math.floor(q.total * POINTS_PER_DOLLAR),
    khqr: { qrString: khqr.qrString, md5: khqr.md5, amount: q.total, currency: 'USD', expiresAt, merchantName: MERCHANT_NAME }
  });
}));

ordersRouter.post('/:id/cancel', authenticateToken, h(async (req, res) => {
  const result = await prisma.order.updateMany({
    where: { id: req.params.id, customerId: req.user.id, paymentStatus: 'PENDING' },
    data: { paymentStatus: 'CANCELLED' }
  });
  res.json({ cancelled: result.count > 0 });
}));

const NEXT_STATUS = { pending: 'making', making: 'ready', ready: 'completed' };

ordersRouter.patch('/:id/status', authenticateToken, requireRole('barista', 'admin'), h(async (req, res) => {
  const order = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!order) fail(404, 'Order not found.');
  if (order.paymentStatus !== 'PAID') fail(409, 'This order has not been paid yet.');
  const { status } = req.body;
  if (NEXT_STATUS[order.status] !== status) {
    fail(409, `Order ${order.code} is already "${order.status}". Refresh the board.`);
  }
  const updated = await prisma.order.update({ where: { id: order.id }, data: { status } });
  const formatted = formatOrder(updated);
  realtime.order('ORDER_STATUS_CHANGED', formatted);
  res.json(formatted);
}));

// -------------------------------------------------------------------------
// KHQR payment confirmation
// -------------------------------------------------------------------------
async function ownedPendingOrder(req) {
  const order = await prisma.order.findUnique({ where: { khqrMd5: req.params.md5 } });
  if (!order || order.customerId !== req.user.id) fail(404, 'Payment session not found.');
  return order;
}

// Polled by the payment modal every few seconds.
paymentsRouter.get('/khqr/:md5', authenticateToken, h(async (req, res) => {
  let order = await ownedPendingOrder(req);
  if (order.paymentStatus === 'PENDING' && order.khqrExpiresAt < new Date()) {
    order = await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: 'EXPIRED' } });
  }
  if (order.paymentStatus === 'PENDING' && (await checkBakongPaid(order.khqrMd5))) {
    const paid = await markOrderPaid(order.id);
    if (paid.error) fail(paid.status, paid.error);
    return res.json({ paymentStatus: 'PAID', ...paid });
  }
  res.json({ paymentStatus: order.paymentStatus, order: formatOrder(order) });
}));

// Demo-only: pretend the customer scanned and paid.
paymentsRouter.post('/khqr/:md5/simulate', authenticateToken, h(async (req, res) => {
  if (!DEMO_MODE) fail(404, 'Payment simulation is disabled.');
  const order = await ownedPendingOrder(req);
  const result = await markOrderPaid(order.id);
  if (result.error) fail(result.status, result.error);
  res.json({ paymentStatus: 'PAID', ...result });
}));

// Server-to-server confirmation from a payment gateway / Bakong relay.
paymentsRouter.post('/khqr/webhook', h(async (req, res) => {
  const given = String(req.headers['x-webhook-secret'] || '');
  const ok = BAKONG_WEBHOOK_SECRET && given.length === BAKONG_WEBHOOK_SECRET.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(BAKONG_WEBHOOK_SECRET));
  if (!ok) fail(401, 'Invalid webhook secret.');
  const order = await prisma.order.findUnique({ where: { khqrMd5: String(req.body.md5 || '') } });
  if (!order) fail(404, 'KHQR transaction not found.');
  const result = await markOrderPaid(order.id);
  if (result.error) fail(result.status, result.error);
  res.json({ ok: true, code: result.order.code });
}));
