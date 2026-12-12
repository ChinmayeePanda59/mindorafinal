// Deterministic rule-based recommendations engine (demo-generated, no live AI).
// Responds to the student's detected personal baseline shifts and check-in category.

export function buildRecommendations(warning, checkins = [], savedResponses = {}) {
  const latest = [...checkins].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).at(-1);
  const codes = new Set((warning?.reasons ?? []).map((r) => r.code));
  const items = [];

  const add = (rec) => {
    const saved = savedResponses[rec.id];
    items.push({
      ...rec,
      source: 'rule-based-demo',
      sourceLabel: 'Demo rule-based guidance (simulated — no live AI)',
      status: saved?.status ?? 'pending',
      respondedAt: saved?.respondedAt ?? null,
    });
  };

  if (codes.has('INCREASING_STRESS') || latest?.category === 'Academic' || latest?.mood === 'Stressed') {
    const stressDelta = warning?.baselines?.stress?.delta;
    add({
      id: 'rec_study_schedule',
      title: 'Create a manageable study schedule',
      category: 'Academic stress',
      triggerReason:
        stressDelta != null && stressDelta > 0
          ? `Triggered by increasing stress (+${stressDelta} vs your personal baseline).`
          : 'Triggered by recent academic stress signals in your check-ins.',
      description: 'Focus on two realistic priorities per day and protect short recovery breaks between blocks.',
      actionSteps: [
        'Write down only the top 2 deadlines for the next 48 hours.',
        'Work in two 25-minute focus blocks with a 5-minute step away from your desk.',
        'Leave one buffer block before evening so late work does not eat into sleep.',
      ],
      suggestsHumanSupport: false,
    });
  }

  if (codes.has('DECLINING_SLEEP') || (latest?.sleepQuality != null && latest.sleepQuality <= 2)) {
    const sleepDelta = warning?.baselines?.sleepQuality?.delta;
    add({
      id: 'rec_sleep_routine',
      title: 'Follow a healthy sleep routine',
      category: 'Sleep quality',
      triggerReason:
        sleepDelta != null && sleepDelta < 0
          ? `Triggered by declining sleep quality (${sleepDelta} vs your usual ${warning.baselines.sleepQuality.baselineAvg}/5).`
          : 'Triggered by low recent sleep quality ratings.',
      description: 'Consistent wind-down cues help reset stress hormones and daytime focus over 3–4 nights.',
      actionSteps: [
        'Dim screens 30 minutes before bed and switch to low-effort offline prep.',
        'Keep your wake-up time within a 30-minute window even after a late night.',
        'Avoid caffeine after mid-afternoon for the next few days.',
      ],
      suggestsHumanSupport: false,
    });
  }

  if (codes.has('DECREASING_MOTIVATION') || (latest?.motivation != null && latest.motivation <= 2)) {
    add({
      id: 'rec_break_tasks',
      title: 'Break tasks into smaller goals',
      category: 'Motivation',
      triggerReason: 'Triggered by a drop in motivation compared with your personal baseline.',
      description: 'When tasks feel overwhelming, shrinking the first step lowers friction and restores momentum.',
      actionSteps: [
        'Pick one 10-minute starter step (e.g., open the file and write 3 bullet headings).',
        'Pair a difficult task with a comfortable study spot or quiet body-double session.',
        'Acknowledge each completed small block rather than waiting for the whole project.',
      ],
      suggestsHumanSupport: false,
    });
  }

  if (codes.has('LOW_ENERGY') || (latest?.energy != null && latest.energy <= 2)) {
    add({
      id: 'rec_energy_recovery',
      title: 'Pace your day around basic recovery',
      category: 'Energy',
      triggerReason: 'Triggered by persistently low energy across your recent check-ins.',
      description: 'Low energy makes normal coursework feel twice as heavy. Protect hydration, meals, and brief movement.',
      actionSteps: [
        'Step outside for 10–15 minutes of daylight and light walking between classes.',
        'Schedule demanding tasks during your highest-energy 2 hours of the day.',
        'Give yourself permission to defer non-urgent commitments this week.',
      ],
      suggestsHumanSupport: false,
    });
  }

  if (warning?.level === 'attention' || codes.has('HEAVY_TWICE_7D')) {
    add({
      id: 'rec_counsellor_support',
      title: 'Request confidential counsellor or mentor support',
      category: 'Human support',
      triggerReason: 'Triggered because multiple wellbeing indicators or heavy moods persisted across recent check-ins.',
      description: 'You do not have to carry persistent stress alone. You choose exactly what is shared and with whom.',
      actionSteps: [
        'Choose Emotional (Campus Counsellor) or Academic (Faculty Mentor) on the consent screen.',
        'Share only the summary points you feel comfortable sharing.',
        'Pick your preferred contact style (message first, online, or in person).',
      ],
      suggestsHumanSupport: true,
      recommendedCategory: codes.has('HEAVY_TWICE_7D') ? 'Emotional' : 'Academic',
    });
  } else if (warning?.level === 'emerging') {
    add({
      id: 'rec_mentor_support',
      title: 'Talk early with your faculty mentor',
      category: 'Human support',
      triggerReason: 'Triggered by an emerging shift above your personal baseline.',
      description: 'A brief check-in with your mentor can help adjust deadlines or clarify tough topics early.',
      actionSteps: [
        'Open "Request support" and review exactly what will be shared.',
        'Ask for a study plan check-in or a quick 15-minute conversation.',
      ],
      suggestsHumanSupport: true,
      recommendedCategory: latest?.category || 'Academic',
    });
  }

  if (items.length === 0) {
    add({
      id: 'rec_keep_habits',
      title: 'Keep up your steady baseline routine',
      category: 'Preventive wellbeing',
      triggerReason: 'Your recent check-ins are aligned with your personal baseline.',
      description: 'Consistent sleep, pacing, and small check-ins make it easier to notice changes early later in the term.',
      actionSteps: [
        'Continue checking in a few times a week — skipped days are always fine.',
        'Keep one relaxing non-academic activity on your calendar this week.',
      ],
      suggestsHumanSupport: false,
    });
  }

  return items;
}
