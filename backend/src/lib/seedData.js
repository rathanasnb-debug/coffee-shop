import bcrypt from 'bcryptjs';
import { DEMO_PASSWORD } from './config.js';
import { DEFAULT_OPTIONS_BY_CATEGORY, priceLine, round2, POINTS_PER_DOLLAR } from './catalog.js';

const img = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=80`;

export const PRODUCTS = [
  { id: 'p1', name: 'Artisan Flat White', category: 'Hot Coffee', price: 4.5, description: 'Double ristretto poured over velvety micro-foamed milk.', image: img('photo-1577968897966-3d4325b36b61'), featured: true },
  { id: 'p2', name: 'Iced Caramel Macchiato', category: 'Cold Drinks', price: 5.25, description: 'Chilled milk layered with rich espresso and house-made salted caramel.', image: img('photo-1461023058943-07fcbe16d735'), featured: true },
  { id: 'p3', name: 'Kyoto Cold Brew', category: 'Cold Drinks', price: 4.75, description: '18-hour slow-dripped single-origin beans served over crystal ice.', image: img('photo-1517701550927-30cf4ba1dba5'), featured: true, options: 'size,sweetness,ice,toppings' },
  { id: 'p4', name: 'Khmer Iced Latte', category: 'Cold Drinks', price: 3.5, description: 'Strong Mondulkiri robusta with sweetened condensed milk, the Phnom Penh way.', image: img('photo-1509042239860-f550ce710b93'), featured: true },
  { id: 'p5', name: 'Classic Cappuccino', category: 'Hot Coffee', price: 4.0, description: 'Equal parts espresso, steamed milk and a deep cap of foam.', image: img('photo-1572442388796-11668a67e53d') },
  { id: 'p6', name: 'Americano', category: 'Hot Coffee', price: 3.0, description: 'House espresso lengthened with hot water. Clean, bold, simple.', image: img('photo-1495474472287-4d71bcdd2085'), options: 'size,sweetness,toppings' },
  { id: 'p7', name: 'Iced Matcha Latte', category: 'Cold Drinks', price: 4.5, description: 'Ceremonial-grade Uji matcha whisked over milk and ice.', image: img('photo-1515823064-d6e0c04616a7'), coffee: false },
  { id: 'p8', name: 'Passion Fruit Soda', category: 'Cold Drinks', price: 3.25, description: 'Fresh passion fruit, lime and sparkling water. Caffeine free.', image: img('photo-1513558161293-cdaf765ed2fd'), coffee: false, options: 'size,sweetness,ice' },
  { id: 'p9', name: 'Almond Butter Croissant', category: 'Pastries & Cakes', price: 3.75, description: 'Flaky French pastry baked every morning with roasted almond frangipane.', image: img('photo-1555507036-ab1f4038808a') },
  { id: 'p10', name: 'Chocolate Lava Cake', category: 'Pastries & Cakes', price: 4.25, description: 'Warm dark chocolate cake with a molten Kampot pepper ganache centre.', image: img('photo-1578985545062-69928b1d9587') },
  { id: 'p11', name: 'Banana Bread Slice', category: 'Pastries & Cakes', price: 2.75, description: 'Moist loaf made with local nam wah bananas and palm sugar.', image: img('photo-1606101273945-e9eba91c0dc4'), soldOut: true },
  { id: 'p12', name: 'Mondulkiri Single-Origin Beans (250g)', category: 'Take-Home Beans', price: 14.0, description: 'Medium-dark roast from the Cambodian highlands with cacao and honey notes.', image: img('photo-1559056199-641a0ac8b55e') },
  { id: 'p13', name: 'Ratanakiri Robusta Beans (250g)', category: 'Take-Home Beans', price: 12.0, description: 'Bold, low-acid robusta roasted for Khmer-style iced coffee at home.', image: img('photo-1447933601403-0c6688de566e') }
].map((p, i) => ({
  coffee: true,
  featured: false,
  soldOut: false,
  options: DEFAULT_OPTIONS_BY_CATEGORY[p.category],
  sortOrder: i,
  ...p
}));

export const INVENTORY = [
  { sku: 'beans', name: 'House Espresso Beans', qty: 18.5, unit: 'kg', threshold: 5 },
  { sku: 'milk-fresh', name: 'Fresh Milk', qty: 30, unit: 'L', threshold: 10 },
  { sku: 'milk-oat', name: 'Oat Barista Milk', qty: 24, unit: 'L', threshold: 8 },
  { sku: 'milk-almond', name: 'Almond Milk', qty: 6, unit: 'L', threshold: 4 },
  { sku: 'sugar', name: 'Cane Sugar Syrup', qty: 9, unit: 'L', threshold: 3 },
  { sku: 'cups', name: '16oz Biodegradable Cups', qty: 320, unit: 'pcs', threshold: 100 },
  { sku: 'retail-bags', name: '250g Retail Bean Bags', qty: 40, unit: 'pcs', threshold: 10 }
];

const DAILY_EXPENSES = [
  { label: 'Shop rent (daily share)', category: 'rent', amount: 25 },
  { label: 'Staff salaries (daily share)', category: 'salary', amount: 55 },
  { label: 'Electricity, water & internet', category: 'utilities', amount: 12 },
  { label: 'Ingredients: milk, cakes, syrups', category: 'ingredients', amount: 38 },
  { label: 'Delivery rider fees', category: 'delivery', amount: 8 },
  { label: 'Facebook & TikTok promotion', category: 'marketing', amount: 5 }
];

// Deterministic pseudo-random generator so demo data is identical on every reset.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function atTime(daysAgo, hour, minute) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function minsAgo(n) {
  return new Date(Date.now() - n * 60000);
}

function buildOrder({ code, customer, type, lines, status, createdAt, deliveryLocation = '', pickupNote = '' }) {
  const items = lines.map(([pid, sel, qty]) => priceLine(PRODUCTS.find(p => p.id === pid), sel, qty));
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const deliveryFee = type === 'delivery' ? 1.5 : 0;
  const total = round2(subtotal + deliveryFee);
  return {
    code,
    customerId: customer.id,
    customerName: customer.name,
    type,
    pickupNote,
    deliveryLocation,
    itemsJson: JSON.stringify(items),
    subtotal,
    deliveryFee,
    discount: 0,
    total,
    pointsEarned: Math.floor(total * POINTS_PER_DOLLAR),
    paymentMethod: 'KHQR',
    paymentStatus: 'PAID',
    paidAt: createdAt,
    status,
    createdAt,
    updatedAt: createdAt
  };
}

export async function seedDatabase(prisma, { wipe = false } = {}) {
  if (wipe) {
    await prisma.order.deleteMany();
    await prisma.expense.deleteMany();
    await prisma.promoCode.deleteMany();
    await prisma.inventoryItem.deleteMany();
    await prisma.product.deleteMany();
    await prisma.user.deleteMany();
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = [
    { id: 'u1', name: 'Alex Chen', emailOrPhone: 'alex@roast.co', role: 'customer', points: 140, address: 'Camko City, Russei Keo, Phnom Penh' },
    { id: 'u2', name: 'Sokha Barista', emailOrPhone: 'barista@roast.co', role: 'barista', points: 0 },
    { id: 'u3', name: 'Dara Owner', emailOrPhone: 'admin@roast.co', role: 'admin', points: 0 },
    { id: 'u4', name: 'Sreyneang Kim', emailOrPhone: '012345678', role: 'customer', points: 320, address: 'TK Avenue, Toul Kork, Phnom Penh' },
    { id: 'u5', name: 'Visal Pich', emailOrPhone: 'visal@student.edu.kh', role: 'customer', points: 60 }
  ];
  for (const u of users) {
    await prisma.user.upsert({ where: { emailOrPhone: u.emailOrPhone }, update: {}, create: { ...u, passwordHash } });
  }

  for (const p of PRODUCTS) {
    await prisma.product.upsert({ where: { id: p.id }, update: {}, create: p });
  }

  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  const promos = [
    { code: 'ROAST20', discount: 20, active: true, expiresAt: nextMonth },
    { code: 'KHQR10', discount: 10, active: true, expiresAt: null },
    { code: 'STUDENT15', discount: 15, active: false, expiresAt: null }
  ];
  for (const p of promos) {
    await prisma.promoCode.upsert({ where: { code: p.code }, update: {}, create: p });
  }

  for (const item of INVENTORY) {
    await prisma.inventoryItem.upsert({ where: { sku: item.sku }, update: {}, create: item });
  }

  // Only generate history on an empty order table so re-running the seed is safe.
  if ((await prisma.order.count()) > 0) return;

  const rand = rng(12);
  const customers = users.filter(u => u.role === 'customer');
  const drinkIds = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'];
  const foodIds = ['p9', 'p10', 'p12'];
  const orders = [];
  let codeNo = 100;

  const randomOrder = (daysAgo, fromHour, toHour) => {
    const lines = [[drinkIds[Math.floor(rand() * drinkIds.length)], { size: rand() > 0.6 ? 'large' : 'regular', sweetness: ['50', '75', '100'][Math.floor(rand() * 3)] }, rand() > 0.8 ? 2 : 1]];
    if (rand() > 0.55) lines.push([drinkIds[Math.floor(rand() * drinkIds.length)], { size: 'regular' }, 1]);
    if (rand() > 0.6) lines.push([foodIds[Math.floor(rand() * foodIds.length)], {}, 1]);
    const customer = customers[Math.floor(rand() * customers.length)];
    const isDelivery = rand() > 0.7;
    return buildOrder({
      code: `RC-${codeNo++}`,
      customer,
      type: isDelivery ? 'delivery' : 'pickup',
      deliveryLocation: isDelivery ? customer.address || 'TK Avenue, Toul Kork, Phnom Penh' : '',
      pickupNote: isDelivery ? '' : 'Counter Pick-Up',
      lines,
      status: 'completed',
      createdAt: atTime(daysAgo, fromHour + Math.floor(rand() * (toHour - fromHour)), Math.floor(rand() * 60))
    });
  };

  // Last 6 days of completed sales for the dashboard chart.
  for (let day = 6; day >= 1; day--) {
    const count = 22 + Math.floor(rand() * 14);
    for (let n = 0; n < count; n++) orders.push(randomOrder(day, 7, 19));
  }
  // Earlier today, already handed over (spread over the last few hours).
  for (let n = 0; n < 18; n++) {
    const o = randomOrder(0, 0, 1);
    o.createdAt = o.paidAt = o.updatedAt = minsAgo(30 + Math.floor(rand() * 180));
    orders.push(o);
  }

  // Today: a few recent orders plus the two live orders from the mockup.
  const alex = users[0];
  orders.push(
    buildOrder({ code: 'RC-1021', customer: users[3], type: 'pickup', pickupNote: 'Counter Pick-Up', lines: [['p4', { size: 'large', sweetness: '75' }, 2]], status: 'completed', createdAt: minsAgo(55) }),
    buildOrder({ code: 'RC-1022', customer: users[4], type: 'pickup', pickupNote: 'Drive-by / Curbside Drop', lines: [['p6', { size: 'regular', sweetness: '0' }, 1], ['p9', {}, 1]], status: 'completed', createdAt: minsAgo(40) }),
    buildOrder({ code: 'RC-1023', customer: users[3], type: 'delivery', deliveryLocation: 'TK Avenue, Toul Kork, Phnom Penh', lines: [['p7', { size: 'regular', milk: 'oat', sweetness: '50', ice: 'less' }, 1]], status: 'ready', createdAt: minsAgo(12) }),
    buildOrder({ code: 'RC-1024', customer: alex, type: 'pickup', pickupNote: 'Counter Pick-Up', lines: [['p1', { size: 'large', milk: 'whole', sweetness: '50' }, 1]], status: 'making', createdAt: minsAgo(6) }),
    buildOrder({ code: 'RC-1025', customer: alex, type: 'delivery', deliveryLocation: 'Camko City, Russei Keo, Phnom Penh', lines: [['p2', { size: 'large', milk: 'oat', sweetness: '100', ice: 'less' }, 1]], status: 'pending', createdAt: minsAgo(2) })
  );
  for (const o of orders) await prisma.order.create({ data: o });

  for (let day = 6; day >= 0; day--) {
    for (const e of DAILY_EXPENSES) {
      const jitter = 0.85 + rand() * 0.3;
      await prisma.expense.create({ data: { ...e, amount: round2(e.amount * jitter), createdAt: atTime(day, 6, 30) } });
    }
  }
}
