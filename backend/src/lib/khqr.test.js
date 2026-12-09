import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { buildKhqr, crc16 } from './khqr.js';

const tlv = (tag, value) => tag + String(value.length).padStart(2, '0') + value;

function staticTemplate(currency = '840') {
  const body = [
    tlv('00', '01'),
    tlv('01', '11'),
    tlv('30', tlv('00', 'merchant-account')),
    tlv('40', tlv('00', 'bank-info')),
    tlv('52', '5814'),
    tlv('53', currency),
    tlv('58', 'KH'),
    tlv('59', 'Coffee Shop'),
    tlv('60', 'Phnom Penh')
  ].join('');
  const withCrcTag = body + '6304';
  return withCrcTag + crc16(withCrcTag);
}

function parseFields(payload) {
  const fields = new Map();
  let offset = 0;
  while (offset < payload.length) {
    const tag = payload.slice(offset, offset + 2);
    const length = Number(payload.slice(offset + 2, offset + 4));
    const valueStart = offset + 4;
    fields.set(tag, payload.slice(valueStart, valueStart + length));
    offset = valueStart + length;
  }
  return fields;
}

test('builds a dynamic order QR from the merchant template', () => {
  const template = staticTemplate();
  const originalFields = parseFields(template.slice(0, -8));
  const { qrString, md5 } = buildKhqr({
    template,
    amount: 13.5,
    billNumber: 'RC-1234',
    expiresAt: new Date(1700000000000)
  });
  const fields = parseFields(qrString.slice(0, -8));
  const references = parseFields(fields.get('62'));

  assert.equal(fields.get('01'), '12');
  assert.equal(fields.get('30'), originalFields.get('30'));
  assert.equal(fields.get('40'), originalFields.get('40'));
  assert.equal(fields.get('54'), '13.50');
  assert.equal(references.get('01'), 'RC-1234');
  assert.equal(qrString.slice(-4), crc16(qrString.slice(0, -4)));
  assert.equal(md5.length, 32);
});

test('returns the configured merchant template unchanged in static mode', () => {
  const template = staticTemplate();
  const billNumber = 'RC-1234';
  const { qrString, md5 } = buildKhqr({
    template,
    amount: 13.5,
    billNumber,
    expiresAt: new Date(1700000000000),
    staticTemplate: true
  });

  assert.equal(qrString, template);
  assert.equal(md5, crypto.createHash('md5').update(template + billNumber).digest('hex'));
});

test('formats KHR order amounts as whole riel', () => {
  const { qrString } = buildKhqr({
    template: staticTemplate('116'),
    amount: 1350.4,
    billNumber: 'RC-5678',
    expiresAt: new Date(1700000000000)
  });
  const fields = parseFields(qrString.slice(0, -8));

  assert.equal(fields.get('54'), '1350');
});

test('rejects a merchant template with an invalid checksum', () => {
  assert.throws(() => buildKhqr({
    template: staticTemplate().slice(0, -1) + '0',
    amount: 1,
    billNumber: 'RC-0001',
    expiresAt: new Date(1700000000000)
  }), /invalid CRC/i);
});
