import { Router } from 'express';
import { ALERT_STATUSES } from '../config.js';
import { evaluateWarning } from '../rules/warning.js';
import { evaluateStudentInactivity, runInactivityCheck } from '../jobs/inactivity.js';
import { runAlertEscalation, SIMULATED_JUMP_MS } from '../jobs/escalation.js';
import { newId } from '../store/jsonStore.js';
import { HttpError, enrichCase, nowIso, requireStudent } from './helpers.js';

const clean = (s, max = 1000) => (typeof s === 'string' ? s.trim().slice(0, max) : '');
const PRIORITY_ORDER = { P1: 1, P2: 2, P3: 3, P4: 4 };
const DAY_MS = 24 * 60 * 60 * 1000;

function requireStaff(store, actorId) {
  const actor = store.getUser(actorId);
  if (!actor || !['mentor', 'counsellor', 'supervisor'].includes(actor.role)) {
    throw new HttpError(403, 'Mentor or authorised support staff access required');
  }
  return actor;
}

function assertMentorStudentScope(actor, student) {
  if (actor.role === 'mentor' && student.mentorId !== actor.id) {
    throw new HttpError(403, 'Mentors can only access students assigned to them');
  }
}

function assertMentorAlertScope(actor, alert) {
  if (actor.role === 'mentor' && alert.mentorId !== actor.id) {
    throw new HttpError(403, 'Mentors can only access alerts for students assigned to them');
  }
}

function enrichAlert(alert, store, { includeSafeguarding = false } = {}) {
  const student = store.getUser(alert.studentId);
  const mentor = alert.mentorId ? store.getUser(alert.mentorId) : null;
  const escalatedToUser = alert.escalatedTo ? store.getUser(alert.escalatedTo) : null;
  const { safeguardingContext, ...rest } = alert;
  return {
    ...rest,
    studentName: student?.name ?? alert.studentId,
    studentProgram: student?.program ?? null,
    mentorName: mentor?.name ?? null,
    escalatedToName: escalatedToUser?.name ?? null,
    ...(includeSafeguarding && safeguardingContext ? { safeguardingContext } : {}),
  };
}

function computeStudentTrendLabel(warning) {
  if (!warning?.baselineReady) return 'Building baseline';
  const statuses = Object.values(warning.baselines ?? {}).map((b) => b.status);
  if (statuses.some((s) => s === 'worsening') || warning.triggered) return 'Declining';
  if (statuses.some((s) => s === 'improving')) return 'Improving';
  return 'Stable';
}

export function mentorRoutes(store) {
  const r = Router();

  // Mentor Dashboard overview: KPIs, monitoring table, alerts, and in-app notifications
  r.get('/mentor/overview', (req, res) => {
    const { mentorId } = req.query;
    const actor = requireStaff(store, mentorId);

    const assignedStudents = store
      .users()
      .filter((u) => u.role === 'student' && (actor.role === 'mentor' ? u.mentorId === actor.id : true));

    const alerts = store
      .listAlerts()
      .filter((a) => (actor.role === 'mentor' ? a.mentorId === actor.id : true))
      .sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 4) - (PRIORITY_ORDER[b.priority] ?? 4) || new Date(b.createdAt) - new Date(a.createdAt))
      .map((a) => enrichAlert(a, store, { includeSafeguarding: a.type === 'safety' }));

    const notifications = store.listNotifications(actor.id);
    const cases = store
      .listCases({ assignedTo: actor.id })
      .map((c) => enrichCase(c, store, { viewerRole: actor.role }));

    const now = Date.now();
    const recentCutoff = now - 7 * DAY_MS;

    const studentRows = assignedStudents.map((s) => {
      const checkins = store.listCheckins(s.id).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      const latest = checkins.at(-1) ?? null;
      const warning = evaluateWarning(checkins, { now });
      const inactivity = evaluateStudentInactivity(s, checkins, now);
      const studentAlerts = alerts.filter((a) => a.studentId === s.id && a.status !== 'resolved');
      const topAlert = studentAlerts[0] ?? null;

      return {
        studentId: s.id,
        studentName: s.name,
        program: s.program ?? 'Undergraduate',
        mentorId: s.mentorId,
        latestCheckinAt: latest?.createdAt ?? null,
        latestMood: latest?.mood ?? null,
        wellbeingStatus: warning.levelLabel,
        wellbeingLevel: warning.level,
        wellbeingTrend: computeStudentTrendLabel(warning),
        activeAlertId: topAlert?.id ?? null,
        activeAlertType: topAlert?.type ?? null,
        activeAlertStatus: topAlert?.status ?? null,
        highestPriority: topAlert?.priority ?? 'P4',
        lastActivityAt: latest?.createdAt ?? topAlert?.updatedAt ?? s.registeredAt ?? null,
        consecutiveInactiveDays: inactivity.consecutiveInactiveDays ?? 0,
        approvedLeaveUntil: s.approvedLeaveUntil ?? null,
      };
    });

    const activeAlerts = alerts.filter((a) => a.status !== 'resolved');
    const recentlyContactedSet = new Set([
      ...alerts.filter((a) => a.contactedAt && new Date(a.contactedAt).getTime() >= recentCutoff).map((a) => a.studentId),
      ...cases.filter((c) => c.contactedAt && new Date(c.contactedAt).getTime() >= recentCutoff).map((c) => c.studentId),
    ]);

    const metrics = {
      totalAssignedStudents: assignedStudents.length,
      studentsRequiringAttention: new Set([
        ...activeAlerts.map((a) => a.studentId),
        ...studentRows.filter((row) => row.wellbeingLevel !== 'normal').map((row) => row.studentId),
      ]).size,
      newWellbeingAlerts: activeAlerts.filter((a) => a.type === 'wellbeing' && a.status === 'new').length,
      inactivityAlerts: activeAlerts.filter((a) => a.type === 'inactivity').length,
      urgentSafetyAlerts: activeAlerts.filter((a) => a.type === 'safety').length,
      pendingFollowUps:
        activeAlerts.filter((a) => !a.contactedAt || a.status === 'follow-up-scheduled' || a.status === 'escalated').length +
        cases.filter((c) => c.status !== 'resolved' && (!c.respondedAt || c.followUp)).length,
      recentlyContactedStudents: recentlyContactedSet.size,
      unreadNotifications: notifications.filter((n) => !n.readAt).length,
    };

    res.json({ metrics, students: studentRows, alerts, notifications, cases });
  });

  // Individual Student Profile (strictly scoped to assigned mentor; private reflections protected)
  r.get('/mentor/students/:studentId', (req, res) => {
    const { mentorId } = req.query;
    const actor = requireStaff(store, mentorId);
    const student = requireStudent(store, req.params.studentId);
    assertMentorStudentScope(actor, student);

    const checkins = store.listCheckins(student.id).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const warning = evaluateWarning(checkins);
    const inactivity = evaluateStudentInactivity(student, checkins);

    const cases = store
      .listCases({ studentId: student.id })
      .filter((c) => (actor.role === 'mentor' ? c.assignedTo === actor.id : true))
      .map((c) => enrichCase(c, store, { viewerRole: actor.role }));

    const alerts = store
      .listAlerts({ studentId: student.id })
      .filter((a) => (actor.role === 'mentor' ? a.mentorId === actor.id : true))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((a) => enrichAlert(a, store, { includeSafeguarding: a.type === 'safety' }));

    // Consent safeguard: check-in history shown to mentor omits raw private reflections unless student consented on a case
    const anyCaseConsentedNote = cases.some((c) => Boolean(c.sharedData?.note));
    const checkinsForMentor = checkins.map((c) => ({
      id: c.id,
      mood: c.mood,
      score: c.score,
      stress: c.stress ?? null,
      sleepQuality: c.sleepQuality ?? null,
      energy: c.energy ?? null,
      motivation: c.motivation ?? null,
      category: c.category ?? null,
      createdAt: c.createdAt,
      // Private written notes remain hidden unless shared via consent
      noteShared: anyCaseConsentedNote && cases.some((cs) => cs.sharedData?.note === c.note) ? c.note : null,
    }));

    store.addAuditLog({
      actorId: actor.id,
      action: 'MENTOR_VIEWED_STUDENT_PROFILE',
      targetType: 'student',
      targetId: student.id,
      studentId: student.id,
      detail: `${actor.name} viewed ${student.name}'s monitoring profile.`,
    });

    res.json({
      student: {
        id: student.id,
        name: student.name,
        program: student.program ?? 'Undergraduate',
        mentorId: student.mentorId,
        mentorName: store.getUser(student.mentorId)?.name ?? null,
        approvedLeaveUntil: student.approvedLeaveUntil ?? null,
        checkInCadenceDays: student.checkInCadenceDays ?? 1,
        registeredAt: student.registeredAt ?? null,
      },
      summary: {
        wellbeingLevel: warning.level,
        wellbeingLabel: warning.levelLabel,
        wellbeingTrend: computeStudentTrendLabel(warning),
        baselines: warning.baselines,
        explanation: warning.explanation,
        warningTimeline: warning.warningTimeline,
        inactivity,
      },
      checkins: checkinsForMentor,
      alerts,
      cases,
    });
  });

  // Alert detail
  r.get('/mentor/alerts/:id', (req, res) => {
    const { actorId } = req.query;
    const actor = requireStaff(store, actorId);
    const alert = store.getAlert(req.params.id);
    if (!alert) throw new HttpError(404, 'Alert not found');
    assertMentorAlertScope(actor, alert);

    if (alert.type === 'safety') {
      store.addAuditLog({
        actorId: actor.id,
        action: 'SAFETY_ALERT_VIEWED',
        targetType: 'alert',
        targetId: alert.id,
        studentId: alert.studentId,
        detail: `${actor.name} opened urgent safety alert ${alert.id}.`,
      });
    }

    res.json(enrichAlert(alert, store, { includeSafeguarding: alert.type === 'safety' }));
  });

  // Mentor intervention & follow-up on an alert
  r.patch('/mentor/alerts/:id', (req, res) => {
    const alert = store.getAlert(req.params.id);
    if (!alert) throw new HttpError(404, 'Alert not found');

    const {
      actorId,
      markReviewed,
      contactAttempted,
      studentContacted,
      confidentialNote,
      followUpDate,
      supportProvided,
      outcome,
      status,
    } = req.body ?? {};
    const actor = requireStaff(store, actorId);
    assertMentorAlertScope(actor, alert);

    const at = nowIso();
    const history = [...(alert.history ?? [])];
    const patch = {};

    if (markReviewed) {
      patch.reviewedAt = alert.reviewedAt ?? at;
      patch.reviewedBy = actor.id;
      if (alert.status === 'new') patch.status = 'reviewed';
      history.push({ at, type: 'reviewed', by: actor.id, text: `${actor.name} marked alert as reviewed.` });
    }

    if (contactAttempted) {
      patch.contactAttemptedAt = at;
      patch.reviewedAt = alert.reviewedAt ?? at;
      patch.reviewedBy = alert.reviewedBy ?? actor.id;
      if (!alert.contactedAt && (patch.status ?? alert.status) === 'new') patch.status = 'reviewed';
      history.push({ at, type: 'contact-attempt', by: actor.id, text: `${actor.name} recorded contact attempted.` });
    }

    if (typeof studentContacted === 'boolean') {
      patch.studentContacted = studentContacted;
      patch.reviewedAt = alert.reviewedAt ?? at;
      if (studentContacted) {
        patch.contactedAt = alert.contactedAt ?? at;
        patch.status = 'contacted';
        history.push({ at, type: 'contacted', by: actor.id, text: `${actor.name} confirmed student was contacted.` });
      } else {
        history.push({ at, type: 'contact-attempt', by: actor.id, text: `${actor.name} noted student not yet reached.` });
      }
    }

    const cleanedNote = clean(confidentialNote, 1000);
    if (cleanedNote) {
      patch.confidentialNotes = [
        ...(alert.confidentialNotes ?? []),
        { id: newId('cn'), at, by: actor.id, byName: actor.name, text: cleanedNote },
      ];
      history.push({ at, type: 'note', by: actor.id, text: `${actor.name} added a confidential intervention note.` });
      store.addAuditLog({
        actorId: actor.id,
        action: 'CONFIDENTIAL_INTERVENTION_NOTE_ADDED',
        targetType: 'alert',
        targetId: alert.id,
        studentId: alert.studentId,
        detail: `${actor.name} recorded confidential intervention note.`,
      });
    }

    const cleanedDate = clean(followUpDate, 40);
    if (cleanedDate) {
      patch.followUpDate = cleanedDate;
      patch.status = 'follow-up-scheduled';
      history.push({ at, type: 'follow-up', by: actor.id, text: `${actor.name} scheduled follow-up for ${cleanedDate}.` });
    }

    const cleanedSupport = clean(supportProvided, 500);
    if (cleanedSupport) {
      patch.supportProvided = cleanedSupport;
      patch.supportProvidedAt = at;
      patch.reviewedAt = alert.reviewedAt ?? at;
      history.push({ at, type: 'support', by: actor.id, text: `Support provided: ${cleanedSupport}` });
    }

    const cleanedOutcome = clean(outcome, 500);
    if (cleanedOutcome) {
      patch.outcome = { status: cleanedOutcome, recordedAt: at, recordedBy: actor.id, recordedByName: actor.name };
      history.push({ at, type: 'outcome', by: actor.id, text: `Intervention outcome recorded: ${cleanedOutcome}` });
    }

    if (status) {
      if (!ALERT_STATUSES.includes(status)) throw new HttpError(400, 'Unknown alert status');
      patch.status = status;
      if (status === 'escalated' && !alert.escalated) {
        const supervisor = store.users().find((u) => u.role === 'supervisor');
        patch.escalated = true;
        patch.escalatedAt = at;
        patch.escalatedTo = supervisor?.id ?? null;
        store.addAuditLog({
          actorId: actor.id,
          action: 'ALERT_MANUALLY_ESCALATED',
          targetType: 'alert',
          targetId: alert.id,
          studentId: alert.studentId,
          detail: `${actor.name} escalated alert to ${supervisor?.name ?? 'supervisor'}.`,
        });
      }
      history.push({ at, type: 'status', by: actor.id, text: `Alert status updated to ${status}.` });
    }

    patch.history = history;
    const updated = store.updateAlert(alert.id, patch);
    res.json(enrichAlert(updated, store, { includeSafeguarding: updated.type === 'safety' }));
  });

  // Mark notifications read
  r.post('/mentor/notifications/read', (req, res) => {
    const { recipientId, notificationId } = req.body ?? {};
    requireStaff(store, recipientId);
    if (notificationId) {
      store.markNotificationRead(notificationId, recipientId);
    } else {
      store.markAllNotificationsRead(recipientId);
    }
    res.json({ notifications: store.listNotifications(recipientId) });
  });

  // Demo helper: run inactivity check as if N days had passed
  r.post('/mentor/simulate-inactivity', (req, res) => {
    const { daysAhead = 3 } = req.body ?? {};
    const days = Math.min(30, Math.max(0, Number(daysAhead) || 3));
    const alerts = runInactivityCheck(store, Date.now() + days * DAY_MS, { simulated: true });
    res.json({ alerts: alerts.map((a) => enrichAlert(a, store)), daysAhead: days });
  });

  // Demo helper: simulate 48h alert escalation
  r.post('/mentor/simulate-alert-escalation', (_req, res) => {
    const escalatedAlerts = runAlertEscalation(store, Date.now() + SIMULATED_JUMP_MS, { simulated: true });
    res.json({ escalatedAlerts: escalatedAlerts.map((a) => enrichAlert(a, store)) });
  });

  return r;
}
