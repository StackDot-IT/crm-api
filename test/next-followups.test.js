import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
// Run with: node --experimental-test-module-mocks --test test/next-followups.test.js
const prisma = {
  lead: { findMany() {} },
  followup: { findUnique() {}, update() {} },
};
mock.module('../src/config/db.js', { defaultExport: prisma });
const { getNextFollowupsService, updateFollowupService } = await import('../src/modules/followup/followup.service.js');

const actor = { id: 7, companyId: 5, branchId: 3, primaryRole: 'BRANCH_MANAGER', primaryRoleRank: 60, permissions: { FOLLOWUP: { canEdit: true } } };

test('board returns one scoped summary and distinguishes no active item', async t => {
  const summary = { id: 22, status: 'PENDING', followupType: 'CALL', scheduledAt: new Date() };
  const find = t.mock.method(prisma.lead, 'findMany', async () => [{ id: 10, followups: [summary] }, { id: 11, followups: [] }]);
  assert.deepEqual(await getNextFollowupsService('10,11,10', actor), { summaries: { 10: summary, 11: null } });
  const args = find.mock.calls[0].arguments[0];
  assert.deepEqual(args.where, { id: { in: [10, 11] }, isDeleted: false, companyId: 5, branchId: 3 });
  assert.deepEqual(args.select.followups.where, { companyId: 5, branchId: 3, status: { in: ['PENDING', 'MISSED'] } });
  assert.deepEqual(args.select.followups.orderBy, [{ status: 'desc' }, { scheduledAt: 'asc' }, { id: 'asc' }]);
  assert.equal(args.select.followups.take, 1);
  assert.deepEqual(Object.keys(args.select.followups.select), ['id', 'followupType', 'scheduledAt', 'status']);
});

test('sales staff only see their own work; missing company and invalid batches are rejected', async t => {
  const find = t.mock.method(prisma.lead, 'findMany', async () => []);
  await getNextFollowupsService('10', { ...actor, primaryRole: 'ISE', primaryRoleRank: 20 });
  assert.equal(find.mock.calls[0].arguments[0].select.followups.where.assignedToId, 7);
  assert.equal(find.mock.calls[0].arguments[0].select.followups.where.companyId, 5);
  await assert.rejects(getNextFollowupsService('10', { ...actor, companyId: null }), /company scope/);
  for (const input of [undefined, '', '1,-2', '2147483648', Array(101).fill(1).join(',')])
    await assert.rejects(getNextFollowupsService(input, actor), /valid lead IDs/);
  assert.equal(find.mock.callCount(), 1);
});

test('rescheduling rejects completed work, dates in the past for missed items, and other companies', async t => {
  let record = { id: 22, leadId: 10, companyId: 5, branchId: 3, status: 'COMPLETED' };
  t.mock.method(prisma.followup, 'findUnique', async () => record);
  const update = t.mock.method(prisma.followup, 'update', async () => { throw Error('must not update'); });
  await assert.rejects(updateFollowupService(22, {}, actor), /Cannot edit/);
  record = { ...record, status: 'MISSED' };
  await assert.rejects(updateFollowupService(22, { scheduledAt: '2000-01-01' }, actor), /future time/);
  record = { ...record, companyId: 9 };
  await assert.rejects(updateFollowupService(22, { scheduledAt: '2099-01-01' }, actor), /does not belong to your company/);
  assert.equal(update.mock.callCount(), 0);
});
