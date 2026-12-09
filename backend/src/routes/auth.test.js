import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';

const backendDir = fileURLToPath(new URL('../../', import.meta.url));
const testDir = mkdtempSync(path.join(tmpdir(), 'coffee-auth-test-'));
const dbPath = path.join(testDir, 'auth.sqlite').replace(/\\/g, '/');
let prisma;
let server;
let baseUrl;
let existingUser;

before(async () => {
  process.env.DATABASE_URL = `file:${dbPath}`;
  process.env.JWT_SECRET = 'isolated-coffee-auth-test-secret';
  const prismaCli = path.join(backendDir, 'node_modules', 'prisma', 'build', 'index.js');
  const setup = spawnSync(process.execPath, [
    prismaCli, 'db', 'push', '--skip-generate', '--schema', path.join(backendDir, 'prisma', 'schema.prisma')
  ], { cwd: backendDir, env: process.env, encoding: 'utf8' });
  if (setup.status !== 0) throw new Error(setup.stderr || setup.stdout || 'Could not initialize isolated auth test database.');

  ({ prisma } = await import('../lib/config.js'));
  const { default: authRoutes } = await import('./auth.js');
  existingUser = await prisma.user.create({
    data: {
      name: 'Existing Customer',
      emailOrPhone: 'Old.Customer@Example.com ',
      passwordHash: await bcrypt.hash('legacy-password-1', 10),
      role: 'customer',
      points: 275,
      address: 'Saved customer address'
    }
  });
  await prisma.order.create({
    data: {
      code: 'AUTH-OLD-ORDER',
      customerId: existingUser.id,
      customerName: existingUser.name,
      type: 'pickup',
      itemsJson: '[]',
      subtotal: 5,
      total: 5
    }
  });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({ error: err.message || 'Internal test error.' });
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (prisma) await prisma.$disconnect();
  rmSync(testDir, { recursive: true, force: true });
});

async function post(pathname, body) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { response, body: await response.json() };
}

test('existing customer signs in without changing their profile, points, or orders', async () => {
  const { response, body } = await post('/login', {
    emailOrPhone: '  OLD.CUSTOMER@example.com ',
    password: 'legacy-password-1'
  });
  assert.equal(response.status, 200);
  assert.equal(body.user.id, existingUser.id);
  assert.equal(body.user.name, 'Existing Customer');
  assert.equal(body.user.emailOrPhone, 'Old.Customer@Example.com ');
  assert.equal(body.user.address, 'Saved customer address');
  assert.equal(body.user.points, 275);
  assert.equal(Object.hasOwn(body.user, 'passwordHash'), false);

  const stored = await prisma.user.findUnique({ where: { id: existingUser.id } });
  assert.equal(stored.points, 275);
  assert.equal(await prisma.order.count({ where: { customerId: existingUser.id } }), 1);
});

test('duplicate registration is rejected without modifying the existing customer', async () => {
  const beforeCount = await prisma.user.count();
  const { response, body } = await post('/register', {
    name: 'Replacement Name',
    emailOrPhone: 'old.customer@EXAMPLE.com',
    password: 'another-password'
  });
  assert.equal(response.status, 409);
  assert.equal(body.error, 'This account already exists. Please sign in instead.');
  assert.equal(await prisma.user.count(), beforeCount);
  const stored = await prisma.user.findUnique({ where: { id: existingUser.id } });
  assert.equal(stored.name, 'Existing Customer');
  assert.equal(stored.points, 275);
});

test('new customer gets one welcome award and can sign in after registration', async () => {
  const registration = await post('/register', {
    name: 'New Customer',
    emailOrPhone: '  New.Customer@Example.com ',
    password: 'new-password-1'
  });
  assert.equal(registration.response.status, 201);
  assert.equal(registration.body.user.emailOrPhone, 'new.customer@example.com');
  assert.equal(registration.body.user.points, 50);
  assert.equal(Object.hasOwn(registration.body.user, 'passwordHash'), false);

  const stored = await prisma.user.findUnique({ where: { id: registration.body.user.id } });
  assert.equal(stored.emailOrPhone, 'new.customer@example.com');
  assert.notEqual(stored.passwordHash, 'new-password-1');
  assert.equal(await bcrypt.compare('new-password-1', stored.passwordHash), true);

  const login = await post('/login', {
    emailOrPhone: 'NEW.CUSTOMER@example.com',
    password: 'new-password-1'
  });
  assert.equal(login.response.status, 200);
  assert.equal(login.body.user.id, stored.id);
  assert.equal(login.body.user.points, 50);

  const session = await fetch(`${baseUrl}/me`, {
    headers: { Authorization: `Bearer ${login.body.token}` }
  });
  assert.equal(session.status, 200);
  assert.equal((await session.json()).id, stored.id);
});

test('incorrect password returns an authentication error', async () => {
  const { response, body } = await post('/login', {
    emailOrPhone: 'old.customer@example.com',
    password: 'incorrect-password'
  });
  assert.equal(response.status, 401);
  assert.match(body.error, /wrong email\/phone or password/i);
});

test('concurrent duplicate registrations create only one account', async () => {
  const inputs = ['Race.Customer@example.com', ' race.customer@EXAMPLE.COM '];
  const results = await Promise.all(inputs.map(emailOrPhone => post('/register', {
    name: 'Race Customer',
    emailOrPhone,
    password: 'race-password-1'
  })));
  assert.deepEqual(results.map(x => x.response.status).sort(), [201, 409]);
  assert.equal(await prisma.user.count({ where: { emailOrPhone: 'race.customer@example.com' } }), 1);
});
