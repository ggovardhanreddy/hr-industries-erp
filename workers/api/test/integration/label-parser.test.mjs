import { test } from 'node:test';
import assert from 'node:assert/strict';
const { parseLabelText, parseExpiry } = await import('../../../../apps/web/lib/medicine-label.ts');

const LABEL = `TERRAMYCIN LA
Oxytetracycline Injection 200 mg/ml
Batch No: OT2291B
Mfg. Date: 01/2026
Exp. Date: 08/2028
Manufactured by: Zoetis India Ltd
For veterinary use only`;

test('reads fields printed on a label and marks the name for verification', () => {
  const r = parseLabelText(LABEL, 0.85, '2026-06-01');
  assert.equal(r.dosage_form.value, 'Injection'); assert.equal(r.dosage_form.source, 'label');
  assert.equal(r.strength.value, '200 mg/ml');
  assert.equal(r.batch_number.value, 'OT2291B');
  assert.equal(r.expiry_date.value, '2028-08-31');
  assert.match(r.manufacturer.value, /Zoetis/);
  assert.equal(r.name.value, 'TERRAMYCIN LA'); assert.equal(r.name.needs_verification, true);
  assert.equal(r.category.value, 'antibiotic'); assert.equal(r.category.source, 'suggestion');
  assert.ok(r.warnings.some(w => /month and year/.test(w)));
});

test('missing fields stay empty and are never invented', () => {
  const r = parseLabelText('SOME PRODUCT\nkeep away from children', 0.8);
  assert.equal(r.batch_number.source, 'not_identified'); assert.equal(r.batch_number.value, '');
  assert.equal(r.expiry_date.value, ''); assert.equal(r.strength.value, '');
  assert.ok(r.warnings.some(w => /Expiry date not found/.test(w)));
  assert.ok(!/withdrawal period of/i.test(r.description.value));
});

test('unreadable or blurry input yields an empty, warned result', () => {
  const r = parseLabelText('  ~ . ', 0.2);
  assert.equal(r.name.value, ''); assert.ok(r.warnings.length > 0);
});

test('past expiry is flagged; expiry formats parse', () => {
  const r = parseLabelText('X Y Z Tablets\nBatch AB123\nEXP 03/2020', 0.9, '2026-06-01');
  assert.equal(r.expiry_date.value, '2020-03-31'); assert.ok(r.warnings.some(w => /in the past/.test(w)));
  assert.equal(parseExpiry('31/08/2027'), '2027-08-31'); assert.equal(parseExpiry('Feb 2028'), '2028-02-29');
  assert.equal(parseExpiry('31/02/2027'), null); assert.equal(parseExpiry('13/2027'), null);
});
