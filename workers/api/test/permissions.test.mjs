// Run: node --experimental-strip-types --test workers/api/test/permissions.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { can, PERMISSION_MATRIX } from '../src/lib/permissions.ts';

test('owner and partner can do everything', () => {
  for (const role of ['owner', 'partner'])
    for (const a of ['view', 'create', 'edit', 'archive', 'upload', 'approve', 'export'])
      assert.equal(can(role, a, 'cow'), true, `${role} ${a}`);
});
test('manager cannot approve', () => {
  assert.equal(can('manager', 'approve', 'purchasing'), false);
  assert.equal(can('manager', 'edit', 'cow'), true);
});
test('supervisor cannot archive', () => {
  assert.equal(can('supervisor', 'archive', 'cow'), false);
  assert.equal(can('supervisor', 'upload', 'cow'), true);
});
test('operator can view/create/upload only', () => {
  assert.equal(can('operator', 'view', 'cow'), true);
  assert.equal(can('operator', 'edit', 'cow'), false);
  assert.equal(can('operator', 'archive', 'medicine'), false);
});
test('vet limited to health, medicine and cow modules', () => {
  assert.equal(can('vet', 'edit', 'medicine'), true);
  assert.equal(can('vet', 'edit', 'finance'), false);
});
test('unknown or missing role is denied', () => {
  assert.equal(can(undefined, 'view', 'cow'), false);
  assert.equal(can('hacker', 'view', 'cow'), false);
});
test('matrix defines the six documented roles', () => {
  for (const r of ['owner', 'partner', 'manager', 'supervisor', 'vet', 'operator']) assert.ok(PERMISSION_MATRIX[r], r);
});
