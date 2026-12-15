/** Persistent teammate bonds and dressing-room mood for a professional career.
 * Built from the club's existing notable-player roster; no duplicate squad system.
 */
import type { NotablePlayer } from './teams'

export interface TeammateBond {
  name: string
  position: NotablePlayer['position']
  chemistry: number
  appearancesTogether: number
  lastReaction: string
}
export interface DressingRoomState {
  clubId: string
  mood: number
  teammates: Record<string, TeammateBond>
  recentEvents: { id: string; text: string; week: number }[]
}

const clamp = (n:number) => Math.max(0, Math.min(100, Math.round(n)))

export function createDressingRoom(clubId:string, roster:NotablePlayer[]):DressingRoomState {
  const teammates:Record<string,TeammateBond> = {}
  for (const player of roster) {
    teammates[player.name] = { name:player.name, position:player.position, chemistry:50,
      appearancesTogether:0, lastReaction:'You are still getting to know each other.' }
  }
  return { clubId, mood:55, teammates, recentEvents:[] }
}

export function recordDressingRoomMatch(
  state:DressingRoomState|undefined,
  input:{clubId:string;roster:NotablePlayer[];matchId:string;week:number;won:boolean;drew:boolean;rating:number;goals:number;assists:number;minutes:number}
):DressingRoomState {
  const base = state?.clubId === input.clubId ? state : createDressingRoom(input.clubId,input.roster)
  const positive = input.won ? 3 : input.drew ? 1 : -2
  const performance = input.rating >= 8 ? 2 : input.rating < 5.5 ? -2 : 0
  const contribution = input.goals + input.assists > 0 ? 2 : 0
  const played = input.minutes > 0
  const teammates = Object.fromEntries(Object.entries(base.teammates).map(([key,bond]) => {
    if (!played) return [key,bond]
    const delta = positive + performance + contribution
    const reaction = delta >= 5 ? 'The dressing room noticed your performance.' :
      delta >= 2 ? 'A teammate appreciates your contribution.' :
      delta <= -3 ? 'There is frustration after the result.' : 'A quiet week between teammates.'
    return [key,{...bond, chemistry:clamp(bond.chemistry+delta), appearancesTogether:bond.appearancesTogether+1,lastReaction:reaction}]
  }))
  const moodDelta = positive + performance + (input.goals+input.assists>0?1:0)
  const eventText = input.won ? 'A win lifted the dressing-room mood.' : input.drew ? 'The squad shared a hard-earned point.' : 'The defeat left the squad frustrated.'
  return {clubId:input.clubId,mood:clamp(base.mood+moodDelta),teammates,
    recentEvents:[...base.recentEvents,{id:input.matchId,text:eventText,week:input.week}].slice(-8)}
}

export function dressingRoomSummary(state:DressingRoomState|undefined):{average:number;best:TeammateBond|null;strained:TeammateBond|null} {
  const bonds=Object.values(state?.teammates??{})
  if(!bonds.length)return {average:50,best:null,strained:null}
  const sorted=[...bonds].sort((a,b)=>b.chemistry-a.chemistry)
  return {average:Math.round(bonds.reduce((sum,b)=>sum+b.chemistry,0)/bonds.length),
    best:sorted[0],strained:sorted[sorted.length-1].chemistry<45?sorted[sorted.length-1]:null}
}
