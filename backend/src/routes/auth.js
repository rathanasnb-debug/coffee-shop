import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/config.js';
import { h, str, fail } from '../lib/http.js';
import { authenticateToken, signToken, publicUser } from '../middleware/auth.js';
import { realtime } from '../lib/realtime.js';

const router = Router();

const normalizeLogin = v => str(v, { max: 120, required: true, field: 'Email or phone' }).toLowerCase();
const duplicateAccountMessage = 'This account already exists. Please sign in instead.';

async function findUserByLogin(emailOrPhone) {
  const exactMatch = await prisma.user.findUnique({ where: { emailOrPhone } });
  if (exactMatch) return exactMatch;

  const matches = await prisma.$queryRaw`
    SELECT "id" FROM "User"
    WHERE LOWER(TRIM("emailOrPhone")) = ${emailOrPhone}
    LIMIT 1
  `;
  return matches.length
    ? prisma.user.findUnique({ where: { id: matches[0].id } })
    : null;
}

router.post('/register', h(async (req, res) => {
  const name = str(req.body.name, { max: 80, required: true, field: 'Full name' });
  const emailOrPhone = normalizeLogin(req.body.emailOrPhone);
  const password = String(req.body.password || '');
  if (password.length < 6) fail(400, 'Password must be at least 6 characters.');

  const existing = await findUserByLogin(emailOrPhone);
  if (existing) fail(409, duplicateAccountMessage);

  let user;
  try {
    user = await prisma.user.create({
      data: { name, emailOrPhone, passwordHash: await bcrypt.hash(password, 10), role: 'customer', points: 50 }
    });
  } catch (err) {
    if (err.code === 'P2002') fail(409, duplicateAccountMessage);
    throw err;
  }
  realtime.toAdmins('NEW_USER', publicUser(user));
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/login', h(async (req, res) => {
  const emailOrPhone = normalizeLogin(req.body.emailOrPhone);
  const user = await findUserByLogin(emailOrPhone);
  const ok = user && (await bcrypt.compare(String(req.body.password || ''), user.passwordHash));
  if (!ok) fail(401, 'Wrong email/phone or password.');
  if (!user.active) fail(403, 'This account is suspended. Please contact the shop owner.');
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', authenticateToken, (req, res) => res.json(publicUser(req.user)));

export default router;
