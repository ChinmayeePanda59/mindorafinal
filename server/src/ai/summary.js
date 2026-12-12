// Handover summary for staff.
// For now this always uses the template. To add an LLM later, register a provider:
//   setSummaryProvider(async (input) => '3-line text')
// The prompt must forbid diagnosis and use only `input.shared`. Any provider error,
// timeout or empty answer falls back to the template, so the demo never depends on it.

const PROVIDER_TIMEOUT_MS = 5000;
let provider = null;

export function setSummaryProvider(fn) {
  provider = fn;
}

const firstName = (name) => (name ?? 'The student').split(' ')[0];

/**
 * Build a 3-line summary from consented fields only.
 * @param {{studentName:string, category:string, source:string, shared:object, preferences?:string[]}} input
 *   `shared` holds only the values the student chose to share (moodTrend, note, plan, messageToSelf).
 */
export function buildTemplateSummary({ studentName, category, source, shared = {}, preferences = [] }) {
  const name = firstName(studentName);
  const via = source === 'nudge' ? ' after an early-warning check-in' : '';
  const cat = category.toLowerCase();
  const article = /^[aeiou]/.test(cat) ? 'an' : 'a';
  const line1 = `${name} has asked for support with ${article} ${cat} concern${via}.`;

  let line2;
  if (shared.moodTrend) {
    const { baselineLabel, recentLabel } = shared.moodTrend;
    const baseMoodLine =
      baselineLabel && recentLabel && baselineLabel !== recentLabel
        ? `Self-reported mood has moved from a usual "${baselineLabel}" to "${recentLabel}" in recent check-ins.`
        : `Self-reported mood in recent check-ins: "${recentLabel ?? 'not enough check-ins yet'}".`;
    const indNames = (shared.indicators ?? []).map((i) => i.label.toLowerCase()).join(', ');
    line2 = indNames ? `${baseMoodLine} Contributing signals shared: ${indNames}.` : baseMoodLine;
  } else if (shared.indicators?.length) {
    line2 = `Shared wellbeing indicators: ${shared.indicators.map((i) => i.label.toLowerCase()).join(', ')}.`;
  } else {
    line2 = 'Mood trend was not shared.';
  }

  const parts = [];
  if (shared.note) parts.push(`In their words: "${shared.note}"`);
  if (shared.plan) parts.push(`Their own plan: "${shared.plan}"`);
  if (preferences.length) parts.push(`Prefers: ${preferences.join(', ').toLowerCase()}.`);
  const line3 = parts.length ? parts.join(' ') : 'No personal note was shared.';

  return [line1, line2, line3].join('\n');
}

export async function generateSummary(input) {
  const generatedAt = new Date().toISOString();
  if (provider) {
    try {
      const text = await Promise.race([
        provider(input),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), PROVIDER_TIMEOUT_MS)),
      ]);
      if (typeof text === 'string' && text.trim()) return { text: text.trim(), source: 'ai', generatedAt };
    } catch (err) {
      console.warn('[summary] provider failed, using template:', err.message);
    }
  }
  return { text: buildTemplateSummary(input), source: 'template', generatedAt };
}
