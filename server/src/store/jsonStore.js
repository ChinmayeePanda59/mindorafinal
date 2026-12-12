// Repository over a JSON file (or memory for tests). Every route goes through this
// interface, so a MongoDB implementation can be swapped in without touching the routes.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

const empty = () => ({
  users: [],
  checkins: [],
  cases: [],
  alerts: [],
  notifications: [],
  auditLogs: [],
  recommendationResponses: {},
});

export function newId(prefix) {
  return `${prefix}_${randomUUID().slice(0, 8)}`;
}

export function createStore({ file = null, initial = null } = {}) {
  let data =
    file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : structuredClone(initial ?? empty());

  data.alerts ??= [];
  data.notifications ??= [];
  data.auditLogs ??= [];
  data.recommendationResponses ??= {};

  function persist() {
    if (!file) return;
    mkdirSync(dirname(file), { recursive: true });
    const json = JSON.stringify(data, null, 2);
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, json);
    try {
      renameSync(tmp, file); // atomic replace, so a crash never leaves half-written JSON
    } catch (err) {
      if (err.code === 'EPERM' || err.code === 'EBUSY') {
        writeFileSync(file, json);
      } else {
        throw err;
      }
    }
  }
  persist();

  return {
    users: () => data.users,
    getUser: (id) => data.users.find((u) => u.id === id) ?? null,
    updateUser(id, patch) {
      const i = data.users.findIndex((u) => u.id === id);
      if (i === -1) return null;
      data.users[i] = { ...data.users[i], ...patch, updatedAt: new Date().toISOString() };
      persist();
      return data.users[i];
    },

    listCheckins: (studentId) => data.checkins.filter((c) => c.studentId === studentId),
    listAllCheckins: () => data.checkins,
    addCheckin(checkin) {
      data.checkins.push(checkin);
      persist();
      return checkin;
    },

    listCases(filter = {}) {
      return data.cases.filter((c) =>
        Object.entries(filter).every(([k, v]) => v === undefined || c[k] === v),
      );
    },
    getCase: (id) => data.cases.find((c) => c.id === id) ?? null,
    addCase(c) {
      data.cases.push(c);
      persist();
      return c;
    },
    updateCase(id, patch) {
      const i = data.cases.findIndex((c) => c.id === id);
      if (i === -1) return null;
      data.cases[i] = { ...data.cases[i], ...patch, updatedAt: new Date().toISOString() };
      persist();
      return data.cases[i];
    },

    listAlerts(filter = {}) {
      return data.alerts.filter((a) =>
        Object.entries(filter).every(([k, v]) => v === undefined || a[k] === v),
      );
    },
    getAlert: (id) => data.alerts.find((a) => a.id === id) ?? null,
    addAlert(alert) {
      data.alerts.push(alert);
      persist();
      return alert;
    },
    updateAlert(id, patch) {
      const i = data.alerts.findIndex((a) => a.id === id);
      if (i === -1) return null;
      data.alerts[i] = { ...data.alerts[i], ...patch, updatedAt: new Date().toISOString() };
      persist();
      return data.alerts[i];
    },

    listNotifications(recipientId) {
      return data.notifications
        .filter((n) => n.recipientId === recipientId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    addNotification(notification) {
      data.notifications.push(notification);
      persist();
      return notification;
    },
    markNotificationRead(id, recipientId) {
      const i = data.notifications.findIndex((n) => n.id === id && n.recipientId === recipientId);
      if (i === -1) return null;
      data.notifications[i] = { ...data.notifications[i], readAt: new Date().toISOString() };
      persist();
      return data.notifications[i];
    },
    markAllNotificationsRead(recipientId) {
      const at = new Date().toISOString();
      data.notifications = data.notifications.map((n) =>
        n.recipientId === recipientId && !n.readAt ? { ...n, readAt: at } : n,
      );
      persist();
    },

    listAuditLogs: () => [...data.auditLogs].sort((a, b) => new Date(b.at) - new Date(a.at)),
    addAuditLog(entry) {
      const log = { id: newId('aud'), at: new Date().toISOString(), ...entry };
      data.auditLogs.push(log);
      persist();
      return log;
    },

    getRecommendationResponses: (studentId) => data.recommendationResponses?.[studentId] ?? {},
    setRecommendationResponse(studentId, recId, status) {
      data.recommendationResponses ??= {};
      data.recommendationResponses[studentId] ??= {};
      data.recommendationResponses[studentId][recId] = {
        status,
        respondedAt: new Date().toISOString(),
      };
      persist();
      return data.recommendationResponses[studentId];
    },

    reset(next) {
      data = structuredClone({
        ...empty(),
        ...next,
      });
      persist();
    },
  };
}
