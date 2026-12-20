import { pressMomentForSeason } from '../engine/proPress'
import { useEffect, useState } from 'react'
import { useCareerStore } from '../store/careerStore'
import { proFixture, PRO_CAREER_DESTINATIONS } from '../engine/proCareer'
import { playerForMatch } from '../engine/selection'
import type { HubTab } from '../components/navItems'
import WeeklyHub from './WeeklyHub'
import MatchDayScreen from './MatchDayScreen'
import MatchScreen from './MatchScreen'
import MatchSummary from './MatchSummary'
import { sfx } from '../engine/audio'
import { pendingProCup, cupLabel } from '../engine/proIntegration'
import { generateTeam, teamOverall } from '../engine/teams'
import { proCompetitionName } from '../engine/proTournaments'
import { getNation } from '../engine/nations'
import { calibrateSeniorTeam, seniorNationalTeamRating } from '../engine/proRatings'
import { proMatchDay, proTrainingAvailable, proCalendarLabel } from '../engine/proWeeklySchedule'
import TrainingScreen from './TrainingScreen'
import AllocationScreen from '../components/AllocationScreen'
import type { TrainingOutcome } from '../engine/training'
import type { AttributeKey } from '../engine/xp'
import ProSeasonCeremony from './ProSeasonCeremony'
import ProMilestoneScreen from './ProMilestoneScreen'
import { nextProMilestone } from '../engine/proMilestones'
import { showSeasonInterstitial } from '../engine/ads'
import { professionalSeasonWeeks } from '../engine/proCareer'

type MatchBall = { id:string; opponent:string; club:string; competition:string; season:number; week:number; goals:number; score:string }
function readBalls(id:string):MatchBall[] {
  try { const value=JSON.parse(localStorage.getItem('ks-match-balls:'+id)??'[]'); return Array.isArray(value)?value:[] } catch { return [] }
}
function saveBall(id:string, ball:MatchBall) {
  const balls=readBalls(id)
  if(balls.some(item=>item.id===ball.id))return
  try { localStorage.setItem('ks-match-balls:'+id,JSON.stringify([...balls,ball])) } catch(error) { console.warn('Unable to save match ball',error) }
}
type ManagerMessage = { id:string; subject:string; body:string; season:number; week:number }
function readManagerMessages(id:string):ManagerMessage[] {
  try { const data=JSON.parse(localStorage.getItem('ks-manager-mail:'+id)??'[]');return Array.isArray(data)?data:[] } catch { return [] }
}
function saveManagerMessage(id:string,message:ManagerMessage) {
  const messages=readManagerMessages(id)
  if(messages.some(m=>m.id===message.id))return
  try { localStorage.setItem('ks-manager-mail:'+id,JSON.stringify([message,...messages].slice(0,100))) } catch(error) { console.warn('Unable to save manager message',error) }
}
function awardRanking(records:import('../engine/matchLedger').MatchRecord[]){
  const totals=new Map<string,{id:string;name:string;games:number;rating:number;goals:number;assists:number}>()
  for(const match of records)for(const line of match.lines){
    if(line.minutes<=0)continue
    const row=totals.get(line.playerId)??{id:line.playerId,name:line.name,games:0,rating:0,goals:0,assists:0}
    row.games++;row.rating+=line.rating;row.goals+=line.goals;row.assists+=line.assists;totals.set(row.id,row)
  }
  return [...totals.values()].filter(row=>row.games>=2).map(row=>({...row,average:row.rating/row.games,score:row.rating/row.games+Math.min(.6,(row.goals+row.assists*.6)/row.games*.2)})).sort((a,b)=>b.score-a.score||b.games-a.games||a.id.localeCompare(b.id))
}
type Result = Parameters<NonNullable<React.ComponentProps<typeof MatchScreen>['onComplete']>>[0]

export default function ProCareer({ onExitToMenu }: { onExitToMenu: () => void }) {
  const player = useCareerStore(s => s.player)
  const advance = useCareerStore(s => s.advanceProCareer)
  const complete = useCareerStore(s => s.completeProMatch)
  const sitOutProMatch = useCareerStore(s => s.sitOutProMatch)
  const completeCup = useCareerStore(s => s.completeProCupMatch)
  const completeNational = useCareerStore(s => s.completeSeniorNationalMatch)
  const completeTraining = useCareerStore(s => s.completeProTraining)
  const completePreseason = useCareerStore(s=>s.completeProPreseasonFriendly)
  const acknowledgeCeremony = useCareerStore(s => s.acknowledgeProSeasonCeremony)
  const acknowledgeMilestone = useCareerStore(s => s.acknowledgeProMilestone)
  const answerPress = useCareerStore(s => s.answerProPress)
  const spendXp = useCareerStore(s => s.spendAttributeXp)
  const ensureLivingWorld = useCareerStore(s => s.ensureLivingWorld)
  const [tab, setTab] = useState<HubTab>('home')
  const [mode, setMode] = useState<'hub' | 'matchday' | 'match' | 'summary' | 'training' | 'xp'>('hub')
  const [trainingReward, setTrainingReward] = useState<{xp:number;attrs:AttributeKey[]}|null>(null)
  const [autoResolve, setAutoResolve] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [lastPerformance, setLastPerformance] = useState<Result | null>(null)
  useEffect(() => { ensureLivingWorld() }, [ensureLivingWorld])
  const activePro = player?.proCareer
  const seasonLength = activePro ? professionalSeasonWeeks(activePro) : 44
  const atMidseasonBreak = !!activePro && activePro.week === Math.floor(seasonLength / 2) + 1
  const atEndseasonBreak = !!activePro && activePro.season > 1 && activePro.week === 1 &&
    activePro.preseasonIntroducedSeason === activePro.season
  useEffect(() => {
    if (!player || !activePro || mode !== 'hub' || (activePro.day ?? 0) !== 0 ||
        (!atMidseasonBreak && !atEndseasonBreak)) return
    const season = atEndseasonBreak ? activePro.season - 1 : activePro.season
    const breakPoint = atEndseasonBreak ? 'end' as const : 'mid' as const
    const timer = window.setTimeout(() => { void showSeasonInterstitial(player.id, season, breakPoint) }, 900)
    return () => window.clearTimeout(timer)
  }, [player?.id, activePro?.season, activePro?.week, activePro?.day, mode, atMidseasonBreak, atEndseasonBreak])
  useEffect(()=>{
    if(!player||!activePro)return
    const notice=player.injury ? {subject:'Recovery first',body:'Focus on rehabilitation. We need you fully fit before you return.'} : (player.suspensionMatches??0)>0 ? {subject:'Disciplinary reminder',body:'Use this suspension to reset. We expect better discipline when you return.'} : player.fitness.stamina<30 ? {subject:'Manage your workload',body:'Your energy is low. Prioritise recovery before the next fixture.'} : null
    if(notice)saveManagerMessage(player.id,{...notice,id:[activePro.season,activePro.week,notice.subject].join(':'),season:activePro.season,week:activePro.week})
  },[player?.id,player?.injury,player?.suspensionMatches,player?.fitness.stamina,activePro?.season,activePro?.week])
  if (!player?.proCareer) return null
  const pro = player.proCareer
  const world = pro.world
  const leagueRecords=[...(world.matchHistory??[]),...(world.divisions[1].matchRecords??[])].filter(m=>m.competitionId==='proLeague')
  const uniqueRecords=[...new Map(leagueRecords.map(m=>[m.season+':'+m.id,m])).values()]
  const periods=[...new Set(uniqueRecords.map(m=>m.season+':'+Math.floor((m.week-1)/4)))].map(key=>{
    const [season,period]=key.split(':').map(Number)
    const ranking=awardRanking(uniqueRecords.filter(m=>m.season===season&&Math.floor((m.week-1)/4)===period))
    return {key,season,period,ranking}
  }).filter(p=>p.ranking.length>=2&&(p.season<pro.season||p.season===pro.season&&p.period<Math.floor((pro.week-1)/4))).sort((a,b)=>b.season-a.season||b.period-a.period)
  const awards=periods.filter(p=>p.ranking[0]?.id===player.id)
  const currentRanking=awardRanking(uniqueRecords.filter(m=>m.season===pro.season))
  const ownRank=currentRanking.findIndex(p=>p.id===player.id)
  const rival=ownRank>=0?currentRanking[ownRank===0?1:ownRank-1]:undefined
  const division = world.divisions[1]
  const team = division.teams.find(t => t.id === world.playerTeamId)!
  const national = pro.international?.pending
  const cup = national ? null : pro.freeAgentSinceWeek === undefined ? pendingProCup(pro) : null
  const preseason = !national && !cup && (pro.week===2 || pro.week===3) && !(pro.preseasonPlayedWeeks??[]).includes(pro.week)
  const warmupOpponent=preseason ? division.teams.filter(club=>club.id!==team.id)[(pro.week-2)%Math.max(1,division.teams.length-1)] : undefined
  const fixture = national ? undefined : proFixture(pro)
  const home = national ? national.home : cup ? cup.homeId === pro.clubWorldIds?.[world.playerTeamId] : preseason ? pro.week===2 : fixture?.homeTeamId === world.playerTeamId
  const cupOpponentId = cup ? home ? cup.awayId : cup.homeId : null
  const cupClub = cupOpponentId ? pro.backgroundWorld?.clubs[cupOpponentId] : null
  const nationalOpponent = national ? getNation(national.opponentId) : null
  const opponent = nationalOpponent ? { ...calibrateSeniorTeam(generateTeam(nationalOpponent.strength),seniorNationalTeamRating(nationalOpponent.id)),
    id: nationalOpponent.id, name: nationalOpponent.name, short: nationalOpponent.short } : cupClub ? { ...calibrateSeniorTeam(generateTeam(Math.max(3, Math.min(8, Math.round(cupClub.reputation / 12)))),cupClub.reputation),
    id: cupClub.id, name: cupClub.name, short: cupClub.name.split(' ').map(word => word[0]).join('').slice(0, 3).toUpperCase() }
    : warmupOpponent ?? division.teams.find(t => t.id === (home ? fixture?.awayTeamId : fixture?.homeTeamId))
  const matchReady = !!opponent && (!!national || (pro.freeAgentSinceWeek === undefined && (!!preseason || !!cup || (!!fixture && pro.resolvedWeek !== pro.week))))
  const destination = PRO_CAREER_DESTINATIONS.find(item => item.id === (pro.associationId ?? 'eng'))
  const internationalLabel = ({ qualifier: 'Championship Qualifier', 'finals-group': 'Championship Finals · Group Stage', continental: 'Regional Nations Series', semifinal: 'Championship Semifinal', final: 'International Championship Final', 'third-place': 'Championship Third Place', friendly: 'International Friendly' } as Record<string,string>)[national?.competition ?? 'friendly']
  const label = preseason ? 'PRESEASON FRIENDLY · TRAINING CAMP' : national ? `${getNation(national.nationId).name} · ${internationalLabel}` : cup ? cupLabel(cup) : pro.activeCompetitionId
    ? proCompetitionName(pro.activeCompetitionId) : `${destination?.name ?? 'Professional'} Premier Division`
  // WeeklyHub's familiar frame owns the six destinations; professional content
  // replaces only the inner panels. The school calendar is never advanced here.
  const calendar = { currentWeek: { weekNumber: pro.week, seasonYear: pro.season, events: [] }, history: [] } as NonNullable<ReturnType<typeof useCareerStore.getState>['calendar']>
  const selected = { ...playerForMatch(player, 'proLeague'), matchOpponentOverall: opponent ? teamOverall(opponent) : undefined }
  const nationalTeam = national ? { ...calibrateSeniorTeam(generateTeam(getNation(national.nationId).strength),seniorNationalTeamRating(national.nationId)),
    id: national.nationId, name: getNation(national.nationId).name, short: getNation(national.nationId).short } : team
  const activeTeam = national ? nationalTeam : team
  const kind = national ? 'international' as const : cup ? (/final/i.test(cup.id) ? 'final' as const : /champions|europa|continental|conference/i.test(cup.competitionId) ? 'europe' as const : 'domestic-cup' as const) : 'league' as const
  const matchDate = cup?.kickoffDate ??
    (fixture ? pro.backgroundWorld?.fixtures[fixture.id]?.kickoffDate : undefined)
  const matchDay = proMatchDay(pro,kind,matchDate)
  const day = pro.day ?? 0
  const canTrain = proTrainingAvailable(day,matchReady ? matchDay : 6) &&
    !(pro.trainedDays??[]).includes(day) && !player.injury?.weeksRemaining && player.fitness.stamina>=12
  const beginTraining=()=>{if(canTrain)setMode('training')}
  const sitOut=()=>{
    if(preseason)completePreseason(6,player.fitness.stamina,0,0)
    else if(fixture && !national && !cup)sitOutProMatch()
    else if(cup || national)advance()
    setMode('hub')
  }
  const pressMoment = pressMomentForSeason(pro.season, pro.week, team.name, pro.seasonLeagueGoals ?? 0)
  const unansweredPress = pressMoment && !pro.pressHistory?.some(item => item.id === pressMoment.id)
  const milestone=nextProMilestone(pro,cup)
  if(milestone?.kind==='ceremony' && mode==='hub')return <ProMilestoneScreen
    event={milestone} playerName={player.name}
    onContinue={()=>acknowledgeMilestone(milestone.id)}/>
  if(pro.week===1 && (pro.day??0)===0 && pro.preseasonIntroducedSeason!==pro.season)
    return <ProSeasonCeremony pro={pro} clubName={team.name} kind="preseason"
      onContinue={()=>acknowledgeCeremony('preseason')}/>
  if(pro.week===4 && (pro.day??0)===0 && pro.leagueIntroducedSeason!==pro.season)
    return <ProSeasonCeremony pro={pro} clubName={team.name} kind="kickoff"
      onContinue={()=>acknowledgeCeremony('kickoff')}/>

  if(milestone && mode==='hub') return <ProMilestoneScreen event={milestone} playerName={player.name}
    onContinue={()=>acknowledgeMilestone(milestone.id)}/>

  if (unansweredPress && mode === 'hub') return <main className="min-h-screen bg-[#080d09] text-ks-ink px-5 py-8">
    <div className="max-w-md mx-auto">
      <p className="text-ks-gold font-display text-xs">KICKOFF STAR · PRESS ROOM</p>
      <section className="mt-8 rounded-3xl border border-ks-gold/30 bg-[#172418] p-6">
        <h1 className="font-display text-3xl">{pressMoment.headline}</h1>
        <p className="text-ks-muted text-sm mt-4">{pressMoment.context}</p>
        <p className="mt-5">{pressMoment.question}</p>
      </section>
      <div className="mt-6 space-y-3">
        <button className="w-full rounded-xl border border-ks-border p-4" onClick={() => answerPress('humble')}>Respect the team</button>
        <button className="w-full rounded-xl border border-ks-gold/40 p-4" onClick={() => answerPress('confident')}>Show ambition</button>
        <button className="w-full rounded-xl border border-ks-border p-4" onClick={() => answerPress('controversial')}>Make headlines</button>
      </div>
    </div>
  </main>
  if(mode==='training') return <TrainingScreen player={player} onComplete={(outcome:TrainingOutcome,spent,injury,xp,attrs)=>{
    completeTraining(outcome,spent,injury)
    setTrainingReward({xp,attrs})
    setMode('xp')
  }}/>
  if(mode==='xp' && trainingReward) return <AllocationScreen
    title="professional training complete" subtitle="spend XP on the skills you trained"
    totalXp={trainingReward.xp} attrs={trainingReward.attrs}
    values={player.attributes.values as Record<string,number>} potential={player.potential}
    onSpend={(attr,amount)=>spendXp(attr,amount)} onDone={()=>{setTrainingReward(null);setMode('hub')}}/>
  if (mode === 'matchday' && matchReady && opponent) return <MatchDayScreen player={selected} playerTeam={activeTeam} opponent={opponent} isHome={home} competitionId={national ? 'seniorInternational' : cup?.competitionId ?? 'proLeague'} competitionLabel={label} matchKey={`${player.id}:${pro.season}:${pro.week}:${national?.id ?? cup?.id ?? fixture?.id ?? 'preseason'}`} onSitOut={sitOut} onKickOff={() => { sfx.whistle(); setMode('match') }} />
  if (mode === 'match' && matchReady && opponent) return <MatchScreen player={selected} playerTeam={activeTeam} opponent={opponent} playerIsHome={home} autoResolve={autoResolve} onToggleAutoResolve={() => setAutoResolve(v => !v)} onComplete={r => { setResult(r); setMode('summary') }} />
  if (mode === 'summary' && result && matchReady && opponent) return <MatchSummary homeTeamName={home?activeTeam.name:opponent.name} awayTeamName={home?opponent.name:activeTeam.name} homeGoals={home?result.playerScore:result.opponentScore} awayGoals={home?result.opponentScore:result.playerScore} rating={result.rating} goals={result.goals} assists={result.assists} won={result.won} drew={result.drew} injury={result.injury} wasSubbed={result.wasSubbed} redCarded={result.redCarded} playerStats={result.playerStats} ratingBreakdown={result.ratingBreakdown} minutesPlayed={result.minutesPlayed} yellowCards={result.yellowCards} onDone={() => {
    const outcome = { opponent, home, scored: result.playerScore, conceded: result.opponentScore, goals: result.goals, assists: result.assists, rating: result.rating, energy: result.finalMatchStamina, minutes: result.minutesPlayed, yellowCards: result.yellowCards, redCarded: result.redCarded, injury: result.injury }
    if (preseason) completePreseason(outcome.rating,outcome.energy,outcome.goals,outcome.assists)
    else if (national) completeNational({scored:outcome.scored, conceded:outcome.conceded, goals:outcome.goals,
      assists:outcome.assists, rating:outcome.rating, minutes:outcome.minutes, energy:outcome.energy})
    else if (cup) completeCup(cup.id, outcome)
    else complete(outcome)
    if(!preseason && result.goals>=3) saveBall(player.id,{id:[pro.season,pro.week,national?.id??cup?.id??fixture?.id??'league'].join(':'),opponent:opponent.name,club:activeTeam.name,competition:label,season:pro.season,week:pro.week,goals:result.goals,score:result.playerScore+'–'+result.opponentScore})
    if(!national&&!preseason&&result.minutesPlayed>0){
      const feedback=result.goals>=3?{subject:'A match to remember',body:'Three or more goals in one match. Outstanding work.'}:result.rating>=8?{subject:'Excellent performance',body:'You set the standard today. Keep delivering performances like that.'}:result.rating<6?{subject:'Room for improvement',body:'That performance was below expectations. Work on your game before the next fixture.'}:result.redCarded?{subject:'Discipline matters',body:'Your dismissal hurt the team. We need you to stay composed.'}:null
      if(feedback)saveManagerMessage(player.id,{...feedback,id:[pro.season,pro.week,cup?.id??fixture?.id??'league','feedback'].join(':'),season:pro.season,week:pro.week})
    }
    setLastPerformance(result); setResult(null); setMode('hub')
  }} />
  return <div className="relative pb-36">
    <WeeklyHub tab={tab} onTabChange={setTab} onOpenOffers={() => setTab('club')} onExitToMenu={onExitToMenu} league={world} academyLeague={null} playerTeam={team} playerDivision={division} proCalendar={calendar} onProTrain={beginTraining} proMatchKind={kind} proMatchOpponent={opponent?.name} proMatchDate={matchDate} />
    {tab === 'home' && <section className="v6-career-brief mx-auto max-w-md px-4 py-3" aria-label="Professional career briefing">
      <div className="rounded-2xl border border-ks-gold/30 bg-[#101710] p-4">
        <p className="text-[10px] tracking-widest text-ks-gold font-display">CAREER BRIEF · SEASON {pro.season} / WEEK {pro.week}</p>
        <h2 className="font-display text-xl mt-1">{team.name}</h2>
        <p className="text-sm text-ks-ink mt-2">{matchReady && opponent ? `${home ? 'Home' : 'Away'} fixture · ${opponent.name}` : 'Prepare for your next opportunity'}</p>
        <p className="text-xs text-ks-muted mt-2">{player.injury ? 'Recovery is your priority.' : (player.suspensionMatches ?? 0) > 0 ? 'Suspended — prepare for your return.' : player.fitness.stamina < 30 ? 'Low energy — prioritise recovery.' : canTrain ? 'Training available today.' : 'Stay ready for the next fixture.'}</p>
        {lastPerformance && <div className="grid grid-cols-3 gap-2 mt-4 text-center">
          {[['LAST RATING',lastPerformance.rating.toFixed(1)],['GOALS',lastPerformance.goals],['ASSISTS',lastPerformance.assists]].map(([label,value])=><div key={label} className="rounded-lg bg-black/40 p-2"><small className="block text-[9px] text-ks-muted">{label}</small><strong className="text-ks-gold font-display text-lg">{value}</strong></div>)}
        </div>}
      </div>
      <details className="mt-3 rounded-xl border border-ks-border bg-[#101710] p-4">
        <summary className="font-display text-ks-gold">MATCH BALL COLLECTION · {readBalls(player.id).length}</summary>
        {readBalls(player.id).length===0?<p className="mt-2 text-xs text-ks-muted">Score a competitive hat-trick to earn your first match ball.</p>:readBalls(player.id).map(ball=><div key={ball.id} className="mt-3 border-t border-ks-border pt-3"><strong>⚽ {ball.goals} goals vs {ball.opponent}</strong><p className="text-xs text-ks-muted">{ball.club} · {ball.score} · Season {ball.season}, week {ball.week} · {ball.competition}</p></div>)}
      </details>
      <details className="mt-3 rounded-xl border border-ks-border bg-[#101710] p-4">
        <summary className="font-display text-ks-gold">MANAGER INBOX · {readManagerMessages(player.id).length}</summary>
        {readManagerMessages(player.id).length===0?<p className="mt-2 text-xs text-ks-muted">Your manager will contact you as your career develops.</p>:readManagerMessages(player.id).map(message=><article key={message.id} className="mt-3 border-t border-ks-border pt-3"><strong>{message.subject}</strong><p className="text-xs text-ks-muted">Season {message.season} · Week {message.week}</p><p className="mt-1 text-sm">{message.body}</p></article>)}
      </details>
      <details className="mt-3 rounded-xl border border-ks-border bg-[#101710] p-4">
        <summary className="font-display text-ks-gold">PLAYER OF THE MONTH · {awards.length} WON</summary>
        <p className="mt-2 text-xs text-ks-muted">Four-week league awards based on match ratings, goals and assists. At least two appearances required.</p>
        {periods.slice(0,12).map(p=><article key={p.key} className="mt-3 border-t border-ks-border pt-3"><strong>{p.ranking[0].name} · Season {p.season}, period {p.period+1}</strong>{p.ranking.slice(0,3).map((row,i)=><p key={row.id} className="text-sm">{i+1}. {row.name} · {row.average.toFixed(1)} rating · {row.goals} G / {row.assists} A</p>)}</article>)}
      </details>
      <details className="mt-3 rounded-xl border border-ks-border bg-[#101710] p-4">
        <summary className="font-display text-ks-gold">PERSONAL RIVAL WATCH</summary>
        {rival&&ownRank>=0?<div className="mt-3"><strong>{rival.name}</strong><p className="text-xs text-ks-muted">Closest competitor above you in the season performance ranking, or runner-up if you lead.</p><div className="grid grid-cols-2 gap-2 mt-3">{[currentRanking[ownRank],rival].map(row=><div key={row.id} className="rounded-lg bg-black/40 p-3"><strong>{row.name}</strong><p>{row.goals} goals · {row.assists} assists</p><p>{row.average.toFixed(1)} rating · {row.games} apps</p></div>)}</div></div>:<p className="mt-2 text-xs text-ks-muted">Complete two league appearances to enter the rivalry rankings.</p>}
      </details>
    </section>}
    <div className="career-continue fixed right-3 z-20 w-[min(76vw,290px)] pointer-events-none" style={{ bottom: 'calc(var(--safe-bottom) + 5.2rem)' }}>
      <button className="pointer-events-auto w-full truncate bg-gradient-to-r from-[#d4af37] to-[#f2d979] text-[#15170e] font-display tracking-wide rounded-full border border-[#fff2aa]/50 px-3 py-3 text-[11px] shadow-[0_6px_25px_rgba(0,0,0,.7)] active:scale-[.98] transition-transform" onClick={() => matchReady && day === matchDay ? (!player.injury && !(player.suspensionMatches ?? 0) && player.fitness.stamina >= 30 ? setMode('matchday') : sitOut()) : canTrain ? setMode('training') : advance()}>
        {matchReady && day===matchDay
          ? national ? `INTERNATIONAL · ${getNation(national.opponentId).name} →`
            : player.injury || (player.suspensionMatches??0)>0 || player.fitness.stamina<30 ? 'UNAVAILABLE · SIMULATE MATCH →' : `MATCHDAY · ${opponent?.name??'OPPONENT'} →`
          : canTrain ? `TRAIN · ${proCalendarLabel(pro)} →` : `ADVANCE DAY · ${day<6?proCalendarLabel(pro,day+1):'NEXT WEEK'} →`}

      </button>
    </div>
  </div>
}
