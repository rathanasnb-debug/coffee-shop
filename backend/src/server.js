import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { PORT, DEMO_MODE, MERCHANT_NAME, prisma } from './lib/config.js';
import { attachRealtime } from './lib/realtime.js';
import { expireStalePayments } from './lib/orders.js';
import {
  CATEGORIES, OPTION_GROUPS, DEFAULT_OPTIONS_BY_CATEGORY, DELIVERY_FEE,
  POINTS_PER_DOLLAR, REDEEM_POINTS, REDEEM_VALUE, KHQR_TTL_MS
} from './lib/catalog.js';
import authRoutes from './routes/auth.js';
import menuRoutes from './routes/menu.js';
import adminRoutes from './routes/admin.js';
import { ordersRouter, promosRouter, paymentsRouter } from './routes/orders.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// The React app's production build (`npm run build` in /frontend).
const FRONTEND_DIST = path.resolve(__dirname, '../../frontend/dist');

const app = express();
const server = createServer(app);
attachRealtime(server);

app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Public settings the frontend needs to render options and totals.
app.get('/api/config', (req, res) => {
  res.json({
    demoMode: DEMO_MODE,
    merchantName: MERCHANT_NAME,
    categories: CATEGORIES,
    optionGroups: OPTION_GROUPS,
    defaultOptionsByCategory: DEFAULT_OPTIONS_BY_CATEGORY,
    deliveryFee: DELIVERY_FEE,
    pointsPerDollar: POINTS_PER_DOLLAR,
    redeemPoints: REDEEM_POINTS,
    redeemValue: REDEEM_VALUE,
    khqrTtlMs: KHQR_TTL_MS
  });
});

app.get('/api/health', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/promos', promosRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/admin', adminRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

// Serve the built SPA from the same origin so one command runs the whole system.
// Hashed assets can be cached for good; index.html must always be fresh.
app.use(express.static(FRONTEND_DIST, {
  index: false,
  setHeaders: (res, file) => {
    if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
}));
app.get('*', (req, res) => {
  const index = path.join(FRONTEND_DIST, 'index.html');
  if (!fs.existsSync(index)) {
    return res.status(503).type('text/plain').send(
      'The frontend is not built yet.\n\n' +
      'Run "npm run build" in the frontend folder, or use the Vite dev server: "npm run dev" in frontend, then open http://localhost:5173'
    );
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(index);
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

setInterval(() => expireStalePayments().catch(console.error), 30000);

server.listen(PORT, () => {
  console.log(`Coffee Shop running at http://localhost:${PORT}  (demo mode: ${DEMO_MODE ? 'on' : 'off'})`);
});
