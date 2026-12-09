import crypto from 'crypto';

// Builds an order-specific EMVCo/KHQR payload with a CRC16-CCITT checksum. The
// MD5 of the full string is the key Bakong uses to look up a transaction.

function tlv(tag, value) {
  const v = String(value);
  return tag + String(v.length).padStart(2, '0') + v;
}

export function crc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function clean(s, max) {
  // KHQR fields are ASCII; strip anything else and cap the length.
  return String(s).replace(/[^\x20-\x7E]/g, '').slice(0, max);
}

function parseTlvFields(payload) {
  const fields = new Map();
  let offset = 0;
  while (offset < payload.length) {
    const tag = payload.slice(offset, offset + 2);
    const length = payload.slice(offset + 2, offset + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(length)) {
      throw new Error('Configured KHQR template has an invalid TLV field.');
    }
    const valueStart = offset + 4;
    const valueEnd = valueStart + Number(length);
    if (valueEnd > payload.length || fields.has(tag)) {
      throw new Error('Configured KHQR template has an invalid TLV length or duplicate field.');
    }
    fields.set(tag, payload.slice(valueStart, valueEnd));
    offset = valueEnd;
  }
  return fields;
}

function buildFromTemplate({ template, amount, billNumber, expiresAt, staticTemplate }) {
  const source = String(template).trim();
  const crcPosition = source.length - 8;
  if (crcPosition < 0 || source.slice(crcPosition, crcPosition + 4) !== '6304' ||
      crc16(source.slice(0, -4)) !== source.slice(-4)) {
    throw new Error('Configured KHQR template has an invalid CRC.');
  }

  const fields = parseTlvFields(source.slice(0, crcPosition));
  if (fields.get('00') !== '01' || !['11', '12'].includes(fields.get('01')) ||
      ![...fields.keys()].some(tag => Number(tag) >= 26 && Number(tag) <= 51)) {
    throw new Error('Configured KHQR template is missing required merchant account fields.');
  }

  const currencyCode = fields.get('53');
  if (!['840', '116'].includes(currencyCode)) {
    throw new Error('Configured KHQR template uses an unsupported currency.');
  }

  if (staticTemplate) {
    const md5 = crypto.createHash('md5').update(source + clean(billNumber, 25)).digest('hex');
    return { qrString: source, md5 };
  }

  fields.set('01', '12');
  fields.set('54', currencyCode === '116' ? String(Math.round(amount)) : Number(amount).toFixed(2));
  const references = fields.has('62') ? parseTlvFields(fields.get('62')) : new Map();
  references.set('01', clean(billNumber, 25));
  fields.set('62', [...references.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([tag, value]) => tlv(tag, value)).join(''));
  fields.set('99', tlv('00', String(Date.now())) + tlv('01', String(expiresAt.getTime())));

  const body = [...fields.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([tag, value]) => tlv(tag, value)).join('');
  const withCrcTag = body + '6304';
  const qrString = withCrcTag + crc16(withCrcTag);
  const md5 = crypto.createHash('md5').update(qrString).digest('hex');
  return { qrString, md5 };
}

export function buildKhqr({ accountId, merchantName, city = 'Phnom Penh', amount, currency = 'USD', billNumber, expiresAt, template, staticTemplate = false }) {
  if (template) return buildFromTemplate({ template, amount, billNumber, expiresAt, staticTemplate });

  const now = Date.now();
  const body =
    tlv('00', '01') +
    tlv('01', '12') + // dynamic QR (amount included)
    tlv('29', tlv('00', clean(accountId, 32))) +
    tlv('52', '5814') + // MCC: fast food / coffee shop
    tlv('53', currency === 'KHR' ? '116' : '840') +
    tlv('54', currency === 'KHR' ? String(Math.round(amount)) : Number(amount).toFixed(2)) +
    tlv('58', 'KH') +
    tlv('59', clean(merchantName, 25)) +
    tlv('60', clean(city, 15)) +
    tlv('62', tlv('01', clean(billNumber, 25))) +
    tlv('99', tlv('00', String(now)) + tlv('01', String(expiresAt.getTime())));
  const withCrcTag = body + '6304';
  const qrString = withCrcTag + crc16(withCrcTag);
  const md5 = crypto.createHash('md5').update(qrString).digest('hex');
  return { qrString, md5 };
}

/**
 * Optional live check against the Bakong Open API. Only used when
 * BAKONG_API_TOKEN is configured; returns true when Bakong reports the
 * transaction as paid.
 */
export async function checkBakongPaid(md5) {
  const token = process.env.BAKONG_API_TOKEN;
  if (!token) return false;
  const base = process.env.BAKONG_API_URL || 'https://api-bakong.nbc.gov.kh';
  try {
    const res = await fetch(`${base}/v1/check_transaction_by_md5`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ md5 }),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data && data.responseCode === 0 && !!data.data;
  } catch {
    return false;
  }
}
