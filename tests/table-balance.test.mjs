import { test } from 'node:test';
import assert from 'node:assert/strict';
import f from './table-balance.fixtures.json' with { type: 'json' };
import { balanceMessage, balanceTermsList, balanceAcknowledgement, balanceDeadline, formatBalanceDate, normalizeInstagram, shortTableReference, tableSalesClosed, sameBalanceTerms, validateBalanceCheckout } from '../lib/table-balance.ts';
test('balance helpers use the common fixtures', () => {
  assert.equal(shortTableReference(f.reference), f.short);
  assert.equal(shortTableReference('other-reference'), 'other-reference');
  assert.equal(balanceMessage({ reference: f.reference, tier: 'TIGER', code: 'C7', nickname: "Kofi's 30th", terms: f.terms }), f.message);
  assert.equal(JSON.stringify(balanceTermsList(f.terms)), JSON.stringify(f.list));
  assert.equal(balanceAcknowledgement(f.terms), f.ack);
  assert.equal(balanceAcknowledgement(f.terms), 'I agree to these terms: ' + balanceTermsList(f.terms).join(' '));
  const other = { ...f.terms, payee: 'Venue', window_hours: 24, balance_cents: 123456, due_by: '2027-01-05T12:00:00Z' };
  assert.equal(balanceTermsList(other)[0], 'Pay the GHS 1,234.56 balance directly to Venue within 24 hours of this payment, and no later than 5 Jan 2027, 12:00 PM GMT.');
  assert.equal(balanceTermsList(other)[2], 'If I miss the deadline, Venue may release my table and keep my deposit.');
  assert.equal(formatBalanceDate(f.terms.due_by), f.date);
  for (const [paid, expected] of f.deadlines) assert.equal(balanceDeadline(paid, f.terms), expected);
  for (const [input, expected] of f.instagram) assert.equal(normalizeInstagram(input), expected);
  assert.equal(tableSalesClosed({ table_balance_due_by: f.terms.due_by }, Date.parse(f.terms.due_by)), true);
  assert.equal(tableSalesClosed({}), false);
  assert.equal(sameBalanceTerms(f.terms, { ...f.terms, balance_cents: 1 }), false);
});
test('balance checkout validates the server-required fields', () => {
  const valid = { table_nickname: "Kofi's 30th", accept_terms: true, instagram: '' };
  assert.equal(validateBalanceCheckout(valid), null);
  assert.equal(validateBalanceCheckout({ ...valid, table_nickname: ' ' })?.code, 'ERR_NICKNAME_REQUIRED');
  assert.equal(validateBalanceCheckout({ ...valid, table_nickname: 'a\nname' })?.code, 'ERR_NICKNAME_REQUIRED');
  assert.equal(validateBalanceCheckout({ ...valid, accept_terms: false })?.code, 'ERR_TERMS_REQUIRED');
  assert.equal(validateBalanceCheckout({ ...valid, instagram: 'bad!' })?.code, 'ERR_INVALID_INSTAGRAM');
});

test('balance dates normalize the narrow spaces used by edge ICU versions', () => {
  const prototype = Intl.DateTimeFormat.prototype;
  const original = Object.getOwnPropertyDescriptor(prototype, 'format');
  if (!original?.get) throw new Error('Expected Intl format accessor');
  const getFormat = original.get;
  Object.defineProperty(prototype, 'format', {
    configurable: true,
    get() {
      const format = getFormat.call(this);
      return (value) => format(value).replace(/ (AM|PM)$/, '\u202f$1');
    },
  });
  try {
    assert.equal(formatBalanceDate(f.terms.due_by), f.date);
    assert.equal(balanceAcknowledgement(f.terms), f.ack);
  } finally {
    Object.defineProperty(prototype, 'format', original);
  }
});
