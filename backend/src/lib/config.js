import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

export const PORT = Number(process.env.PORT) || 4000;
export const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not set. Copy backend/.env.example to backend/.env first.');
}

// Demo mode enables the "Simulate scan" KHQR button and the admin
// "Reset demo data" action. Turn it off for a real deployment.
export const DEMO_MODE = (process.env.DEMO_MODE ?? 'true') === 'true';
export const DEMO_PASSWORD = '123456';

export const BAKONG_ACCOUNT_ID = process.env.BAKONG_MERCHANT_ID || 'roast_co@wing';
export const BAKONG_KHQR_TEMPLATE = process.env.BAKONG_KHQR_TEMPLATE_BASE64
  ? Buffer.from(process.env.BAKONG_KHQR_TEMPLATE_BASE64, 'base64').toString('utf8')
  : '';
export const BAKONG_KHQR_STATIC = (process.env.BAKONG_KHQR_STATIC ?? 'false') === 'true';
export const MERCHANT_NAME = process.env.MERCHANT_NAME || 'Coffee Shop';
export const BAKONG_WEBHOOK_SECRET = process.env.BAKONG_WEBHOOK_SECRET || '';

export const prisma = new PrismaClient();
