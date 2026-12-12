// Fictional demo data. All dates are relative to `now`, so the demo works on any day.
// Ananya's 5 check-ins are tuned so that her normal baseline is clear and today's live
// check-in(s) trigger the explainable warning, while the seeded data alone stays Normal.
import { buildTemplateSummary } from '../src/ai/summary.js';
import { MOODS } from '../src/config.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export function buildSeed(now = Date.now()) {
  const at = (msAgo) => new Date(now - msAgo).toISOString();

  const users = [
    { id: 'ananya', name: 'Ananya Sharma', role: 'student', program: 'B.Tech CSE, 2nd year', mentorId: 'mentor-rao', checkInCadenceDays: 1, registeredAt: at(20 * DAY), approvedLeaveUntil: null },
    { id: 'rahul', name: 'Rahul Verma', role: 'student', program: 'B.Tech CSE, 2nd year', mentorId: 'mentor-rao', checkInCadenceDays: 1, registeredAt: at(20 * DAY), approvedLeaveUntil: null },
    { id: 'mentor-rao', name: 'Dr. Meera Rao', role: 'mentor', title: 'Faculty mentor, CSE' },
    { id: 'mentor-iyer', name: 'Prof. Arjun Iyer', role: 'mentor', title: 'Faculty mentor, ECE' },
    { id: 'counsellor-nair', name: 'Ms. Priya Nair', role: 'counsellor', title: 'Campus counsellor' },
    { id: 'welfare-office', name: 'Student Welfare Office', role: 'welfare', title: 'Student welfare office' },
    { id: 'support-thomas', name: 'Mr. Daniel Thomas', role: 'support', title: 'Student support staff' },
    { id: 'supervisor-menon', name: 'Dr. K. Menon', role: 'supervisor', title: 'Head of Student Support' },
    { id: 'admin', name: 'Campus Admin', role: 'admin', title: 'Administrator' },
  ];
  const otherStudents = ['Kavya', 'Rohan', 'Sneha', 'Aditya', 'Meera', 'Farhan', 'Ishita', 'Nikhil', 'Pooja', 'Vikram', 'Divya', 'Sameer'];
  otherStudents.forEach((n, i) =>
    users.push({
      id: `s-${i + 1}`,
      name: `${n} (demo)`,
      role: 'student',
      program: i % 2 ? 'B.Tech ECE, 2nd year' : 'B.Tech CSE, 2nd year',
      mentorId: i % 2 ? 'mentor-iyer' : 'mentor-rao',
      checkInCadenceDays: 1,
      registeredAt: at(20 * DAY),
      approvedLeaveUntil: null,
    }),
  );

  const checkins = [
    {
      id: 'ck_a1', studentId: 'ananya', mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 4,
      category: null, note: 'Settling into the new semester.', messageToSelf: '', plan: '', createdAt: at(14 * DAY),
    },
    {
      id: 'ck_a2', studentId: 'ananya', mood: 'Great', stress: 1, sleepQuality: 5, energy: 5, motivation: 4,
      category: null, note: 'Good week, finished the DBMS lab early.',
      messageToSelf: "You got through first year when it felt impossible. Asking for help early isn't weakness. It's how you got here.",
      plan: 'Break work into 25-minute blocks. Talk to someone if I have three bad days in a row.',
      createdAt: at(11 * DAY),
    },
    {
      id: 'ck_a3', studentId: 'ananya', mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 4,
      category: null, note: 'Regular labs and tutorials this week.', messageToSelf: '', plan: '', createdAt: at(8 * DAY),
    },
    {
      id: 'ck_a4', studentId: 'ananya', mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 4,
      category: 'Academic', note: 'DSA assignments are starting to pile up.', messageToSelf: '', plan: '', createdAt: at(5 * DAY),
    },
    {
      id: 'ck_a5', studentId: 'ananya', mood: 'Stressed', stress: 3, sleepQuality: 3, energy: 3, motivation: 3,
      category: 'Academic', note: 'Two deadlines and a quiz this week. Not sleeping well.', messageToSelf: '', plan: '', createdAt: at(2 * DAY),
    },
    {
      id: 'ck_r1', studentId: 'rahul', mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 4,
      category: null, note: 'Keeping up with lectures.', messageToSelf: '', plan: '', createdAt: at(10 * DAY),
    },
    {
      id: 'ck_r2', studentId: 'rahul', mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 3,
      category: null, note: 'Catching up on readings.', messageToSelf: '', plan: '', createdAt: at(5 * DAY),
    },
    {
      id: 'ck_r3', studentId: 'rahul', mood: 'Stressed', stress: 4, sleepQuality: 2, energy: 2, motivation: 2,
      category: 'Academic', note: 'Missed two weeks of OS classes.', messageToSelf: '', plan: '', createdAt: at(1 * DAY),
    },
    ...['s-1', 's-2', 's-3', 's-4', 's-5', 's-6'].flatMap((sid, idx) => [
      { id: `ck_${sid}_1`, studentId: sid, mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 4, category: null, note: '', messageToSelf: '', plan: '', createdAt: at((14 - idx) * DAY) },
      { id: `ck_${sid}_2`, studentId: sid, mood: 'Great', stress: 1, sleepQuality: 5, energy: 4, motivation: 4, category: null, note: '', messageToSelf: '', plan: '', createdAt: at((8 - idx) * DAY) },
      { id: `ck_${sid}_3`, studentId: sid, mood: 'Okay', stress: 2, sleepQuality: 4, energy: 4, motivation: 4, category: null, note: '', messageToSelf: '', plan: '', createdAt: at(1 * DAY) },
    ]),
  ];

  for (const c of checkins) c.score = MOODS[c.mood];

  const cases = [];

  // Rahul's case: assigned to Dr. Rao 6 hours ago with no response yet. Used to demo "Simulate 48 hours".
  const rahulShared = {
    moodTrend: { baselineLabel: 'Okay', recentLabel: 'Stressed' },
    indicators: [
      { key: 'stress', label: 'Increasing stress', direction: 'up', baselineValue: 2, recentValue: 4, summary: 'Stress rose to 4/5 compared with usual 2/5.' },
      { key: 'sleepQuality', label: 'Declining sleep quality', direction: 'down', baselineValue: 4, recentValue: 2, summary: 'Sleep quality dropped to 2/5 compared with usual 4/5.' },
    ],
    warningExplanation: 'Stress increased and sleep quality dropped after missing two weeks of Operating Systems classes.',
    note: 'I missed two weeks of Operating Systems classes because of a family emergency and I am lost.',
  };
  cases.push(
    makeCase({
      id: 'case_rahul', studentId: 'rahul', studentName: 'Rahul Verma', category: 'Academic', priority: 'P3',
      source: 'self', assignedTo: 'mentor-rao', assignedRole: 'mentor', assignedLabel: 'Faculty mentor',
      status: 'assigned', createdAt: at(6 * HOUR), shared: rahulShared, preferences: ['Help with a study plan'],
      alertLevel: 'emerging',
      recommendedFollowUp: 'Reach out within 48 hours to co-create an Operating Systems catch-up study plan.',
      counsellorNotes: [{ at: at(5 * HOUR), by: 'counsellor-nair', text: 'Confidential counsellor triage note (hidden from mentors).' }],
    }),
  );

  // Historical cases so the admin totals clear the "fewer than 5" threshold.
  // Category sizes: Academic 8, Emotional 7, Financial 5, Personal or social 5, Urgent 2 (stays hidden).
  const plan = [
    ...Array(8).fill('Academic'),
    ...Array(7).fill('Emotional'),
    ...Array(5).fill('Financial'),
    ...Array(5).fill('Personal or social'),
    ...Array(2).fill('Urgent'),
  ];
  const assignee = {
    Academic: (i) => (i % 3 === 0 ? ['mentor-rao', 'mentor', 'Faculty mentor'] : ['mentor-iyer', 'mentor', 'Faculty mentor']),
    Emotional: () => ['counsellor-nair', 'counsellor', 'Counsellor'],
    Financial: () => ['welfare-office', 'welfare', 'Student welfare office'],
    'Personal or social': () => ['support-thomas', 'support', 'Support staff'],
    Urgent: () => ['counsellor-nair', 'counsellor', 'On-call counsellor'],
  };
  const responseHours = [3, 26, 9, 41, 5, 18, 30, 7, 12, 22, 4, 36, 15, 8, 27, 11, 19, 6, 33, 14, 10, 24, 2, 16, 29, 1, 1];
  const feedbacks = ['helped', 'helped', 'a-little', 'helped', null, 'no', 'helped', 'a-little', 'helped', null];

  plan.forEach((category, i) => {
    const urgent = category === 'Urgent';
    const studentIdx = i % otherStudents.length;
    const created = now - (5 + i * 2) * DAY;
    const responded = created + responseHours[i] * HOUR;
    const feedback = urgent ? null : feedbacks[i % feedbacks.length];
    const [assignedTo, assignedRole, assignedLabel] = assignee[category](i);
    const status = feedback === 'a-little' ? 'assigned' : 'resolved';
    cases.push(
      makeCase({
        id: `case_h${String(i + 1).padStart(2, '0')}`,
        studentId: `s-${studentIdx + 1}`,
        studentName: users.find((u) => u.id === `s-${studentIdx + 1}`).name,
        category,
        priority: urgent ? 'P1' : ['P2', 'P3', 'P3', 'P4'][i % 4],
        source: urgent ? 'help-now' : i % 2 ? 'self' : 'nudge',
        assignedTo, assignedRole, assignedLabel, status,
        createdAt: new Date(created).toISOString(),
        respondedAt: new Date(responded).toISOString(),
        feedbackRequestedAt: new Date(responded).toISOString(),
        feedback,
        followUp: feedback === 'a-little',
        shared: urgent ? {} : { note: 'Historical demo case.' },
      }),
    );
  });

  return { users, checkins, cases, alerts: [], notifications: [], auditLogs: [], recommendationResponses: {} };
}

function makeCase(o) {
  const summary = {
    text:
      o.source === 'help-now'
        ? 'Urgent help requested via "I Need Help Now". Immediate human follow-up required.'
        : buildTemplateSummary({ studentName: o.studentName, category: o.category, source: o.source, shared: o.shared, preferences: o.preferences }),
    source: 'template',
    generatedAt: o.createdAt,
  };
  const history = [{ at: o.createdAt, type: 'created', by: o.studentId, text: `Support requested (${o.category}). Routed to ${o.assignedLabel}.` }];
  if (o.respondedAt) history.push({ at: o.respondedAt, type: 'action', by: o.assignedTo, text: 'Meeting arranged' });
  const feedbackHistory = o.feedback ? [{ at: o.respondedAt, answer: o.feedback }] : [];
  return {
    id: o.id,
    studentId: o.studentId,
    category: o.category,
    priority: o.priority,
    status: o.status,
    source: o.source,
    assignedTo: o.assignedTo,
    assignedRole: o.assignedRole,
    assignedLabel: o.assignedLabel,
    consentGiven: true,
    alertLevel: o.alertLevel ?? (o.priority === 'P2' ? 'attention' : o.priority === 'P3' ? 'emerging' : null),
    alertDate: o.createdAt,
    sharedData: o.shared,
    preferences: o.preferences ?? [],
    summary,
    recommendedFollowUp: o.recommendedFollowUp ?? null,
    createdAt: o.createdAt,
    respondedAt: o.respondedAt ?? null,
    firstRespondedAt: o.respondedAt ?? null,
    contactedAt: o.respondedAt ?? null,
    supportProvidedAt: o.respondedAt ?? null,
    followUpDate: null,
    interactions: [],
    outcome: o.status === 'resolved' ? { status: 'Supported & resolved', note: 'Completed demo case.', recordedAt: o.respondedAt, recordedBy: o.assignedTo } : null,
    counsellorNotes: o.counsellorNotes ?? [],
    feedbackRequested: false,
    feedbackRequestedAt: o.feedbackRequestedAt ?? null,
    feedback: o.feedback ?? null,
    feedbackHistory,
    followUp: o.followUp ?? false,
    escalated: false,
    history,
  };
}
