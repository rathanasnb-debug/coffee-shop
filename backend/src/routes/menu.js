import { Router } from 'express';
import { prisma } from '../lib/config.js';
import { h, str, num, fail } from '../lib/http.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { realtime } from '../lib/realtime.js';
import { CATEGORIES, DEFAULT_OPTIONS_BY_CATEGORY, parseOptionList } from '../lib/catalog.js';

const router = Router();

router.get('/', h(async (req, res) => {
  res.json(await prisma.product.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }));
}));

function productInput(body, partial) {
  const data = {};
  const has = k => body[k] !== undefined;
  if (!partial || has('name')) data.name = str(body.name, { max: 80, required: true, field: 'Name' });
  if (!partial || has('category')) {
    if (!CATEGORIES.includes(body.category)) fail(400, 'Please choose a valid category.');
    data.category = body.category;
  }
  if (!partial || has('price')) data.price = Math.round(num(body.price, { min: 0, max: 1000, field: 'Price' }) * 100) / 100;
  if (has('description')) data.description = str(body.description, { max: 300, field: 'Description' });
  if (has('image')) {
    const image = str(body.image, { max: 500, field: 'Image URL' });
    if (image && !/^https?:\/\//i.test(image)) fail(400, 'Image must be an http(s) URL.');
    data.image = image;
  }
  if (has('options')) {
    const list = Array.isArray(body.options) ? body.options.join(',') : String(body.options);
    data.options = parseOptionList(list).join(',');
  } else if (!partial) {
    data.options = DEFAULT_OPTIONS_BY_CATEGORY[data.category];
  }
  for (const k of ['soldOut', 'featured', 'coffee']) if (has(k)) data[k] = !!body[k];
  return data;
}

router.post('/', authenticateToken, requireRole('admin'), h(async (req, res) => {
  const data = productInput(req.body, false);
  data.sortOrder = (await prisma.product.count()) + 1;
  const product = await prisma.product.create({ data });
  realtime.toAll('MENU_UPDATED', product);
  res.status(201).json(product);
}));

// Owners can edit everything; baristas may only toggle Sold Out.
router.patch('/:id', authenticateToken, requireRole('admin', 'barista'), h(async (req, res) => {
  let data;
  if (req.user.role === 'barista') {
    if (typeof req.body.soldOut !== 'boolean') fail(403, 'Baristas can only change Sold Out.');
    data = { soldOut: req.body.soldOut };
  } else {
    data = productInput(req.body, true);
  }
  const exists = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!exists) fail(404, 'Product not found.');
  const product = await prisma.product.update({ where: { id: req.params.id }, data });
  realtime.toAll('MENU_UPDATED', product);
  res.json(product);
}));

router.delete('/:id', authenticateToken, requireRole('admin'), h(async (req, res) => {
  const exists = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!exists) fail(404, 'Product not found.');
  await prisma.product.delete({ where: { id: req.params.id } });
  realtime.toAll('MENU_UPDATED', { id: req.params.id, deleted: true });
  res.json({ success: true });
}));

export default router;
