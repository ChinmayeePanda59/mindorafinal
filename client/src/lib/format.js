export const MOODS = [
  { name: 'Great', score: 1, emoji: '😄' },
  { name: 'Okay', score: 2, emoji: '🙂' },
  { name: 'Stressed', score: 3, emoji: '😣' },
  { name: 'Overwhelmed', score: 4, emoji: '😵‍💫' },
  { name: 'Not good', score: 5, emoji: '😞' },
];
export const moodEmoji = (name) => MOODS.find((m) => m.name === name)?.emoji ?? '';

export const METRIC_FIELDS = [
  {
    key: 'stress',
    label: 'Stress level',
    low: 'Very low',
    high: 'Very high',
    color: '#F59E0B',
    higherIsWorse: true,
    labels: ['1 · Very low', '2 · Mild', '3 · Moderate', '4 · High', '5 · Very high'],
  },
  {
    key: 'sleepQuality',
    label: 'Sleep quality',
    low: 'Very poor',
    high: 'Restful',
    color: '#2563EB',
    higherIsWorse: false,
    labels: ['1 · Very poor', '2 · Restless', '3 · Fair', '4 · Good', '5 · Restful'],
  },
  {
    key: 'energy',
    label: 'Energy level',
    low: 'Exhausted',
    high: 'Energised',
    color: '#14B8A6',
    higherIsWorse: false,
    labels: ['1 · Exhausted', '2 · Low', '3 · Steady', '4 · Good', '5 · Energised'],
  },
  {
    key: 'motivation',
    label: 'Motivation level',
    low: 'Very low',
    high: 'High',
    color: '#8B5CF6',
    higherIsWorse: false,
    labels: ['1 · Very low', '2 · Low', '3 · Moderate', '4 · Good', '5 · High'],
  },
];

export function timeAgo(iso) {
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export const shortDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export const dateTime = (iso) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const isToday = (iso) => new Date(iso).toDateString() === new Date().toDateString();

export const STATUS_TEXT = {
  open: 'Waiting to be assigned',
  assigned: 'With your support contact',
  reopened: 'Reopened, back in the queue',
  escalated: 'Escalated to a supervisor',
  resolved: 'Resolved',
};

export const FEEDBACK_OPTIONS = [
  { key: 'helped', label: 'Yes, it helped.' },
  { key: 'somewhat', label: 'Somewhat.' },
  { key: 'not-yet', label: 'Not yet.' },
  { key: 'more-support', label: 'I need more support.' },
];

export const FEEDBACK_TEXT = {
  helped: 'Yes, it helped.',
  somewhat: 'Somewhat.',
  'a-little': 'It helped a little',
  'not-yet': 'Not yet.',
  'more-support': 'I need more support.',
  no: 'No, I still need support',
};
