import assert from 'node:assert/strict'
import { createDressingRoom, recordDressingRoomMatch, dressingRoomSummary } from '../src/engine/proDressingRoom'

const roster = [
  { name:'Alex Stone', position:'GK' as const, seasonGoals:0 },
  { name:'Milan Costa', position:'CB' as const, seasonGoals:0 },
  { name:'Noah Reed', position:'CM' as const, seasonGoals:0 },
  { name:'Luca Silva', position:'ST' as const, seasonGoals:0 },
]
const initial = createDressingRoom('club-1', roster)
assert.equal(dressingRoomSummary(initial).average, 50)
const win = recordDressingRoomMatch(initial, { clubId:'club-1', roster, matchId:'m1', week:4, won:true, drew:false, rating:8.4, goals:1, assists:1, minutes:90 })
assert.ok(dressingRoomSummary(win).average > 50)
assert.equal(win.teammates['Alex Stone'].appearancesTogether, 1)
const loss = recordDressingRoomMatch(win, { clubId:'club-1', roster, matchId:'m2', week:5, won:false, drew:false, rating:4.8, goals:0, assists:0, minutes:90 })
assert.ok(dressingRoomSummary(loss).average < dressingRoomSummary(win).average)
assert.equal(recordDressingRoomMatch(loss, { clubId:'club-1', roster, matchId:'m2', week:5, won:false, drew:false, rating:4.8, goals:0, assists:0, minutes:90 }), loss)
assert.equal(recordDressingRoomMatch(loss, { clubId:'club-2', roster, matchId:'m3', week:6, won:true, drew:false, rating:8, goals:1, assists:0, minutes:90 }).clubId, 'club-2')
console.log('Professional dressing-room audit passed')
