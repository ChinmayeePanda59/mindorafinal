// Automated alert generation after every student check-in:
// 1) Resets ongoing inactivity alerts when the student checks in.
// 2) Immediately escalates explicit safety/self-harm disclosures (never waits for scores or 48h).
// 3) Generates explainable wellbeing alerts for the student's assigned mentor without exposing private text.
import { EMERGENCY_CONTACTS, URGENT_CATEGORY } from '../config.js';
import { detectSafetyDisclosure } from './safety.js';
import { newId } from '../store/jsonStore.js';

function resolveActiveInactivityAlerts(store, student, at) {
  const active = store.listAlerts({ studentId: student.id, type: 'inactivity' }).filter((a) => a.status !== 'resolved');
  for (const a of active) {
    store.updateAlert(a.id, {
      status: 'resolved',
      outcome: {
        status: 'Resumed checking in',
        note: 'Student submitted a new check-in; inactivity counter reset automatically.',
        recordedAt: at,
        recordedBy: 'system',
      },
      history: [
        ...(a.history ?? []),
        { at, type: 'resolved', by: 'system', text: 'Student resumed checking in. Inactivity counter reset.' },
      ],
    });
  }
  return active.length;
}

function createSafetyAlert(store, student, checkin, safety, at) {
  const mentor = student.mentorId ? store.getUser(student.mentorId) : null;
  const counsellor = store.users().find((u) => u.role === 'counsellor');
  const supervisor = store.users().find((u) => u.role === 'supervisor');

  const observations = [
    'Explicit safety or self-harm disclosure in check-in reflection',
    `Matched indicator(s) in ${[...new Set(safety.matches.map((m) => m.field))].join(', ')}`,
    'Immediate safeguarding review required',
  ];
  const recommendedAction =
    'Initiate immediate human safeguarding outreach via Campus Counselling / On-call Safety Team. Never wait for the 48-hour escalation timer.';

  const alert = store.addAlert({
    id: newId('al'),
    studentId: student.id,
    mentorId: student.mentorId ?? counsellor?.id ?? null,
    type: 'safety',
    status: 'new',
    priority: 'P1',
    title: 'URGENT SAFETY ALERT — Immediate human review required',
    observations,
    reason: safety.reason,
    recommendedAction,
    requiresHumanReview: true,
    safetyTriggeredFromCheckinId: checkin.id,
    // Safeguarding record restricted to authorised safety personnel / assigned mentor review
    safeguardingContext: {
      matchedFields: safety.matches.map((m) => m.field),
      disclosureExcerpt: checkin.note || checkin.messageToSelf || checkin.plan || '',
    },
    lastCheckinAt: checkin.createdAt,
    consecutiveInactiveDays: 0,
    lastWellbeingStatus: 'Urgent Safety Review',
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
    escalated: true,
    escalatedAt: at,
    escalatedTo: counsellor?.id ?? supervisor?.id ?? null,
    createdAt: at,
    updatedAt: at,
    history: [
      {
        at,
        type: 'safety',
        by: 'system',
        text: `Urgent safety disclosure detected. Immediate P1 escalation sent to ${counsellor?.name ?? 'On-call counsellor'} and ${supervisor?.name ?? 'Head of Student Support'}.`,
      },
    ],
  });

  // Also create an immediate P1 urgent support case routed to on-call counsellor
  const urgentCase = store.addCase({
    id: newId('case'),
    studentId: student.id,
    category: URGENT_CATEGORY,
    priority: 'P1',
    status: counsellor ? 'assigned' : 'open',
    source: 'safety-alert',
    assignedTo: counsellor?.id ?? null,
    assignedRole: 'counsellor',
    assignedLabel: 'On-call counsellor',
    consentGiven: false,
    safeguardingOverride: true,
    alertLevel: 'attention',
    alertDate: at,
    sharedData: {
      warningExplanation: safety.reason,
    },
    preferences: [],
    summary: {
      text: `Urgent safety alert triggered automatically from ${student.name}'s check-in. Immediate human safeguarding review required.`,
      source: 'template',
      generatedAt: at,
    },
    recommendedFollowUp: recommendedAction,
    createdAt: at,
    respondedAt: null,
    firstRespondedAt: null,
    contactedAt: null,
    supportProvidedAt: null,
    followUpDate: null,
    interactions: [],
    outcome: null,
    counsellorNotes: [],
    feedbackRequested: false,
    feedbackRequestedAt: null,
    feedback: null,
    feedbackHistory: [],
    followUp: true,
    escalated: true,
    escalatedAt: at,
    escalatedTo: supervisor?.id ?? null,
    history: [
      { at, type: 'created', by: 'system', text: `Urgent safety disclosure detected. P1 case routed immediately to ${counsellor?.name ?? 'On-call counsellor'}.` },
    ],
  });

  const recipients = [...new Set([counsellor?.id, supervisor?.id, mentor?.id].filter(Boolean))];
  for (const recipientId of recipients) {
    store.addNotification({
      id: newId('ntf'),
      recipientId,
      alertId: alert.id,
      studentId: student.id,
      studentName: student.name,
      alertType: 'safety',
      priority: 'P1',
      observations,
      reason: safety.reason,
      recommendedAction,
      createdAt: at,
      readAt: null,
    });
  }

  store.addAuditLog({
    actorId: 'system',
    action: 'URGENT_SAFETY_ALERT_TRIGGERED',
    targetType: 'alert',
    targetId: alert.id,
    studentId: student.id,
    detail: `Immediate P1 safeguarding escalation created (case ${urgentCase.id}).`,
  });

  return { alert, urgentCase, contacts: EMERGENCY_CONTACTS };
}

function createOrUpdateWellbeingAlert(store, student, checkin, warning, at) {
  if (!warning.triggered || !student.mentorId) return null;

  const priority = warning.suggestedPriority ?? (warning.level === 'attention' ? 'P2' : 'P3');
  const observations = warning.indicators?.length
    ? warning.indicators.map((i) => `${i.label} (${i.recentValue}/5 vs baseline ${i.baselineValue}/5)`)
    : warning.reasons.map((r) => r.text);

  const reason = warning.explanation?.whatChanged
    ? `${warning.explanation.whatChanged} (${warning.periodLabel}).`
    : warning.reasons.map((r) => r.text).join(' ');

  const recommendedAction =
    warning.level === 'attention'
      ? 'Reach out within 24–48 hours for a supportive check-in and explore academic or counselling support options.'
      : 'Send a supportive check-in message and ask if they would like help balancing coursework or sleep routines.';

  // Deduplicate active wellbeing alerts for the same student unless severity increased
  const existing = store
    .listAlerts({ studentId: student.id, type: 'wellbeing' })
    .find((a) => a.status !== 'resolved');

  if (existing) {
    const severityUpgraded = existing.priority === 'P3' && priority === 'P2';
    const observationsSignature = observations.join('|');
    const previousSignature = (existing.observations ?? []).join('|');
    const changed = severityUpgraded || observationsSignature !== previousSignature;

    const updated = store.updateAlert(existing.id, {
      priority: severityUpgraded ? 'P2' : existing.priority,
      observations,
      reason,
      recommendedAction,
      lastCheckinAt: checkin.createdAt,
      lastWellbeingStatus: warning.levelLabel,
      title:
        priority === 'P2'
          ? `Wellbeing alert: Needs Attention (${student.name})`
          : `Wellbeing alert: Emerging Concern (${student.name})`,
      history: changed
        ? [
            ...(existing.history ?? []),
            {
              at,
              type: 'updated',
              by: 'system',
              text: `Updated automatically after new check-in (${warning.levelLabel}): ${observations.slice(0, 2).join('; ')}`,
            },
          ]
        : existing.history,
    });

    if (severityUpgraded) {
      store.addNotification({
        id: newId('ntf'),
        recipientId: student.mentorId,
        alertId: existing.id,
        studentId: student.id,
        studentName: student.name,
        alertType: 'wellbeing',
        priority: 'P2',
        observations,
        reason,
        recommendedAction,
        createdAt: at,
        readAt: null,
      });
    }

    return updated;
  }

  const alert = store.addAlert({
    id: newId('al'),
    studentId: student.id,
    mentorId: student.mentorId,
    type: 'wellbeing',
    status: 'new',
    priority,
    title:
      priority === 'P2'
        ? `Wellbeing alert: Needs Attention (${student.name})`
        : `Wellbeing alert: Emerging Concern (${student.name})`,
    observations,
    reason,
    recommendedAction,
    lastCheckinAt: checkin.createdAt,
    consecutiveInactiveDays: 0,
    lastWellbeingStatus: warning.levelLabel,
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
        text: `Automatic ${warning.levelLabel} alert generated from check-in baseline comparison (private reflections withheld).`,
      },
    ],
  });

  store.addNotification({
    id: newId('ntf'),
    recipientId: student.mentorId,
    alertId: alert.id,
    studentId: student.id,
    studentName: student.name,
    alertType: 'wellbeing',
    priority,
    observations,
    reason,
    recommendedAction,
    createdAt: at,
    readAt: null,
  });

  return alert;
}

export function processCheckinAlerts(store, student, checkin, warning) {
  const at = new Date().toISOString();
  const inactivityResetCount = resolveActiveInactivityAlerts(store, student, at);

  const safety = detectSafetyDisclosure({
    note: checkin.note,
    messageToSelf: checkin.messageToSelf,
    plan: checkin.plan,
  });

  let safetyResult = null;
  if (safety.detected) {
    safetyResult = createSafetyAlert(store, student, checkin, safety, at);
  }

  const wellbeingAlert = createOrUpdateWellbeingAlert(store, student, checkin, warning, at);

  return {
    inactivityResetCount,
    safetyAlert: safetyResult?.alert ?? null,
    urgentCase: safetyResult?.urgentCase ?? null,
    safetyContacts: safetyResult?.contacts ?? null,
    wellbeingAlert,
  };
}
