import assert from 'node:assert/strict'
import { createProManager, reviewManagerMatch, type ProManagerState } from '../src/engine/proManager'

const first = createProManager('Johannesburg United', 'rsa')
assert.deepEqual(first, createProManager('Johannesburg United', 'rsa'), 'Manager generation must be deterministic')
assert.equal(first.trust, 52)
assert.equal(first.matchesReviewed, 0)
assert.ok(first.name.length > 3)

const review = (manager: ProManagerState, input: Parameters<typeof reviewManagerMatch>[1]) =>
  reviewManagerMatch(manager, input)!

const strong = { rating: 8.2, minutes: 90, yellowCards: 0, redCarded: false, goals: 1, assists: 1, week: 12 }
const positive = review(first, strong)
assert.ok(positive.trust > first.trust, 'Strong performance should build manager trust')
assert.equal(positive.matchesReviewed, 1)
assert.equal(positive.recentReviews.length, 1)

const disciplinarian = { ...first, style: 'disciplinarian' as const }
const relaxed = { ...first, style: 'man-manager' as const }
const dismissal = { rating: 6, minutes: 90, yellowCards: 1, redCarded: true, goals: 0, assists: 0, week: 13 }
assert.ok(review(disciplinarian, dismissal).trust < review(relaxed, dismissal).trust,
  'Disciplinarian must react more strongly to poor discipline')

const developer = { ...first, style: 'developer' as const }
const cameo = { rating: 5.5, minutes: 12, yellowCards: 0, redCarded: false, goals: 0, assists: 0, week: 14 }
assert.ok(review(developer, cameo).trust >= developer.trust,
  'Developer manager should not punish a short development appearance')

let history = first
for (let week = 1; week <= 20; week++) {
  history = review(history, { ...strong, week })
}
assert.equal(history.recentReviews.length, 12, 'Manager review history must remain bounded')
assert.equal(history.recentReviews[0].week, 9)
assert.ok(history.trust <= 100 && history.trust >= 0, 'Trust must stay within bounds')

console.log('Professional manager relationship audit passed')
