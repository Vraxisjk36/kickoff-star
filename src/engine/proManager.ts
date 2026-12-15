export type ManagerStyle = 'man-manager' | 'disciplinarian' | 'tactician' | 'developer'

export interface ProManagerState {
  id: string
  name: string
  style: ManagerStyle
  trust: number
  matchesReviewed: number
  recentReviews: { id: string; text: string; trustDelta: number; week: number }[]
}

const FIRST_NAMES = ['Adrian', 'Marcus', 'Daniel', 'Rafael', 'Thomas', 'Victor', 'Samuel', 'Julian']
const LAST_NAMES = ['Mercer', 'Silva', 'Bennett', 'Moreau', 'Costa', 'Meyer', 'Ndlovu', 'Kovacs']
const STYLES: ManagerStyle[] = ['man-manager', 'disciplinarian', 'tactician', 'developer']

function hash(value: string): number {
  let result = 2166136261
  for (let index = 0; index < value.length; index++) result = Math.imul(result ^ value.charCodeAt(index), 16777619)
  return result >>> 0
}

export function createProManager(clubName: string, associationId: string): ProManagerState {
  const seed = hash(`${clubName}:${associationId}:manager`)
  return {
    id: `manager:${seed.toString(36)}`,
    name: `${FIRST_NAMES[seed % FIRST_NAMES.length]} ${LAST_NAMES[(seed >>> 5) % LAST_NAMES.length]}`,
    style: STYLES[(seed >>> 10) % STYLES.length],
    trust: 52,
    matchesReviewed: 0,
    recentReviews: [],
  }
}

export function reviewManagerMatch(
  manager: ProManagerState | undefined,
  input: { rating: number; minutes: number; yellowCards: number; redCarded: boolean; goals: number; assists: number; week: number },
): ProManagerState | undefined {
  if (!manager) return manager
  const { rating, minutes, yellowCards, redCarded, goals, assists, week } = input
  let delta = rating >= 8 ? 5 : rating >= 7 ? 3 : rating >= 6 ? 1 : rating >= 5 ? -2 : -4
  if (minutes < 20) delta = Math.min(1, delta)
  if (goals + assists >= 2) delta += 2
  if (yellowCards > 0) delta -= manager.style === 'disciplinarian' ? 3 : 1
  if (redCarded) delta -= manager.style === 'disciplinarian' ? 12 : 9
  if (manager.style === 'tactician') delta += rating >= 7.5 ? 1 : rating < 6 ? -1 : 0
  if (manager.style === 'developer' && minutes < 20) delta = Math.max(0, delta)
  if (manager.style === 'man-manager' && goals + assists > 0) delta += 1
  const trust = Math.max(0, Math.min(100, manager.trust + delta))
  const text = redCarded
    ? manager.style === 'disciplinarian' ? 'The manager warned that discipline is non-negotiable.' : 'The manager was unhappy with your dismissal.'
    : manager.style === 'developer' && minutes < 20 ? 'The manager wants to help you develop and promised another opportunity.'
    : manager.style === 'tactician' && rating >= 7.5 ? 'The manager praised how well you executed the game plan.'
    : manager.style === 'man-manager' && goals + assists > 0 ? 'The manager praised your contribution and confidence.'
    : rating >= 8 ? 'The manager praised your match-winning contribution.'
    : rating >= 7 ? 'The manager was pleased with your performance.'
    : rating < 5 ? 'The manager expects a response after that display.'
    : minutes < 20 ? 'The manager wants to see more before trusting you with a bigger role.'
    : 'The manager acknowledged a steady performance.'
  const id = `${manager.id}:${week}:${manager.matchesReviewed}`
  return { ...manager, trust, matchesReviewed: manager.matchesReviewed + 1,
    recentReviews: [...manager.recentReviews, { id, text, trustDelta: delta, week }].slice(-12) }
}
