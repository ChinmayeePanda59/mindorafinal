import { ROUTING, URGENT_CATEGORY } from '../config.js';

/** Decide who receives a case, based only on its category. */
export function routeCase(category, student, users) {
  const rule = ROUTING[category];
  if (!rule) throw new Error(`Unknown category: ${category}`);

  let assignee = null;
  if (rule.useStudentMentor && student?.mentorId) {
    assignee = users.find((u) => u.id === student.mentorId) ?? null;
  }
  assignee ??= users.find((u) => u.role === rule.role) ?? null;

  return {
    assignedTo: assignee?.id ?? null,
    assigneeName: assignee?.name ?? null,
    assignedRole: rule.role,
    assignedLabel: rule.label,
    status: assignee ? 'assigned' : 'open',
  };
}

/** Operational priority: P1 for Help Now, P2/P3 from the rule engine, P4 for self-requested. */
export function priorityFor({ source, warning }) {
  if (source === 'help-now') return 'P1';
  return warning?.suggestedPriority ?? 'P4';
}

export const isUrgent = (category) => category === URGENT_CATEGORY;
