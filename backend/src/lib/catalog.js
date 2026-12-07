// Single source of truth for drink options, pricing rules and stock usage.
// The frontend reads OPTION_GROUPS from GET /api/config, and the server
// re-prices every cart line from the database so client prices are never trusted.

export const CATEGORIES = ['Hot Coffee', 'Cold Drinks', 'Pastries & Cakes', 'Take-Home Beans'];
export const DRINK_CATEGORIES = ['Hot Coffee', 'Cold Drinks'];

export const DELIVERY_FEE = 1.5;
export const POINTS_PER_DOLLAR = 10;
export const REDEEM_POINTS = 100;
export const REDEEM_VALUE = 2.0;
export const KHQR_TTL_MS = 3 * 60 * 1000;

export const OPTION_GROUPS = {
  size: {
    type: 'single',
    label: { en: 'Size', kh: 'ទំហំ' },
    default: 'regular',
    choices: [
      { id: 'regular', en: 'Regular (12oz)', kh: 'ធម្មតា (12oz)', short: 'Regular', price: 0 },
      { id: 'large', en: 'Large (16oz)', kh: 'ធំ (16oz)', short: 'Large', price: 0.75 }
    ]
  },
  milk: {
    type: 'single',
    label: { en: 'Milk', kh: 'ទឹកដោះគោ' },
    default: 'whole',
    choices: [
      { id: 'whole', en: 'Fresh Milk', kh: 'ទឹកដោះគោស្រស់', short: 'Fresh Milk', price: 0 },
      { id: 'oat', en: 'Oat Milk', kh: 'ទឹកដោះ Oat', short: 'Oat Milk', price: 0.5 },
      { id: 'almond', en: 'Almond Milk', kh: 'ទឹកដោះអាល់ម៉ុន', short: 'Almond Milk', price: 0.5 },
      { id: 'none', en: 'No Milk', kh: 'គ្មានទឹកដោះគោ', short: 'No Milk', price: 0 }
    ]
  },
  sweetness: {
    type: 'single',
    label: { en: 'Sweetness', kh: 'កម្រិតផ្អែម' },
    default: '100',
    choices: [
      { id: '0', en: '0% (No Sugar)', kh: '០% (គ្មានស្ករ)', short: '0% Sweet', price: 0 },
      { id: '25', en: '25%', kh: '២៥%', short: '25% Sweet', price: 0 },
      { id: '50', en: '50%', kh: '៥០%', short: '50% Sweet', price: 0 },
      { id: '75', en: '75%', kh: '៧៥%', short: '75% Sweet', price: 0 },
      { id: '100', en: '100% (Normal)', kh: '១០០% (ធម្មតា)', short: '100% Sweet', price: 0 }
    ]
  },
  ice: {
    type: 'single',
    label: { en: 'Ice', kh: 'ទឹកកក' },
    default: 'normal',
    choices: [
      { id: 'normal', en: 'Normal Ice', kh: 'ទឹកកកធម្មតា', short: 'Normal Ice', price: 0 },
      { id: 'less', en: 'Less Ice', kh: 'ទឹកកកតិច', short: 'Less Ice', price: 0 },
      { id: 'none', en: 'No Ice', kh: 'គ្មានទឹកកក', short: 'No Ice', price: 0 }
    ]
  },
  toppings: {
    type: 'multi',
    label: { en: 'Toppings & Extras', kh: 'គ្រឿងបន្ថែម' },
    default: [],
    choices: [
      { id: 'shot', en: 'Extra Espresso Shot', kh: 'បន្ថែមកាហ្វេ ១ Shot', short: '+Shot', price: 0.75 },
      { id: 'caramel', en: 'Caramel Drizzle', kh: 'ការ៉ាមែល', short: '+Caramel', price: 0.5 },
      { id: 'vanilla', en: 'Vanilla Syrup', kh: 'ស៊ីរ៉ូវ៉ានីឡា', short: '+Vanilla', price: 0.5 },
      { id: 'cream', en: 'Whipped Cream', kh: 'ក្រែម', short: '+Cream', price: 0.5 },
      { id: 'boba', en: 'Brown Sugar Boba', kh: 'គុជស្ករត្នោត', short: '+Boba', price: 0.75 }
    ]
  },
  grind: {
    type: 'single',
    label: { en: 'Grind', kh: 'ការកិន' },
    default: 'whole',
    choices: [
      { id: 'whole', en: 'Whole Bean', kh: 'គ្រាប់ទាំងមូល', short: 'Whole Bean', price: 0 },
      { id: 'espresso', en: 'Espresso Grind', kh: 'កិនសម្រាប់ Espresso', short: 'Espresso Grind', price: 0 },
      { id: 'filter', en: 'Filter / Drip Grind', kh: 'កិនសម្រាប់ Drip', short: 'Filter Grind', price: 0 },
      { id: 'press', en: 'French Press Grind', kh: 'កិនសម្រាប់ French Press', short: 'Press Grind', price: 0 }
    ]
  }
};

export const DEFAULT_OPTIONS_BY_CATEGORY = {
  'Hot Coffee': 'size,milk,sweetness,toppings',
  'Cold Drinks': 'size,milk,sweetness,ice,toppings',
  'Pastries & Cakes': '',
  'Take-Home Beans': 'grind'
};

export function parseOptionList(str) {
  return String(str || '')
    .split(',')
    .map(s => s.trim())
    .filter(g => OPTION_GROUPS[g]);
}

export function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Validate a customer's selections against the product's allowed option groups
 * and return the priced, normalized line.
 */
export function priceLine(product, rawSelections = {}, rawQty = 1) {
  const qty = Math.max(1, Math.min(20, parseInt(rawQty, 10) || 1));
  const groups = parseOptionList(product.options);
  const selections = {};
  let unitPrice = product.price;
  const detailParts = [];

  for (const gid of groups) {
    const group = OPTION_GROUPS[gid];
    const raw = rawSelections[gid];
    if (group.type === 'multi') {
      const picked = Array.isArray(raw) ? raw : [];
      const valid = group.choices.filter(c => picked.includes(c.id));
      selections[gid] = valid.map(c => c.id);
      valid.forEach(c => {
        unitPrice += c.price;
        detailParts.push(c.short);
      });
    } else {
      const choice = group.choices.find(c => c.id === raw) || group.choices.find(c => c.id === group.default);
      selections[gid] = choice.id;
      unitPrice += choice.price;
      detailParts.push(choice.short);
    }
  }

  unitPrice = round2(unitPrice);
  return {
    productId: product.id,
    name: product.name,
    category: product.category,
    coffee: product.coffee !== false,
    qty,
    selections,
    details: detailParts.join(' · ') || 'Standard',
    unitPrice,
    lineTotal: round2(unitPrice * qty)
  };
}

/** Stock used by one priced line, keyed by inventory SKU. */
export function stockUsage(line) {
  const usage = {};
  const add = (sku, amt) => { usage[sku] = round3((usage[sku] || 0) + amt); };
  const q = line.qty;
  const s = line.selections || {};

  if (DRINK_CATEGORIES.includes(line.category)) {
    const large = s.size === 'large';
    add('cups', q);
    if (line.coffee !== false) add('beans', q * (large ? 0.022 : 0.018));
    if (s.toppings?.includes('shot')) add('beans', q * 0.009);
    const milkL = q * (large ? 0.25 : 0.2);
    if (s.milk === 'whole') add('milk-fresh', milkL);
    if (s.milk === 'oat') add('milk-oat', milkL);
    if (s.milk === 'almond') add('milk-almond', milkL);
    const sweet = s.sweetness === undefined ? 0 : Number(s.sweetness);
    if (sweet > 0) add('sugar', q * 0.03 * (sweet / 100));
  }
  if (line.category === 'Take-Home Beans') add('retail-bags', q);
  return usage;
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}
