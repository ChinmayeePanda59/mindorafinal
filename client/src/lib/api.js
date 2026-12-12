async function request(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

export const api = {
  demoUsers: () => request('GET', '/demo-users'),
  login: (userId) => request('POST', '/login', { userId }),
  meta: () => request('GET', '/meta'),

  checkins: (studentId, viewerId) =>
    request('GET', `/checkins/${encodeURIComponent(studentId)}${viewerId ? `?viewerId=${encodeURIComponent(viewerId)}` : ''}`),
  addCheckin: (body) => request('POST', '/checkins', body),
  warning: (studentId, viewerId) =>
    request('GET', `/warning/${encodeURIComponent(studentId)}${viewerId ? `?viewerId=${encodeURIComponent(viewerId)}` : ''}`),
  respondRecommendation: (studentId, recId, status) =>
    request('POST', `/recommendations/${encodeURIComponent(studentId)}/respond`, { recId, status }),

  routingPreview: (studentId, category) =>
    request('GET', `/routing-preview?studentId=${encodeURIComponent(studentId)}&category=${encodeURIComponent(category)}`),
  createCase: (body) => request('POST', '/cases', body),
  helpNow: (studentId) => request('POST', '/help-now', { studentId }),
  casesForStudent: (studentId) => request('GET', `/cases?studentId=${encodeURIComponent(studentId)}`),
  casesForStaff: (userId) => request('GET', `/cases?assignedTo=${encodeURIComponent(userId)}`),
  getCase: (id, viewerId) =>
    request('GET', `/cases/${encodeURIComponent(id)}${viewerId ? `?viewerId=${encodeURIComponent(viewerId)}` : ''}`),
  caseAction: (id, action, by, extra = {}) => request('PATCH', `/cases/${encodeURIComponent(id)}`, { action, by, ...extra }),
  caseUpdate: (id, body) => request('PATCH', `/cases/${encodeURIComponent(id)}`, body),
  caseFeedback: (id, feedback) => request('PATCH', `/cases/${encodeURIComponent(id)}`, { feedback }),
  simulateEscalation: () => request('POST', '/cases/simulate-escalation'),

  mentorOverview: (mentorId) => request('GET', `/mentor/overview?mentorId=${encodeURIComponent(mentorId)}`),
  mentorStudentProfile: (studentId, mentorId) =>
    request('GET', `/mentor/students/${encodeURIComponent(studentId)}?mentorId=${encodeURIComponent(mentorId)}`),
  getAlert: (id, actorId) =>
    request('GET', `/mentor/alerts/${encodeURIComponent(id)}?actorId=${encodeURIComponent(actorId)}`),
  updateAlert: (id, body) => request('PATCH', `/mentor/alerts/${encodeURIComponent(id)}`, body),
  markNotificationsRead: (recipientId, notificationId) =>
    request('POST', '/mentor/notifications/read', { recipientId, notificationId }),
  simulateInactivity: (daysAhead = 3) => request('POST', '/mentor/simulate-inactivity', { daysAhead }),

  analytics: () => request('GET', '/analytics'),
  adminAssignments: () => request('GET', '/admin/assignments'),
  updateAssignment: (studentId, body) => request('PATCH', `/admin/assignments/${encodeURIComponent(studentId)}`, body),
  auditLogs: () => request('GET', '/admin/audit-logs'),
  resetDemo: () => request('POST', '/demo/reset'),
};
