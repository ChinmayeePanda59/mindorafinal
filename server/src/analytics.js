// Admin analytics: aggregate totals only. Any group smaller than SMALL_GROUP_MIN is
// replaced by null (shown as hidden), and no names or free text ever leave this function.
import { ACTIVE_STATUSES, CATEGORIES, SMALL_GROUP_MIN, URGENT_CATEGORY } from './config.js';
import { evaluateWarning } from './rules/warning.js';

const HOUR_MS = 60 * 60 * 1000;

function inferDepartment(student, usersById) {
  if (student?.program?.includes('CSE')) return 'Computer Science (CSE)';
  if (student?.program?.includes('ECE')) return 'Electronics (ECE)';
  const mentor = student?.mentorId ? usersById.get(student.mentorId) : null;
  if (mentor?.title?.includes('CSE')) return 'Computer Science (CSE)';
  if (mentor?.title?.includes('ECE')) return 'Electronics (ECE)';
  return 'Other Departments';
}

export function computeAnalytics(cases, { minGroup = SMALL_GROUP_MIN, checkins = [], users = [] } = {}) {
  const mask = (n) => (n >= minGroup ? n : null);
  const count = (pred) => cases.filter(pred).length;

  const byCategory = [...CATEGORIES, URGENT_CATEGORY].map((category) => {
    const n = count((c) => c.category === category);
    return { category, count: mask(n), hidden: n < minGroup };
  });

  const pendingN = count((c) => ACTIVE_STATUSES.includes(c.status));
  const resolvedN = count((c) => c.status === 'resolved');
  const escalatedN = count((c) => c.escalated);

  const responded = cases.filter((c) => c.respondedAt || c.firstRespondedAt);
  const avgResponseHours =
    responded.length >= minGroup
      ? Math.round(
          (responded.reduce(
            (acc, c) => acc + (new Date(c.firstRespondedAt ?? c.respondedAt) - new Date(c.createdAt)),
            0,
          ) /
            responded.length /
            HOUR_MS) *
            10,
        ) / 10
      : null;

  // Follow-up completion: cases where staff acted and the student then answered "Did this support help you?".
  const eligible = cases.filter((c) => c.feedbackRequestedAt);
  const completed = eligible.filter((c) => (c.feedbackHistory ?? []).length > 0);
  const followUpRate =
    eligible.length >= minGroup ? Math.round((completed.length / eligible.length) * 100) : null;

  // Aggregate warning trends across students (strictly masked if < minGroup, zero names/text)
  const students = users.filter((u) => u.role === 'student');
  const levelCounts = { normal: 0, emerging: 0, attention: 0 };
  for (const s of students) {
    const sCheckins = checkins.filter((c) => c.studentId === s.id);
    if (sCheckins.length === 0) continue;
    const w = evaluateWarning(sCheckins);
    levelCounts[w.level] = (levelCounts[w.level] ?? 0) + 1;
  }
  const warningTrends = [
    { level: 'normal', label: 'Normal baseline', count: mask(levelCounts.normal), hidden: levelCounts.normal < minGroup },
    { level: 'emerging', label: 'Emerging Concern', count: mask(levelCounts.emerging), hidden: levelCounts.emerging < minGroup },
    { level: 'attention', label: 'Needs Attention', count: mask(levelCounts.attention), hidden: levelCounts.attention < minGroup },
  ];

  // Department-level aggregate patterns
  const usersById = new Map(users.map((u) => [u.id, u]));
  const deptCounts = new Map();
  for (const c of cases) {
    const dept = inferDepartment(usersById.get(c.studentId), usersById);
    deptCounts.set(dept, (deptCounts.get(dept) ?? 0) + 1);
  }
  const byDepartment = Array.from(deptCounts.entries()).map(([department, n]) => ({
    department,
    count: mask(n),
    hidden: n < minGroup,
  }));

  return {
    minGroupSize: minGroup,
    totalCheckins: mask(checkins.length),
    totalRequests: mask(cases.length),
    byCategory,
    byDepartment,
    warningTrends,
    pending: mask(pendingN),
    resolved: mask(resolvedN),
    escalated: mask(escalatedN),
    avgResponseHours,
    followUpRate,
    generatedAt: new Date().toISOString(),
  };
}
