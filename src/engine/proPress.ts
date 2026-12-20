/** Deterministic Phase 3 press moments; no random or time-based side effects. */
export type PressChoice = 'humble' | 'confident' | 'controversial'
export interface PressMoment {
  id: string
  headline: string
  question: string
  context: string
}
export interface PressHistory {
  id: string
  choice: PressChoice
  headline: string
  consequence: string
}
export const pressMomentForSeason = (season: number, week: number, clubName: string, goals: number): PressMoment | null => {
  const additional: Record<number, { headline: string; question: string; context: string }> = {
    5: { headline: 'SETTING THE STANDARD', question: 'What should supporters expect from you this season?', context: 'Local reporters want to understand your ambitions after the opening fixtures.' },
    14: { headline: 'DRESSING ROOM EXPECTATIONS', question: 'How do you respond when competition for starting places increases?', context: 'The media is discussing competition within the squad.' },
    18: { headline: 'THE SUPPORTERS SPEAK', question: 'What message do you have for supporters demanding consistent performances?', context: 'A supporter interview offers a chance to strengthen your public reputation.' },
    29: { headline: 'PRESSURE BUILDS', question: 'How do you handle expectations as the season enters its decisive stretch?', context: 'Journalists are examining how players respond to pressure.' },
    34: { headline: 'YOUR FOOTBALL LEGACY', question: 'Would you rather be remembered for individual achievements or team success?', context: 'A feature interview explores your priorities as a professional.' },
  }
  if (additional[week]) return { id: `press:${season}:${week}`, ...additional[week] }
  if (week !== 8 && week !== 22 && week !== 38) return null
  const subject = week === 8 ? 'your place in the squad' : week === 22 ? 'the transfer rumours' : 'the season run-in'
  return {
    id: `press:${season}:${week}`,
    headline: week === 8 ? 'THE FIRST BIG INTERVIEW' : week === 22 ? 'TRANSFER TALK HEATS UP' : 'THE FINAL RUN-IN',
    question: week === 8 ? `How confident are you about your role at ${clubName}?` :
      week === 22 ? 'Reports suggest other clubs are interested. Are you committed to your current team?' :
      `With ${goals} league goals this season, what are your ambitions for the final matches?`,
    context: `Journalists are asking about ${subject}. Your response will affect your reputation and relationships.`,
  }
}
export function resolvePressChoice(moment: PressMoment, choice: PressChoice): {
  reputationDelta: number; trustDelta: number; consequence: string; history: PressHistory
} {
  const outcome = choice === 'humble'
    ? { reputationDelta: 1, trustDelta: 3, consequence: 'Your measured response earns respect in the dressing room.' }
    : choice === 'confident'
      ? { reputationDelta: 3, trustDelta: 0, consequence: 'Your ambition excites supporters and raises expectations.' }
      : { reputationDelta: 5, trustDelta: -6, consequence: 'The headlines explode, but the manager questions your judgement.' }
  return { ...outcome, history: { id: moment.id, choice, headline: moment.headline, consequence: outcome.consequence } }
}
