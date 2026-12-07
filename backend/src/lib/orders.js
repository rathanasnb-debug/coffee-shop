import { prisma } from './config.js';
import { realtime } from './realtime.js';
import { stockUsage, POINTS_PER_DOLLAR, REDEEM_POINTS } from './catalog.js';

export function formatOrder(o) {
  const { itemsJson, khqrString, ...rest } = o;
  return { ...rest, items: JSON.parse(itemsJson) };
}

/**
 * Mark a pending KHQR order as paid. Safe to call more than once: only the
 * first call that flips PENDING -> PAID applies points and stock changes.
 */
export async function markOrderPaid(orderId) {
  const result = await prisma.$transaction(async tx => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) return { error: 'Order not found', status: 404 };
    if (order.paymentStatus === 'PAID') {
      return { order, already: true, user: await tx.user.findUnique({ where: { id: order.customerId } }) };
    }
    if (order.paymentStatus !== 'PENDING') return { error: 'This payment was cancelled or has expired.', status: 410 };
    if (order.khqrExpiresAt && order.khqrExpiresAt < new Date()) {
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'EXPIRED' } });
      return { error: 'This KHQR code has expired. Please checkout again.', status: 410 };
    }

    const flipped = await tx.order.updateMany({
      where: { id: order.id, paymentStatus: 'PENDING' },
      data: { paymentStatus: 'PAID', paidAt: new Date() }
    });
    if (flipped.count === 0) {
      return { order: await tx.order.findUnique({ where: { id: order.id } }), already: true, user: await tx.user.findUnique({ where: { id: order.customerId } }) };
    }

    const user = await tx.user.findUnique({ where: { id: order.customerId } });
    const earned = Math.floor(order.total * POINTS_PER_DOLLAR);
    const spent = order.pointsRedeemed ? Math.min(user.points, REDEEM_POINTS) : 0;
    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: {
        points: user.points - spent + earned,
        ...(order.deliveryLocation ? { address: order.deliveryLocation } : {})
      }
    });

    // Auto-deduct ingredients and packaging from stock.
    const usage = {};
    for (const line of JSON.parse(order.itemsJson)) {
      for (const [sku, amt] of Object.entries(stockUsage(line))) usage[sku] = (usage[sku] || 0) + amt;
    }
    const lowStock = [];
    for (const [sku, amt] of Object.entries(usage)) {
      const item = await tx.inventoryItem.findUnique({ where: { sku } });
      if (!item) continue;
      const qty = Math.max(0, Math.round((item.qty - amt) * 1000) / 1000);
      await tx.inventoryItem.update({ where: { sku }, data: { qty } });
      if (qty <= item.threshold && item.qty > item.threshold) lowStock.push({ ...item, qty });
    }

    const paid = await tx.order.update({ where: { id: order.id }, data: { pointsEarned: earned } });
    return { order: paid, user: updatedUser, earned, lowStock };
  });

  if (result.error) return result;
  const formatted = formatOrder(result.order);
  if (!result.already) {
    realtime.order('NEW_PAID_ORDER', formatted);
    realtime.toUser(result.user.id, 'USER_UPDATED', { points: result.user.points, address: result.user.address });
    realtime.toAdmins('STOCK_UPDATED', { lowStock: result.lowStock });
  }
  return { order: formatted, ptsEarned: result.order.pointsEarned, newPointsBalance: result.user?.points };
}

/** Expire KHQR sessions nobody paid for so they never reach the barista. */
export async function expireStalePayments() {
  await prisma.order.updateMany({
    where: { paymentStatus: 'PENDING', khqrExpiresAt: { lt: new Date() } },
    data: { paymentStatus: 'EXPIRED' }
  });
}
