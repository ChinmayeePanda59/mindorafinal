import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store/jsonStore.js';
import { buildSeed } from '../seed/buildSeed.js';
import { evaluateStudentInactivity, runInactivityCheck } from '../src/jobs/inactivity.js';
import { runAlertEscalation, SIMULATED_JUMP_MS } from '../src/jobs/escalation.js';

const DAY = 24 * 60 * 60 * 1000;

let tempDir, dbFile, store, server, base;

before(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'mindora-test-'));
  dbFile = join(tempDir, 'db.json');
  store = createStore({ file: dbFile, initial: buildSeed() });
  server = createApp(store).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => {
  server.close();
  rmSync(tempDir, { recursive: true, force: true });
});

const call = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

test('scenarios 1-2: normal check-in creates no alert; repeated concerning pattern auto-notifies assigned mentor without private note', async () => {
  await call('POST', '/demo/reset');

  // 1. Normal check-in on s-2 (Rohan, assigned to mentor-iyer)
  const normal = await call('POST', '/checkins', {
    studentId: 's-2',
    mood: 'Okay',
    stress: 2,
    sleepQuality: 4,
    energy: 4,
    motivation: 4,
    note: 'Private normal note that must stay hidden.',
  });
  assert.equal(normal.status, 201);
  assert.equal(normal.body.alerts.wellbeingAlert, null);
  assert.equal(normal.body.alerts.safetyAlert, null);

  // 2. Repeated concerning wellbeing pattern for Ananya (mentor-rao)
  await call('POST', '/checkins', {
    studentId: 'ananya',
    mood: 'Stressed',
    stress: 4,
    sleepQuality: 2,
    energy: 2,
    motivation: 2,
    note: 'Secret private diary reflection',
    daysAgo: 1,
  });
  const bad2 = await call('POST', '/checkins', {
    studentId: 'ananya',
    mood: 'Overwhelmed',
    stress: 5,
    sleepQuality: 1,
    energy: 2,
    motivation: 2,
    note: 'Another private reflection',
  });
  assert.equal(bad2.status, 201);
  assert.ok(bad2.body.alerts.wellbeingAlert);
  assert.equal(bad2.body.alerts.wellbeingAlert.mentorId, 'mentor-rao');

  const mentorOverview = await call('GET', '/mentor/overview?mentorId=mentor-rao');
  assert.equal(mentorOverview.status, 200);
  assert.ok(mentorOverview.body.notifications.some((n) => n.studentId === 'ananya' && n.alertType === 'wellbeing'));
  // Ensure private check-in reflection is NEVER exposed in mentor notifications or student profile
  assert.ok(!JSON.stringify(mentorOverview.body).includes('Secret private diary reflection'));
  const profile = await call('GET', '/mentor/students/ananya?mentorId=mentor-rao');
  assert.equal(profile.status, 200);
  assert.ok(!JSON.stringify(profile.body).includes('Secret private diary reflection'));
});

test('scenarios 3-5: 3-day inactivity warning, 5-day priority follow-up, deduplication, safeguards, and reset on check-in', async () => {
  await call('POST', '/demo/reset');

  // Newly registered student before first expected check-in must NOT alert
  const newStudent = { id: 'new-1', role: 'student', mentorId: 'mentor-rao', registeredAt: new Date(Date.now() - 1 * DAY).toISOString(), checkInCadenceDays: 1 };
  assert.equal(evaluateStudentInactivity(newStudent, [], Date.now()).inactive, false);

  // Student on approved leave must NOT alert
  const leaveStudent = { id: 'lv-1', role: 'student', mentorId: 'mentor-rao', approvedLeaveUntil: new Date(Date.now() + 2 * DAY).toISOString(), checkInCadenceDays: 1 };
  const oldCk = [{ mood: 'Okay', createdAt: new Date(Date.now() - 6 * DAY).toISOString() }];
  assert.equal(evaluateStudentInactivity(leaveStudent, oldCk, Date.now()).inactive, false);

  // 3. Simulate +3 days inactivity -> warning (P3) for s-2 (latest check-in was 1d ago -> becomes 4d)
  const sim3 = await call('POST', '/mentor/simulate-inactivity', { daysAhead: 3 });
  assert.equal(sim3.status, 200);
  const s2Alert = sim3.body.alerts.find((a) => a.studentId === 's-2');
  assert.ok(s2Alert);
  assert.equal(s2Alert.type, 'inactivity');
  assert.equal(s2Alert.priority, 'P3');

  // Running +3d again does NOT create duplicate alerts
  const sim3Again = await call('POST', '/mentor/simulate-inactivity', { daysAhead: 3 });
  assert.equal(sim3Again.body.alerts.filter((a) => a.studentId === 's-2').length, 0);

  // 4. Simulate +5 days inactivity -> upgrades s-2 alert to P2 priority follow-up without duplicating
  const sim5 = await call('POST', '/mentor/simulate-inactivity', { daysAhead: 5 });
  const upgraded = sim5.body.alerts.find((a) => a.studentId === 's-2');
  assert.ok(upgraded);
  assert.equal(upgraded.id, s2Alert.id);
  assert.equal(upgraded.priority, 'P2');

  // 5. Student resumes checking in -> inactivity counter resets and alert auto-resolves
  const resumed = await call('POST', '/checkins', { studentId: 's-2', mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 4 });
  assert.equal(resumed.status, 201);
  assert.ok(resumed.body.alerts.inactivityResetCount >= 1);
  const alertAfter = await call('GET', `/mentor/alerts/${s2Alert.id}?actorId=mentor-iyer`);
  assert.equal(alertAfter.body.status, 'resolved');
});

test('scenario 6: urgent safety disclosure triggers immediate P1 escalation without waiting for multiple check-ins or 48h', async () => {
  await call('POST', '/demo/reset');
  const res = await call('POST', '/checkins', {
    studentId: 's-2',
    mood: 'Not good',
    stress: 5,
    sleepQuality: 1,
    energy: 1,
    motivation: 1,
    note: 'I feel like I want to hurt myself tonight.',
  });
  assert.equal(res.status, 201);
  assert.ok(res.body.alerts.safetyAlert);
  assert.equal(res.body.alerts.safetyAlert.priority, 'P1');
  assert.equal(res.body.alerts.safetyAlert.type, 'safety');
  assert.ok(res.body.alerts.urgentCase);
  assert.equal(res.body.alerts.urgentCase.priority, 'P1');
  assert.ok(res.body.alerts.safetyContacts.length > 0);
});

test('scenarios 7-10: mentor review, intervention, 48h alert escalation, cross-mentor isolation, admin reassignment, and persistence', async () => {
  await call('POST', '/demo/reset');

  // Generate wellbeing alert for Ananya (mentor-rao) and Rohan (mentor-iyer)
  await call('POST', '/checkins', { studentId: 'ananya', mood: 'Stressed', stress: 4, sleepQuality: 2, energy: 2, motivation: 2 });
  const ananyaOverview = await call('GET', '/mentor/overview?mentorId=mentor-rao');
  const alertId = ananyaOverview.body.alerts.find((a) => a.studentId === 'ananya').id;

  // 9. Cross-mentor isolation: mentor-iyer cannot access Ananya's profile or alert
  assert.equal((await call('GET', '/mentor/students/ananya?mentorId=mentor-iyer')).status, 403);
  assert.equal((await call('GET', `/mentor/alerts/${alertId}?actorId=mentor-iyer`)).status, 403);

  // 7. Mentor reviews alert & records intervention
  const updated = await call('PATCH', `/mentor/alerts/${alertId}`, {
    actorId: 'mentor-rao',
    markReviewed: true,
    contactAttempted: true,
    studentContacted: true,
    confidentialNote: 'Met privately; scheduled lighter lab milestones.',
    followUpDate: '2026-12-20',
    supportProvided: 'Workload adjustment & study plan',
    outcome: 'Student felt supported',
  });
  assert.equal(updated.status, 200);
  assert.ok(updated.body.reviewedAt);
  assert.equal(updated.body.studentContacted, true);
  assert.equal(updated.body.confidentialNotes.length, 1);
  assert.equal(updated.body.followUpDate, '2026-12-20');

  // 8. Create an unreviewed alert on Rahul (mentor-rao) and simulate 48h escalation
  await call('POST', '/checkins', { studentId: 'rahul', mood: 'Overwhelmed', stress: 5, sleepQuality: 1, energy: 1, motivation: 1 });
  const rahulAlerts = (await call('GET', '/mentor/overview?mentorId=mentor-rao')).body.alerts.filter((a) => a.studentId === 'rahul');
  assert.equal(rahulAlerts.length, 1);
  const esc = runAlertEscalation(store, Date.now() + SIMULATED_JUMP_MS, { simulated: true });
  assert.ok(esc.some((a) => a.id === rahulAlerts[0].id));
  assert.equal(store.getAlert(rahulAlerts[0].id).status, 'escalated');
  // Ananya's reviewed alert must NOT escalate
  assert.notEqual(store.getAlert(alertId).status, 'escalated');

  // 1. Admin reassigns Ananya to mentor-iyer -> persists
  const reassign = await call('PATCH', '/admin/assignments/ananya', { mentorId: 'mentor-iyer' });
  assert.equal(reassign.status, 200);
  assert.equal(reassign.body.mentorId, 'mentor-iyer');
  // Now mentor-iyer CAN access Ananya, and mentor-rao CANNOT
  assert.equal((await call('GET', '/mentor/students/ananya?mentorId=mentor-iyer')).status, 200);
  assert.equal((await call('GET', '/mentor/students/ananya?mentorId=mentor-rao')).status, 403);

  // 10. Persistence across store reload from disk
  const reloaded = createStore({ file: dbFile });
  assert.equal(reloaded.getUser('ananya').mentorId, 'mentor-iyer');
  assert.equal(reloaded.getAlert(alertId).confidentialNotes.length, 1);
  assert.ok(reloaded.listAuditLogs().length > 0);
});
