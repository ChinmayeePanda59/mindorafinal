import { Router } from 'express';
import { ACTIVE_STATUSES, CATEGORIES, MOODS } from '../config.js';
import { evaluateWarning } from '../rules/warning.js';
import { buildRecommendations } from '../rules/recommendations.js';
import { processCheckinAlerts } from '../rules/alertEngine.js';
import { newId } from '../store/jsonStore.js';
import { HttpError, nowIso, requireStudent } from './helpers.js';

const clean = (s, max = 1000) => (typeof s === 'string' ? s.trim().slice(0, max) : '');

function parseRating(value, field) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) {
    throw new HttpError(400, `${field} must be between 1 and 5`);
  }
  return n;
}

function assertOwnStudent(req, studentId) {
  const viewerId = req.query?.viewerId;
  if (viewerId && viewerId !== studentId) {
    throw new HttpError(403, 'Students can only access their own personal wellbeing data');
  }
}

export function warningFor(store, studentId) {
  const checkins = store
    .listCheckins(studentId)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const warning = evaluateWarning(checkins);
  const recommendations = buildRecommendations(warning, checkins, store.getRecommendationResponses(studentId));
  const active = store
    .listCases({ studentId })
    .find((c) => ACTIVE_STATUSES.includes(c.status) && c.priority !== 'P1');
  const activeSafetyAlert = store
    .listAlerts({ studentId, type: 'safety' })
    .find((a) => a.status !== 'resolved');
  return { ...warning, recommendations, activeCaseId: active?.id ?? null, activeSafetyAlert: activeSafetyAlert ? { id: activeSafetyAlert.id, createdAt: activeSafetyAlert.createdAt, status: activeSafetyAlert.status } : null };
}

export function checkinRoutes(store) {
  const r = Router();

  r.post('/checkins', (req, res) => {
    const {
      studentId,
      mood,
      stress,
      sleepQuality,
      energy,
      motivation,
      note,
      category,
      messageToSelf,
      plan,
      daysAgo,
    } = req.body ?? {};
    const student = requireStudent(store, studentId);
    if (!MOODS[mood]) throw new HttpError(400, 'Please choose a mood');
    if (category && !CATEGORIES.includes(category)) throw new HttpError(400, 'Unknown category');

    const offsetDays = typeof daysAgo === 'number' && daysAgo > 0 && daysAgo <= 30 ? daysAgo : 0;
    const createdAt = offsetDays ? new Date(Date.now() - offsetDays * 86400000).toISOString() : nowIso();

    const checkin = store.addCheckin({
      id: newId('ck'),
      studentId,
      mood,
      score: MOODS[mood],
      stress: parseRating(stress, 'Stress level'),
      sleepQuality: parseRating(sleepQuality, 'Sleep quality'),
      energy: parseRating(energy, 'Energy level'),
      motivation: parseRating(motivation, 'Motivation level'),
      note: clean(note),
      category: category || null,
      messageToSelf: clean(messageToSelf),
      plan: clean(plan),
      createdAt,
    });
    const warning = warningFor(store, studentId);
    const alertResult = processCheckinAlerts(store, student, checkin, warning);
    res.status(201).json({
      checkin,
      warning: warningFor(store, studentId),
      alerts: alertResult,
    });
  });

  r.get('/checkins/:studentId', (req, res) => {
    requireStudent(store, req.params.studentId);
    assertOwnStudent(req, req.params.studentId);
    const list = store
      .listCheckins(req.params.studentId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    res.json(list);
  });

  r.get('/warning/:studentId', (req, res) => {
    requireStudent(store, req.params.studentId);
    assertOwnStudent(req, req.params.studentId);
    res.json(warningFor(store, req.params.studentId));
  });

  r.post('/recommendations/:studentId/respond', (req, res) => {
    const { studentId } = req.params;
    requireStudent(store, studentId);
    const { recId, status } = req.body ?? {};
    if (!recId || !['accepted', 'dismissed', 'pending'].includes(status)) {
      throw new HttpError(400, 'Provide a valid recommendation ID and status');
    }
    store.setRecommendationResponse(studentId, recId, status);
    res.json(warningFor(store, studentId));
  });

  return r;
}
