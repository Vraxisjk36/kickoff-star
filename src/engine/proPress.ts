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
  // Context-specific tradeoffs: the same public attitude has different effects
  // depending on the subject of the interview.
  const week = Number(moment.id.split(':').pop())
  const variants: Record<number, Record<PressChoice, typeof outcome>> = {
    5: {
      humble: { reputationDelta: 1, trustDelta: 2, consequence: 'Your realistic promises reassure the coaching staff.' },
      confident: { reputationDelta: 4, trustDelta: 1, consequence: 'Supporters embrace your ambitious season targets.' },
      controversial: { reputationDelta: 5, trustDelta: -4, consequence: 'Your bold predictions put the dressing room under pressure.' },
    },
    14: {
      humble: { reputationDelta: 0, trustDelta: 5, consequence: 'The manager appreciates your willingness to earn your place.' },
      confident: { reputationDelta: 2, trustDelta: 1, consequence: 'You welcome competition without undermining teammates.' },
      controversial: { reputationDelta: 3, trustDelta: -8, consequence: 'Public criticism of selection decisions frustrates the manager.' },
    },
    18: {
      humble: { reputationDelta: 3, trustDelta: 2, consequence: 'Fans appreciate your acknowledgement of their support.' },
      confident: { reputationDelta: 5, trustDelta: 0, consequence: 'Your promise to deliver energises the supporters.' },
      controversial: { reputationDelta: -3, trustDelta: -3, consequence: 'Your response alienates sections of the fanbase.' },
    },
    29: {
      humble: { reputationDelta: 1, trustDelta: 4, consequence: 'The coaching staff welcomes your calm approach to pressure.' },
      confident: { reputationDelta: 4, trustDelta: 1, consequence: 'Your confidence gives the club a positive headline.' },
      controversial: { reputationDelta: 4, trustDelta: -7, consequence: 'Your comments create unwanted tension before crucial fixtures.' },
    },
    34: {
      humble: { reputationDelta: 2, trustDelta: 4, consequence: 'Your commitment to collective success earns respect.' },
      confident: { reputationDelta: 4, trustDelta: 0, consequence: 'Your individual ambitions become a talking point.' },
      controversial: { reputationDelta: 5, trustDelta: -5, consequence: 'Your focus on personal glory divides opinion.' },
    },
  }
  const resolved = variants[week]?.[choice] ?? outcome
  return { ...resolved, history: { id: moment.id, choice, headline: moment.headline, consequence: resolved.consequence } }
}
