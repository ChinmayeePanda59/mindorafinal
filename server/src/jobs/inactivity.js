import cron from 'node-cron';
import {
  INACTIVITY_CRON,
  INACTIVITY_PRIORITY_DAYS,
  INACTIVITY_WARNING_DAYS,
} from '../config.js';
import { evaluateWarning } from '../rules/warning.js';
import { newId } from '../store/jsonStore.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Evaluate whether a student has crossed inactivity thresholds while respecting all safeguards:
 * - Approved leave dates
 * - Student-specific check-in schedule cadence
 * - Newly registered students before their first expected check-in
 */
export function evaluateStudentInactivity(student, checkins, now = Date.now(), thresholds = {}) {
  const warnDays = thresholds.warningDays ?? INACTIVITY_WARNING_DAYS;
  const priorityDays = thresholds.priorityDays ?? INACTIVITY_PRIORITY_DAYS;

  if (student.approvedLeaveUntil && now <= new Date(student.approvedLeaveUntil).getTime()) {
    return { inactive: false, reason: 'approved-leave', consecutiveInactiveDays: 0 };
  }

  const cadence = Math.max(1, Number(student.checkInCadenceDays ?? 1));
  const sorted = [...checkins].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  if (sorted.length === 0) {
    // Safeguard: do not alert for newly registered students before their first expected check-in window.
    if (!student.registeredAt) {
      return { inactive: false, reason: 'no-checkins-yet', consecutiveInactiveDays: 0 };
    }
    const daysSinceReg = Math.floor((now - new Date(student.registeredAt).getTime()) / DAY_MS);
    const effectiveDays = Math.floor(daysSinceReg / cadence);
    if (effectiveDays < warnDays) {
      return { inactive: false, reason: 'new-student-grace-period', consecutiveInactiveDays: daysSinceReg };
    }
    return {
      inactive: true,
      severity: effectiveDays >= priorityDays ? 'priority' : 'warning',
      priority: effectiveDays >= priorityDays ? 'P2' : 'P3',
      consecutiveInactiveDays: daysSinceReg,
      lastCheckinAt: null,
      lastWellbeingStatus: 'No check-ins recorded yet',
    };
  }

  const latest = sorted.at(-1);
  const daysSinceLast = Math.floor((now - new Date(latest.createdAt).getTime()) / DAY_MS);
  const missedPeriods = Math.floor(daysSinceLast / cadence);

  if (missedPeriods < warnDays) {
    return {
      inactive: false,
      reason: 'active',
      consecutiveInactiveDays: daysSinceLast,
      lastCheckinAt: latest.createdAt,
    };
  }

  const warning = evaluateWarning(sorted, { now });
  const severity = missedPeriods >= priorityDays ? 'priority' : 'warning';
  return {
    inactive: true,
    severity,
    priority: severity === 'priority' ? 'P2' : 'P3',
    consecutiveInactiveDays: daysSinceLast,
    lastCheckinAt: latest.createdAt,
    lastWellbeingStatus: warning.levelLabel ?? 'Normal',
  };
}

/**
 * Scan all students with assigned mentors and create/upgrade non-duplicate inactivity alerts.
 */
export function runInactivityCheck(store, now = Date.now(), { simulated = false, warningDays, priorityDays } = {}) {
  const students = store.users().filter((u) => u.role === 'student' && u.mentorId);
  const at = new Date(now).toISOString();
  const createdOrUpgraded = [];

  for (const student of students) {
    const checkins = store.listCheckins(student.id);
    const status = evaluateStudentInactivity(student, checkins, now, { warningDays, priorityDays });
    if (!status.inactive) continue;

    const existing = store
      .listAlerts({ studentId: student.id, type: 'inactivity' })
      .find((a) => a.status !== 'resolved' && a.inactivityEpisodeAt === (status.lastCheckinAt ?? 'none'));

    const isPriority = status.severity === 'priority';
    const observations = [
      `${status.consecutiveInactiveDays} consecutive day(s) without a check-in`,
      status.lastCheckinAt ? `Last check-in: ${new Date(status.lastCheckinAt).toLocaleDateString()}` : 'No initial check-in yet',
      `Last recorded wellbeing status: ${status.lastWellbeingStatus}`,
    ];
    const reason = isPriority
      ? `${student.name} has not checked in for ${status.consecutiveInactiveDays} consecutive days. Missing check-ins do not indicate a crisis, but a priority supportive mentor check-in is recommended.`
      : `${student.name} has not submitted a daily check-in for ${status.consecutiveInactiveDays} consecutive days. Missing check-ins are not treated as distress; a gentle check-in is recommended.`;
    const recommendedAction = isPriority
      ? 'Reach out gently via their preferred channel to check if they are okay or need practical support.'
      : 'Send a brief, supportive message checking in without assuming distress.';

    if (existing) {
      // Avoid duplicates for the same ongoing episode; only upgrade warning (P3) -> priority (P2)
      const needsUpgrade = isPriority && existing.priority !== 'P2';
      if (needsUpgrade || existing.consecutiveInactiveDays !== status.consecutiveInactiveDays) {
        const updated = store.updateAlert(existing.id, {
          priority: status.priority,
          consecutiveInactiveDays: status.consecutiveInactiveDays,
          observations,
          reason,
          recommendedAction,
          title: isPriority
            ? `Priority inactivity follow-up (${status.consecutiveInactiveDays} days)`
            : `Check-in inactivity warning (${status.consecutiveInactiveDays} days)`,
          history: needsUpgrade
            ? [
                ...(existing.history ?? []),
                {
                  at,
                  type: 'upgraded',
                  by: 'system',
                  text: `Inactivity reached ${status.consecutiveInactiveDays} consecutive days; upgraded to Priority follow-up (P2)${simulated ? ' (simulated)' : ''}.`,
                },
              ]
            : existing.history,
        });
        if (needsUpgrade) {
          store.addNotification({
            id: newId('ntf'),
            recipientId: student.mentorId,
            alertId: existing.id,
            studentId: student.id,
            studentName: student.name,
            alertType: 'inactivity',
            priority: 'P2',
            observations,
            reason,
            recommendedAction,
            createdAt: at,
            readAt: null,
          });
          createdOrUpgraded.push(updated);
        }
      }
      continue;
    }

    const alert = store.addAlert({
      id: newId('al'),
      studentId: student.id,
      mentorId: student.mentorId,
      type: 'inactivity',
      status: 'new',
      priority: status.priority,
      title: isPriority
        ? `Priority inactivity follow-up (${status.consecutiveInactiveDays} days)`
        : `Check-in inactivity warning (${status.consecutiveInactiveDays} days)`,
      observations,
      reason,
      recommendedAction,
      lastCheckinAt: status.lastCheckinAt,
      inactivityEpisodeAt: status.lastCheckinAt ?? 'none',
      consecutiveInactiveDays: status.consecutiveInactiveDays,
      lastWellbeingStatus: status.lastWellbeingStatus,
      reviewedAt: null,
      reviewedBy: null,
      contactAttemptedAt: null,
      contactedAt: null,
      studentContacted: false,
      supportProvided: null,
      supportProvidedAt: null,
      followUpDate: null,
      outcome: null,
      confidentialNotes: [],
      escalated: false,
      escalatedAt: null,
      escalatedTo: null,
      createdAt: at,
      updatedAt: at,
      history: [
        {
          at,
          type: 'created',
          by: 'system',
          text: `Inactivity detected (${status.consecutiveInactiveDays} consecutive days without check-in)${simulated ? ' (simulated)' : ''}.`,
        },
      ],
    });

    store.addNotification({
      id: newId('ntf'),
      recipientId: student.mentorId,
      alertId: alert.id,
      studentId: student.id,
      studentName: student.name,
      alertType: 'inactivity',
      priority: alert.priority,
      observations,
      reason,
      recommendedAction,
      createdAt: at,
      readAt: null,
    });

    createdOrUpgraded.push(alert);
  }

  return createdOrUpgraded;
}

export function startInactivityCron(store) {
  return cron.schedule(INACTIVITY_CRON, () => {
    const alerts = runInactivityCheck(store);
    if (alerts.length) console.log(`[inactivity] created/upgraded ${alerts.length} inactivity alert(s)`);
  });
}
