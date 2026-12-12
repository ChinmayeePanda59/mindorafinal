import cron from 'node-cron';
import { ESCALATION_CRON, ESCALATION_HOURS } from '../config.js';
import { newId } from '../store/jsonStore.js';

const HOUR_MS = 60 * 60 * 1000;
const WAITING_STATUSES = ['open', 'assigned', 'reopened'];
const WAITING_ALERT_STATUSES = ['new'];

/** An ordinary (non-P1) case nobody has responded to within 48h. */
export function isOverdue(c, now) {
  if (c.priority === 'P1') return false; // emergencies have their own immediate human path
  if (!WAITING_STATUSES.includes(c.status)) return false;
  if (c.respondedAt) return false;
  const clockStart = new Date(c.reopenedAt ?? c.createdAt).getTime();
  return now - clockStart >= ESCALATION_HOURS * HOUR_MS;
}

/** An ordinary (non-safety, non-P1) alert with no mentor review/action within 48h. */
export function isAlertOverdue(a, now) {
  if (a.type === 'safety' || a.priority === 'P1') return false;
  if (!WAITING_ALERT_STATUSES.includes(a.status)) return false;
  if (a.reviewedAt || a.contactedAt || a.contactAttemptedAt) return false;
  const clockStart = new Date(a.createdAt).getTime();
  return now - clockStart >= ESCALATION_HOURS * HOUR_MS;
}

/**
 * The single case escalation rule. The cron job calls it with real time; the
 * "Simulate 48 hours" button calls it with now + 48h. Both run the same logic.
 */
export function runEscalation(store, now = Date.now(), { simulated = false } = {}) {
  const supervisor = store.users().find((u) => u.role === 'supervisor');
  const overdue = store.listCases().filter((c) => isOverdue(c, now));
  const at = new Date().toISOString();

  return overdue.map((c) => {
    const updated = store.updateCase(c.id, {
      status: 'escalated',
      escalated: true,
      escalatedAt: at,
      escalatedTo: supervisor?.id ?? null,
      history: [
        ...(c.history ?? []),
        {
          at,
          type: 'escalated',
          by: 'system',
          text: `No response within ${ESCALATION_HOURS} hours. Escalated to ${supervisor?.name ?? 'supervisor'}${simulated ? ' (simulated)' : ''}.`,
        },
      ],
    });
    store.addAuditLog({
      actorId: 'system',
      action: 'CASE_ESCALATED_48H',
      targetType: 'case',
      targetId: c.id,
      studentId: c.studentId,
      detail: `Escalated to ${supervisor?.name ?? 'supervisor'}${simulated ? ' (simulated)' : ''}`,
    });
    return updated;
  });
}

/**
 * Escalate unresolved ordinary mentor alerts after 48 hours without review or action.
 * Urgent safety alerts never depend on this 48h cycle.
 */
export function runAlertEscalation(store, now = Date.now(), { simulated = false } = {}) {
  const supervisor = store.users().find((u) => u.role === 'supervisor');
  const overdue = store.listAlerts().filter((a) => isAlertOverdue(a, now));
  const at = new Date().toISOString();

  return overdue.map((a) => {
    const student = store.getUser(a.studentId);
    const updated = store.updateAlert(a.id, {
      status: 'escalated',
      escalated: true,
      escalatedAt: at,
      escalatedTo: supervisor?.id ?? null,
      history: [
        ...(a.history ?? []),
        {
          at,
          type: 'escalated',
          by: 'system',
          text: `No mentor action within ${ESCALATION_HOURS} hours. Escalated to ${supervisor?.name ?? 'supervisor'}${simulated ? ' (simulated)' : ''}.`,
        },
      ],
    });
    if (supervisor) {
      store.addNotification({
        id: newId('ntf'),
        recipientId: supervisor.id,
        alertId: a.id,
        studentId: a.studentId,
        studentName: student?.name ?? a.studentId,
        alertType: a.type,
        priority: a.priority,
        observations: a.observations,
        reason: `48-hour mentor follow-up escalation: ${a.reason}`,
        recommendedAction: 'Supervisor review required because mentor alert remained unanswered for 48 hours.',
        createdAt: at,
        readAt: null,
      });
    }
    store.addAuditLog({
      actorId: 'system',
      action: 'ALERT_ESCALATED_48H',
      targetType: 'alert',
      targetId: a.id,
      studentId: a.studentId,
      detail: `Escalated to ${supervisor?.name ?? 'supervisor'}${simulated ? ' (simulated)' : ''}`,
    });
    return updated;
  });
}

export function startEscalationCron(store) {
  return cron.schedule(ESCALATION_CRON, () => {
    const escalatedCases = runEscalation(store);
    const escalatedAlerts = runAlertEscalation(store);
    if (escalatedCases.length || escalatedAlerts.length) {
      console.log(`[escalation] escalated ${escalatedCases.length} case(s), ${escalatedAlerts.length} alert(s)`);
    }
  });
}

export const SIMULATED_JUMP_MS = ESCALATION_HOURS * HOUR_MS;
