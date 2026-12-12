import { Router } from 'express';
import { computeAnalytics } from '../analytics.js';
import { buildSeed } from '../../seed/buildSeed.js';
import { HttpError, requireStudent } from './helpers.js';

export function adminRoutes(store) {
  const r = Router();
  r.get('/analytics', (_req, res) =>
    res.json(
      computeAnalytics(store.listCases(), {
        checkins: store.listAllCheckins(),
        users: store.users(),
      }),
    ),
  );

  // Admin student-mentor roster & leave schedule management (no private check-in text exposed)
  r.get('/admin/assignments', (_req, res) => {
    const users = store.users();
    const mentors = users.filter((u) => u.role === 'mentor').map((m) => ({ id: m.id, name: m.name, title: m.title }));
    const mentorsById = new Map(mentors.map((m) => [m.id, m.name]));
    const students = users
      .filter((u) => u.role === 'student')
      .map((s) => ({
        id: s.id,
        name: s.name,
        program: s.program ?? 'Undergraduate',
        mentorId: s.mentorId ?? null,
        mentorName: mentorsById.get(s.mentorId) ?? 'Unassigned',
        approvedLeaveUntil: s.approvedLeaveUntil ?? null,
        checkInCadenceDays: s.checkInCadenceDays ?? 1,
        registeredAt: s.registeredAt ?? null,
      }));
    res.json({ students, mentors });
  });

  r.patch('/admin/assignments/:studentId', (req, res) => {
    const student = requireStudent(store, req.params.studentId);
    const { mentorId, approvedLeaveUntil, checkInCadenceDays, by = 'admin' } = req.body ?? {};
    const patch = {};

    if (mentorId !== undefined) {
      const mentor = store.getUser(mentorId);
      if (!mentor || mentor.role !== 'mentor') throw new HttpError(400, 'Please choose a valid faculty mentor');
      patch.mentorId = mentorId;
      // Reassign active alerts for this student to the new mentor cleanly
      for (const alert of store.listAlerts({ studentId: student.id })) {
        if (alert.status !== 'resolved') {
          store.updateAlert(alert.id, {
            mentorId,
            history: [
              ...(alert.history ?? []),
              { at: new Date().toISOString(), type: 'reassigned', by, text: `Reassigned mentor to ${mentor.name}.` },
            ],
          });
        }
      }
      store.addAuditLog({
        actorId: by,
        action: 'MENTOR_ASSIGNMENT_UPDATED',
        targetType: 'student',
        targetId: student.id,
        studentId: student.id,
        detail: `${student.name} assigned to ${mentor.name}.`,
      });
    }

    if (approvedLeaveUntil !== undefined) {
      patch.approvedLeaveUntil = approvedLeaveUntil || null;
    }

    if (checkInCadenceDays !== undefined) {
      const cadence = Number(checkInCadenceDays);
      if (!Number.isInteger(cadence) || cadence < 1 || cadence > 7) {
        throw new HttpError(400, 'Check-in cadence must be between 1 and 7 days');
      }
      patch.checkInCadenceDays = cadence;
    }

    const updated = store.updateUser(student.id, patch);
    res.json({
      id: updated.id,
      name: updated.name,
      mentorId: updated.mentorId,
      mentorName: store.getUser(updated.mentorId)?.name ?? null,
      approvedLeaveUntil: updated.approvedLeaveUntil ?? null,
      checkInCadenceDays: updated.checkInCadenceDays ?? 1,
    });
  });

  r.get('/admin/audit-logs', (_req, res) => {
    res.json(store.listAuditLogs().slice(0, 50));
  });

  // Demo only: restore the seeded state between rehearsals.
  r.post('/demo/reset', (_req, res) => {
    store.reset(buildSeed());
    res.json({ ok: true });
  });
  return r;
}
