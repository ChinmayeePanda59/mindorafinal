// Early-warning rule engine. Pure and transparent, with no AI.
// The student is compared only with their own history, never with other students.
import { MOODS, WARNING_LEVELS, WELLBEING_METRICS } from '../config.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HEAVY_SCORE = MOODS.Overwhelmed; // Overwhelmed (4) or Not good (5)

export function moodScore(mood) {
  const score = MOODS[mood];
  if (!score) throw new Error(`Unknown mood: ${mood}`);
  return score;
}

/** Closest mood name for an average score, e.g. 2.67 → "Stressed". */
export function moodLabel(avg) {
  if (avg == null) return null;
  const rounded = Math.min(5, Math.max(1, Math.round(avg)));
  return Object.keys(MOODS).find((m) => MOODS[m] === rounded);
}

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const round1 = (x) => Math.round(x * 10) / 10;
const validRating = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 5;

function analyzeMetric(sorted, key) {
  const meta = WELLBEING_METRICS[key];
  const values = sorted
    .map((c) => (key === 'mood' ? moodScore(c.mood) : validRating(c[key]) ? c[key] : null))
    .filter((v) => v !== null);

  if (values.length < 3) {
    return {
      key,
      label: meta.label,
      higherIsWorse: meta.higherIsWorse,
      baselineAvg: null,
      recentAvg: null,
      delta: null,
      worsenedCount: 0,
      status: 'insufficient',
    };
  }

  const baseSlice = values.slice(0, 3);
  const recentWindowSize = values.length >= 6 ? Math.min(4, values.length - 3) : 3;
  const recentSlice = values.slice(-recentWindowSize);
  const baselineAvg = round1(sum(baseSlice) / baseSlice.length);
  const recentAvg = round1(sum(recentSlice) / recentSlice.length);
  const delta = round1(recentAvg - baselineAvg);

  // Count how many recent entries actually shifted in the concerning direction
  // so a single isolated bad check-in does not count as a persistent pattern.
  const worsenedCount = recentSlice.filter((v) =>
    meta.higherIsWorse ? v >= baselineAvg + 0.8 || v >= 4 : v <= baselineAvg - 0.8 || v <= 2,
  ).length;

  const isWorsening = meta.higherIsWorse
    ? delta >= 0.9 && worsenedCount >= 2
    : delta <= -0.9 && worsenedCount >= 2;
  const isImproving = meta.higherIsWorse
    ? delta <= -0.8
    : delta >= 0.8;

  return {
    key,
    label: meta.label,
    higherIsWorse: meta.higherIsWorse,
    baselineAvg,
    recentAvg,
    delta,
    worsenedCount,
    recentWindowSize,
    status: isWorsening ? 'worsening' : isImproving ? 'improving' : 'stable',
  };
}

function buildMetricReasons(baselines) {
  const indicators = [];
  const reasons = [];

  if (baselines.stress.status === 'worsening') {
    indicators.push({
      key: 'stress',
      label: 'Increasing stress',
      direction: 'up',
      baselineValue: baselines.stress.baselineAvg,
      recentValue: baselines.stress.recentAvg,
      delta: baselines.stress.delta,
      summary: `Stress averaged ${baselines.stress.recentAvg}/5 compared with your usual ${baselines.stress.baselineAvg}/5.`,
    });
    reasons.push({
      code: 'INCREASING_STRESS',
      text: `Your stress level has increased (${baselines.stress.recentAvg}/5 vs your usual ${baselines.stress.baselineAvg}/5).`,
    });
  }

  if (baselines.sleepQuality.status === 'worsening') {
    indicators.push({
      key: 'sleepQuality',
      label: 'Declining sleep quality',
      direction: 'down',
      baselineValue: baselines.sleepQuality.baselineAvg,
      recentValue: baselines.sleepQuality.recentAvg,
      delta: baselines.sleepQuality.delta,
      summary: `Sleep quality averaged ${baselines.sleepQuality.recentAvg}/5 compared with your usual ${baselines.sleepQuality.baselineAvg}/5.`,
    });
    reasons.push({
      code: 'DECLINING_SLEEP',
      text: `Your sleep quality has declined (${baselines.sleepQuality.recentAvg}/5 vs your usual ${baselines.sleepQuality.baselineAvg}/5).`,
    });
  }

  if (baselines.motivation.status === 'worsening') {
    indicators.push({
      key: 'motivation',
      label: 'Decreasing motivation',
      direction: 'down',
      baselineValue: baselines.motivation.baselineAvg,
      recentValue: baselines.motivation.recentAvg,
      delta: baselines.motivation.delta,
      summary: `Motivation averaged ${baselines.motivation.recentAvg}/5 compared with your usual ${baselines.motivation.baselineAvg}/5.`,
    });
    reasons.push({
      code: 'DECREASING_MOTIVATION',
      text: `Your motivation has dropped (${baselines.motivation.recentAvg}/5 vs your usual ${baselines.motivation.baselineAvg}/5).`,
    });
  }

  if (baselines.energy.status === 'worsening' || (baselines.energy.recentAvg != null && baselines.energy.recentAvg <= 2.2 && baselines.energy.worsenedCount >= 2)) {
    indicators.push({
      key: 'energy',
      label: 'Persistently low energy',
      direction: 'down',
      baselineValue: baselines.energy.baselineAvg,
      recentValue: baselines.energy.recentAvg,
      delta: baselines.energy.delta,
      summary: `Energy averaged ${baselines.energy.recentAvg}/5 compared with your usual ${baselines.energy.baselineAvg}/5.`,
    });
    reasons.push({
      code: 'LOW_ENERGY',
      text: `Your energy has been persistently low (${baselines.energy.recentAvg}/5 vs your usual ${baselines.energy.baselineAvg}/5).`,
    });
  }

  return { indicators, reasons };
}

function buildWeeklySummary(sorted, baselines, now) {
  if (!sorted.length) {
    return {
      headline: 'No check-ins recorded yet.',
      body: 'Once you log at least 3 check-ins, Mindora builds your personal baseline to highlight meaningful patterns.',
      highlights: [],
      checkinsLast7d: 0,
    };
  }
  const last7 = sorted.filter((c) => now - new Date(c.createdAt).getTime() <= 7 * DAY_MS);
  const prev7 = sorted.filter((c) => {
    const age = now - new Date(c.createdAt).getTime();
    return age > 7 * DAY_MS && age <= 14 * DAY_MS;
  });

  if (sorted.length < 3) {
    return {
      headline: `${sorted.length} check-in${sorted.length === 1 ? '' : 's'} logged so far`,
      body: 'Log at least 3 check-ins so Mindora can learn your personal baseline pattern.',
      highlights: [],
      checkinsLast7d: last7.length,
    };
  }

  const highlights = [];
  const metricSummary = (key, label, higherIsWorse) => {
    const b = baselines[key];
    if (!b || b.recentAvg == null || b.baselineAvg == null) return;
    const diff = b.delta;
    if (Math.abs(diff) < 0.5) {
      highlights.push(`${label} stayed close to your baseline (${b.recentAvg}/5).`);
    } else if ((higherIsWorse && diff > 0) || (!higherIsWorse && diff < 0)) {
      highlights.push(`${label} shifted from ${b.baselineAvg}/5 to ${b.recentAvg}/5.`);
    } else {
      highlights.push(`${label} improved from ${b.baselineAvg}/5 to ${b.recentAvg}/5.`);
    }
  };

  metricSummary('stress', 'Stress', true);
  metricSummary('sleepQuality', 'Sleep quality', false);
  metricSummary('energy', 'Energy', false);
  metricSummary('motivation', 'Motivation', false);

  const worsened = Object.values(baselines).filter((b) => b.status === 'worsening');
  const improved = Object.values(baselines).filter((b) => b.status === 'improving');

  let headline = 'Your wellbeing pattern looks steady this week.';
  let body = `Across ${last7.length} check-in${last7.length === 1 ? '' : 's'} in the past 7 days${prev7.length ? ` (and ${prev7.length} the week before)` : ''}, your indicators remain close to your personal baseline.`;

  if (worsened.length > 0) {
    const names = worsened.map((w) => w.label.toLowerCase()).join(', ');
    headline = `Noticeable change in ${names} recently.`;
    body = `Over your recent check-ins, ${names} moved away from your earlier baseline. Missing days are not treated as distress — only sustained shifts across multiple check-ins raise a signal.`;
  } else if (improved.length > 0) {
    const names = improved.map((w) => w.label.toLowerCase()).join(', ');
    headline = `Positive movement in ${names}.`;
    body = `Your recent check-ins show recovery in ${names} compared with your earlier pattern.`;
  }

  return { headline, body, highlights, checkinsLast7d: last7.length };
}

function buildCoreEvaluation(sorted, now) {
  const scores = sorted.map((c) => moodScore(c.mood));
  const baselines = {
    mood: analyzeMetric(sorted, 'mood'),
    stress: analyzeMetric(sorted, 'stress'),
    sleepQuality: analyzeMetric(sorted, 'sleepQuality'),
    energy: analyzeMetric(sorted, 'energy'),
    motivation: analyzeMetric(sorted, 'motivation'),
  };

  const result = {
    triggered: false,
    level: 'normal',
    levelLabel: WARNING_LEVELS.normal,
    reasons: [],
    indicators: [],
    baselines,
    baseline: null,
    recentAvg: null,
    baselineLabel: null,
    recentLabel: null,
    baselineReady: sorted.length >= 3,
    checkinCount: sorted.length,
    suggestedPriority: null,
    messageToSelf: null,
    plan: null,
    periodLabel: null,
    explanation: null,
    disclaimer: 'These are wellbeing support signals based only on your own check-ins, not medical diagnoses or definitive predictions of risk.',
  };

  const { indicators, reasons: metricReasons } = buildMetricReasons(baselines);

  // Rule A: the last 3 check-ins average at least 1 point above the baseline (the first 3),
  // AND at least 2 of the last 3 check-ins are worse than the baseline (so one off-day never triggers alone).
  if (sorted.length >= 3) {
    const baseSlice = scores.slice(0, 3);
    const recentSlice = scores.slice(-3);
    const baseSum = sum(baseSlice);
    const recentSum = sum(recentSlice);
    const baseAvg = baseSum / 3;
    result.baseline = round1(baseAvg);
    result.recentAvg = round1(recentSum / 3);
    result.baselineLabel = moodLabel(baseAvg);
    result.recentLabel = moodLabel(recentSum / 3);
    const worseRecentCount = recentSlice.filter((s) => s > baseAvg).length;

    if (recentSum - baseSum >= 3 && worseRecentCount >= 2) {
      result.reasons.push({
        code: 'ABOVE_BASELINE',
        text: `Your last 3 mood check-ins average ${result.recentAvg} (${result.recentLabel}), compared with your usual ${result.baseline} (${result.baselineLabel}).`,
      });
      indicators.unshift({
        key: 'mood',
        label: 'Significant change in mood',
        direction: 'up',
        baselineValue: result.baseline,
        recentValue: result.recentAvg,
        delta: round1(result.recentAvg - result.baseline),
        summary: `Mood shifted from your usual "${result.baselineLabel}" to "${result.recentLabel}".`,
      });
    }
  }

  // Rule B: Overwhelmed or Not good at least twice within the last 7 days.
  const heavyRecent = sorted.filter(
    (c) => moodScore(c.mood) >= HEAVY_SCORE && now - new Date(c.createdAt).getTime() <= 7 * DAY_MS,
  );
  if (heavyRecent.length >= 2) {
    result.reasons.push({
      code: 'HEAVY_TWICE_7D',
      text: `You chose "Overwhelmed" or "Not good" ${heavyRecent.length} times in the last 7 days.`,
    });
    if (!indicators.some((i) => i.key === 'mood')) {
      indicators.unshift({
        key: 'mood',
        label: 'Repeated heavy mood days',
        direction: 'up',
        baselineValue: result.baseline,
        recentValue: result.recentAvg,
        delta: result.baseline && result.recentAvg ? round1(result.recentAvg - result.baseline) : null,
        summary: `"Overwhelmed" or "Not good" appeared ${heavyRecent.length} times within 7 days.`,
      });
    }
  }

  result.reasons.push(...metricReasons);
  result.indicators = indicators;
  result.triggered = result.reasons.length > 0;

  if (result.triggered) {
    const hasHeavy = result.reasons.some((r) => r.code === 'HEAVY_TWICE_7D');
    const metricCount = metricReasons.length;
    const isNeedsAttention = hasHeavy || metricCount >= 3 || (result.reasons.some((r) => r.code === 'ABOVE_BASELINE') && metricCount >= 2);
    result.level = isNeedsAttention ? 'attention' : 'emerging';
    result.levelLabel = WARNING_LEVELS[result.level];
    result.suggestedPriority = hasHeavy || isNeedsAttention ? 'P2' : 'P3';
  }

  // Period span of the recent window
  const recentWindow = sorted.slice(-Math.min(5, sorted.length));
  const spanDays = recentWindow.length >= 2
    ? Math.max(1, Math.round((new Date(recentWindow.at(-1).createdAt) - new Date(recentWindow[0].createdAt)) / DAY_MS))
    : 1;
  result.periodLabel = sorted.length >= 3
    ? `last ${recentWindow.length} check-ins (over ${spanDays} day${spanDays === 1 ? '' : 's'})`
    : `${sorted.length} check-in${sorted.length === 1 ? '' : 's'} so far`;

  // Explainable warning summary for students and consented mentor view
  if (!result.baselineReady) {
    result.explanation = {
      whatChanged: 'Building your personal baseline',
      baselineCompared: 'At least 3 check-ins are needed to establish your normal baseline.',
      period: result.periodLabel,
      contributingIndicators: [],
      whyGenerated: 'No warning signal has been generated yet. Keep checking in at your own pace.',
      nextStep: 'Complete a few more check-ins so Mindora can recognise what is normal for you.',
      plainSummary: 'Mindora is still learning your normal pattern. Missing days or a single tough day never triggers a warning.',
    };
  } else if (!result.triggered) {
    result.explanation = {
      whatChanged: 'Your recent check-ins align with your personal baseline.',
      baselineCompared: `Your personal baseline from your first 3 check-ins (Mood: ${result.baselineLabel}${baselines.stress.baselineAvg ? `, Stress: ${baselines.stress.baselineAvg}/5, Sleep: ${baselines.sleepQuality.baselineAvg}/5` : ''}).`,
      period: result.periodLabel,
      contributingIndicators: [],
      whyGenerated: 'No sustained decline or multi-day stress spike was detected. Isolated bad days or skipped check-ins do not raise a signal.',
      nextStep: 'Keep up your helpful routines, or reach out anytime if you would like to talk.',
      plainSummary: 'Your wellbeing indicators are currently within your normal personal range.',
    };
  } else {
    const names = indicators.map((i) => i.label.toLowerCase());
    const topNames = names.slice(0, 3).join(', ');
    const lead = indicators.length
      ? indicators.map((i) => `${i.label} (${i.summary})`).join(' ')
      : result.reasons.map((r) => r.text).join(' ');
    const nextStep = result.level === 'attention'
      ? 'Consider speaking with your faculty mentor or campus counsellor soon, and try one of the suggested recovery steps below.'
      : 'Consider reviewing the tailored recommendations below or checking in with your faculty mentor before stress builds up.';
    result.explanation = {
      whatChanged: `Sustained changes detected in ${topNames || 'your recent wellbeing pattern'}.`,
      baselineCompared: `Compared with your own earlier baseline (Mood: ${result.baselineLabel}${baselines.stress.baselineAvg ? `, Stress: ${baselines.stress.baselineAvg}/5, Sleep: ${baselines.sleepQuality.baselineAvg}/5` : ''}).`,
      period: result.periodLabel,
      contributingIndicators: indicators.map((i) => i.label),
      whyGenerated: `${lead} Multiple recent check-ins shifted together rather than a single isolated day.`,
      nextStep,
      plainSummary: `${result.reasons.map((r) => r.text).join(' ')} ${nextStep}`,
    };
  }

  // Bring back the student's own most recent words to themselves.
  const latestWith = (field) => [...sorted].reverse().find((c) => c[field]?.trim())?.[field] ?? null;
  result.messageToSelf = latestWith('messageToSelf');
  result.plan = latestWith('plan');

  return result;
}

/**
 * @param {Array<{mood:string, stress?:number, sleepQuality?:number, energy?:number, motivation?:number, createdAt:string, messageToSelf?:string, plan?:string}>} checkins
 * @param {{now?: number}} [opts]
 */
export function evaluateWarning(checkins, { now = Date.now() } = {}) {
  const sorted = [...checkins].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const core = buildCoreEvaluation(sorted, now);

  // Build deterministic warning timeline across the student's check-in history
  const warningTimeline = sorted.map((c, idx) => {
    const prefix = sorted.slice(0, idx + 1);
    const snap = buildCoreEvaluation(prefix, new Date(c.createdAt).getTime());
    return {
      checkinId: c.id ?? `ck_${idx}`,
      date: c.createdAt,
      mood: c.mood,
      level: snap.level,
      levelLabel: snap.levelLabel,
      indicatorLabels: snap.indicators.map((i) => i.label),
      summary: snap.triggered
        ? snap.explanation.whatChanged
        : idx < 2
          ? 'Establishing personal baseline'
          : 'Within personal baseline',
    };
  });

  const weeklySummary = buildWeeklySummary(sorted, core.baselines, now);

  return {
    ...core,
    warningTimeline,
    weeklySummary,
  };
}
