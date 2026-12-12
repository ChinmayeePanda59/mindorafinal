// Transparent keyword/phrase detector for explicit safety disclosures.
// Does NOT diagnose, predict, or clear risk; flags explicit disclosures for immediate human review.

const SAFETY_PATTERNS = [
  { code: 'SELF_HARM_PHRASE', regex: /\b(kill myself|end my life|ending my life|end it all|suicide|suicidal|want to die|wish i was dead|wish i were dead|hurt myself|harm myself|self[- ]harm|cut myself|overdose)\b/i },
  { code: 'IMMEDIATE_DANGER_PHRASE', regex: /\b(not safe|unsafe right now|immediate danger|can'?t go on|no reason to live|don'?t want to wake up)\b/i },
];

/**
 * Inspect optional student reflection fields for explicit safety disclosures.
 * @param {{note?: string, messageToSelf?: string, plan?: string}} fields
 */
export function detectSafetyDisclosure(fields = {}) {
  const checked = [
    ['note', fields.note],
    ['messageToSelf', fields.messageToSelf],
    ['plan', fields.plan],
  ];

  const matches = [];
  for (const [field, raw] of checked) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    for (const pattern of SAFETY_PATTERNS) {
      const m = raw.match(pattern.regex);
      if (m) {
        matches.push({ field, code: pattern.code, phrase: m[0] });
      }
    }
  }

  return {
    detected: matches.length > 0,
    matches,
    reason: matches.length
      ? 'Explicit safety or self-harm disclosure detected in check-in reflection. Immediate human safeguarding review required.'
      : null,
  };
}
