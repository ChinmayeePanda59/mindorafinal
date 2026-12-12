import { INTERVENTION_STAGES } from '../config.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const nowIso = () => new Date().toISOString();

export function buildInterventionTimeline(c) {
  const hasContact = Boolean(c.contactedAt || c.firstRespondedAt || c.respondedAt);
  const hasSupport = Boolean(c.supportProvidedAt || (c.interactions?.length ?? 0) > 0);
  const hasFollowUp = Boolean(c.followUpDate || c.feedbackRequested || c.feedbackRequestedAt);
  const hasFeedback = Boolean(c.feedback || (c.feedbackHistory?.length ?? 0) > 0);
  const hasOutcome = Boolean(c.outcome || c.status === 'resolved');

  const states = [
    { done: true, at: c.createdAt, detail: c.alertLevel ? `Alert (${c.alertLevel}) & request logged` : 'Support request logged' },
    { done: hasContact, at: c.contactedAt ?? c.firstRespondedAt ?? c.respondedAt ?? null, detail: hasContact ? 'Mentor/staff contacted student' : 'Awaiting first contact' },
    { done: hasSupport, at: c.supportProvidedAt ?? c.interactions?.at(-1)?.at ?? null, detail: hasSupport ? 'Support or interaction recorded' : 'Pending support action' },
    { done: hasFollowUp, at: c.followUpDate ?? c.feedbackRequestedAt ?? null, detail: c.followUpDate ? `Scheduled for ${c.followUpDate}` : hasFollowUp ? 'Follow-up & feedback check triggered' : 'Not yet scheduled' },
    { done: hasFeedback, at: c.feedbackHistory?.at(-1)?.at ?? null, detail: c.feedback ? `Feedback: ${c.feedback}` : c.feedbackRequested ? 'Waiting for student response' : 'Pending' },
    { done: hasOutcome, at: c.outcome?.recordedAt ?? c.resolvedAt ?? null, detail: c.outcome?.status ?? (c.status === 'resolved' ? 'Resolved' : c.followUp ? 'Ongoing follow-up' : 'Pending outcome') },
  ];

  const firstPendingIdx = states.findIndex((s) => !s.done);
  return INTERVENTION_STAGES.map((stage, idx) => ({
    stage,
    status: states[idx].done ? 'completed' : idx === firstPendingIdx ? 'current' : 'upcoming',
    at: states[idx].at,
    detail: states[idx].detail,
  }));
}

/** Attach display names and intervention progress; strips confidential counsellor notes from non-counsellors. */
export function enrichCase(c, store, { viewerRole = 'mentor' } = {}) {
  const { counsellorNotes, ...safeCase } = c;
  const enriched = {
    ...safeCase,
    studentName: store.getUser(c.studentId)?.name ?? c.studentId,
    assigneeName: store.getUser(c.assignedTo)?.name ?? null,
    escalatedToName: c.escalatedTo ? store.getUser(c.escalatedTo)?.name ?? null : null,
    interventionTimeline: buildInterventionTimeline(c),
  };
  if (viewerRole === 'counsellor') {
    enriched.counsellorNotes = counsellorNotes ?? [];
  }
  return enriched;
}

export function requireStudent(store, studentId) {
  const student = store.getUser(studentId);
  if (!student || student.role !== 'student') throw new HttpError(404, 'Student not found');
  return student;
}
