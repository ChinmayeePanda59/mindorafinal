import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store/jsonStore.js';
import { buildSeed } from '../seed/buildSeed.js';
import { isOverdue, runEscalation, SIMULATED_JUMP_MS } from '../src/jobs/escalation.js';
import { routeCase } from '../src/routing/route.js';
import { computeAnalytics } from '../src/analytics.js';

const HOUR = 3600000;

test('routing follows the category table; Academic goes to the student mentor', () => {
  const { users } = buildSeed();
  const ananya = users.find((u) => u.id === 'ananya');
  assert.equal(routeCase('Academic', ananya, users).assignedTo, 'mentor-rao');
  assert.equal(routeCase('Emotional', ananya, users).assignedRole, 'counsellor');
  assert.equal(routeCase('Financial', ananya, users).assignedLabel, 'Student welfare office');
  assert.equal(routeCase('Personal or social', ananya, users).assignedRole, 'support');
  assert.throws(() => routeCase('Other', ananya, users));
});

test('isOverdue: only unanswered, non-P1 cases past 48h', () => {
  const now = Date.now();
  const base = { status: 'assigned', priority: 'P3', respondedAt: null, createdAt: new Date(now - 49 * HOUR).toISOString() };
  assert.equal(isOverdue(base, now), true);
  assert.equal(isOverdue({ ...base, createdAt: new Date(now - 47 * HOUR).toISOString() }, now), false);
  assert.equal(isOverdue({ ...base, priority: 'P1' }, now), false);
  assert.equal(isOverdue({ ...base, respondedAt: new Date().toISOString() }, now), false);
  assert.equal(isOverdue({ ...base, status: 'resolved' }, now), false);
  // reopened case: clock restarts at reopenedAt
  assert.equal(isOverdue({ ...base, status: 'reopened', reopenedAt: new Date(now - HOUR).toISOString() }, now), false);
});

test('simulated escalation escalates only the unanswered seed case (Rahul)', () => {
  const store = createStore({ initial: buildSeed() });
  assert.equal(runEscalation(store).length, 0, 'nothing overdue in real time');
  const escalated = runEscalation(store, Date.now() + SIMULATED_JUMP_MS, { simulated: true });
  assert.deepEqual(escalated.map((c) => c.id), ['case_rahul']);
  const c = store.getCase('case_rahul');
  assert.equal(c.status, 'escalated');
  assert.equal(c.escalatedTo, 'supervisor-menon');
  assert.match(c.history.at(-1).text, /simulated/);
});

test('analytics hides groups smaller than 5 and exposes no text', () => {
  const a = computeAnalytics(buildSeed().cases);
  const byCat = Object.fromEntries(a.byCategory.map((g) => [g.category, g]));
  assert.equal(byCat.Academic.count, 9); // 8 historical + Rahul
  assert.equal(byCat.Urgent.count, null);
  assert.equal(byCat.Urgent.hidden, true);
  assert.equal(a.totalRequests, 28);
  assert.equal(typeof a.avgResponseHours, 'number');
  assert.equal(typeof a.followUpRate, 'number');
  assert.ok(!JSON.stringify(a).includes('demo case'), 'no free text');

  const tiny = computeAnalytics(buildSeed().cases.slice(0, 3));
  assert.equal(tiny.totalRequests, null);
  assert.equal(tiny.avgResponseHours, null);
});
