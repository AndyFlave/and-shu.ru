import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const root = new URL('../games/meh-na-meh/bots/', import.meta.url)
const context = createContext()
for (const source of ['controller.js', 'tournament.js']) {
  runInContext(readFileSync(new URL(source, source === 'controller.js' ? new URL('../public/games/meh-na-meh/bots/', import.meta.url) : root), 'utf8'), context, { filename: source })
}
const createBot = runInContext('createFightingBot', context)
const decide = runInContext('decideFightingBot', context)
const tournament = runInContext('doubleElimination', context)
const longTournament = runInContext('tripleElimination', context)
const copy = value => JSON.parse(JSON.stringify(value))
const scene = { ready: true, canGuard: true, gap: 236, room: 180, time: 1, remaining: 70, hp: 100, rivalHp: 100,
  energy: 75, preferredMax: 150, options: [], damageMultiplier: 1, assistDamage: {}, attacks: {} }

test('a bot runs to close free space, walks when short on energy and retreats from crowding', () => {
  const bot = createBot('neutral', () => .5)
  assert.deepEqual(copy(decide(bot, scene)), { walk: 1, run: true })
  assert.deepEqual(copy(decide(bot, { ...scene, energy: 25 })), { walk: 1, run: false })
  assert.deepEqual(copy(decide(bot, { ...scene, gap: 74 })), { walk: -1 })
})

test('a bot responds to the wet anchor telegraph with a run or a directional jump', () => {
  const bot=createBot('neutral',()=>.5)
  const token={}
  const threat={token,run:true,jump:'back'}
  decide(bot,{...scene,wetAnchorEscape:threat})
  assert.deepEqual(copy(decide(bot,{...scene,time:1.3,wetAnchorEscape:threat})), {walk:1,run:true,cancel:true})
  assert.deepEqual(copy(decide(bot,{...scene,time:1.4,wetAnchorEscape:{...threat,run:false}})),
    {keys:['back','up'],spacing:0,cancel:true})
  assert.deepEqual(copy(decide(bot,{...scene,time:1.5,wetAnchored:true})), {walk:1,run:false})
})

test('a bot favors a ranged follow-up that fits the wet anchor window', () => {
  const fresh=()=>createBot('neutral',()=>.5)
  const view={...scene,gap:270,rivalRecovery:0,rivalStun:0,rivalApproaching:true}
  const shot={id:'spit',family:'special',min:190,max:450,anchorFollowUp:true,damage:13,value:5,ranged:true,
    startup:.27,travelTime:.27,recovery:.31,input:{keys:['down','forward','lowKick'],hold:.27}}
  const alternative={...shot,id:'ouroboros',anchorFollowUp:false,value:7,input:{keys:['down','down','highKick']}}
  assert.deepEqual(copy(decide(fresh(),{...view,options:[shot,alternative]})),shot.input)
  assert.deepEqual(copy(decide(fresh(),{...view,options:[{...shot,anchorFollowUp:false},alternative]})),alternative.input)
  assert.deepEqual(copy(decide(fresh(),{...view,options:[{...shot,interruption:{damage:15,lead:.16,closing:true}}]})),
    {walk:1,run:true})
})

test('a space-control fighter can cross in time to keep the corner from closing', () => {
  const bot=createBot('neutral',()=>.5)
  const view={...scene,gap:210,room:102,rivalSide:1,rivalRecovery:.31,rivalStun:0,blockRecovery:0,
    kitingRange:{min:244,max:348},spaceExit:true}
  assert.deepEqual(copy(decide(bot,view)),
    {keys:['forward','up'],spacing:0,cancel:true})
  const punish={id:'highKick',family:'kick',min:0,max:220,contactTime:.14,startup:.12,recovery:.20,
    travelTime:0,value:0,damage:14,input:{keys:['highKick']}}
  assert.deepEqual(copy(decide(createBot('neutral',()=>.5),{...view,blockRecovery:.2,options:[punish]})),punish.input)
})

test('a bot with a spacing toolkit keeps its range and backsteps against an approach', () => {
  const tool = { id: 'summon', spaceTool: true, min: 195, max: 410, startup: .55, travelTime: .25, recovery: .4,
    family: 'special', value: 0, damage: 1, input: { keys: ['down', 'back', 'highPunch'] } }
  const view = { ...scene, gap: 210, preferredMax: 235, spaceRange: 245, options: [tool] }
  const fresh = () => createBot('neutral', () => .5)
  assert.deepEqual(copy(decide(fresh(), view)), {})
  assert.deepEqual(copy(decide(fresh(), { ...view, gap: 167, rivalApproaching: true })), { backstep: true })
  assert.deepEqual(copy(decide(fresh(), { ...view, gap: 325 })), { walk: 1, run: true })
})

test('a charged projectile toolkit retreats to its own range and selects the held shot there', () => {
  const fresh=()=>createBot('neutral',()=>.5)
  const shot={id:'spit', min:242,max:450,spacingCast:true,family:'special',ranged:true,
    startup:.40,recovery:.32,travelTime:.35,damage:13,value:5,input:{keys:['down','forward','lowKick'],hold:.4}}
  const range={...scene,kitingRange:{min:242,max:367},rivalRecovery:0,rivalStun:0,options:[shot]}
  assert.deepEqual(copy(decide(fresh(),{...range,gap:170,rivalApproaching:true})),{backstep:true})
  assert.deepEqual(copy(decide(fresh(),{...range,gap:220})),{walk:-1})
  assert.deepEqual(copy(decide(fresh(),{...range,gap:295})),shot.input)
  assert.deepEqual(copy(decide(fresh(),{...range,gap:340,options:[]})),{walk:1,run:true})
  const jab={id:'jab', family:'hand',contactTime:.12,opener:true,damage:12,startup:.12,recovery:.18,
    min:0,max:180,travelTime:0,value:0,input:{keys:['highPunch']}}
  assert.deepEqual(copy(decide(fresh(),{...range,gap:174,options:[shot,jab]})),jab.input)
})

test('a bot can trade space for a summon and keeps blocking a stream at the correct height', () => {
  const bot=createBot('neutral',()=>.5)
  const summon={ id:'summon',family:'special',safeSummon:true,min:235,max:390,startup:.54,recovery:.4,
    travelTime:.62,damage:13,value:0,input:{keys:['down','down','lowPunch']} }
  assert.deepEqual(copy(decide(bot,{...scene,gap:210,summonRetreat:true})),{walk:-1})
  assert.deepEqual(copy(decide(bot,{...scene,time:1.13,gap:260,options:[summon]})),summon.input)
  assert.notDeepEqual(copy(decide(bot,{...scene,time:1.63,gap:260,options:[summon]})),summon.input)
  const threat={token:{},kind:'summon',level:'low',eta:.25}
  decide(bot,{...scene,time:2,threat})
  const next={...threat,token:{},level:'overhead',eta:.15}
  assert.deepEqual(copy(decide(bot,{...scene,time:2.17,threat:next})),{block:true,down:false,cancel:true})
})

test('bots can punish a downed rival only with an exception allowed by the move', () => {
  const view = { ...scene, gap: 210, rivalDown: true, rivalDodge: true, rivalStun: .40 }
  const move = { id: 'arc', min: 70, max: 265, startup: .10, travelTime: .115, recovery: .3,
    family: 'special', value: 8, damage: 5, input: { keys: ['down', 'forward', 'lowKick'] } }
  const fresh = () => createBot('neutral', () => .5)
  assert.notDeepEqual(copy(decide(fresh(), { ...view, options: [move] })), move.input)
  assert.deepEqual(copy(decide(fresh(), { ...view, options: [{ ...move, hitsProne: true }] })), move.input)
})

test('a visible low attack is blocked after a reaction delay and a throw can trigger a backstep', () => {
  const bot = createBot('neutral', () => .5)
  const low = { ...scene, gap: 90, threat: { token: {}, level: 'low', eta: .12 } }
  assert.deepEqual(copy(decide(bot, low)), { walk: -1 })
  assert.deepEqual(copy(decide(bot, { ...low, time: 1.17 })), { block: true, down: true, cancel: true })
  const grip = { ...scene, time: 2, gap: 74, threat: { token: {}, unblockable: true, eta: .11 } }
  decide(bot, grip)
  assert.deepEqual(copy(decide(bot, { ...grip, time: 2.17 })), { backstep: true, cancel: true })
})

test('a bot covers a crossover before impact and respects the current guard level', () => {
  const bot = createBot('neutral', () => .5)
  const crossing = { ...scene, gap: 52, airCover: true, turning: true }
  assert.deepEqual(copy(decide(bot, crossing)), { block: true, down: false, cancel: true })
  const low = { token: {}, level: 'low', eta: .08 }
  assert.deepEqual(copy(decide(bot, { ...crossing, threat: low })), { block: true, down: true, cancel: true })
  assert.deepEqual(copy(decide(bot, { ...crossing, canGuard: false })), {})
})

test('a bot rotates comparable attacks but still repeats the only move in reach', () => {
  const bot = createBot('neutral', () => .5)
  const move = { family: 'hand', min: 0, max: 140, startup: .12, travelTime: 0, recovery: .15, damage: 20, value: 0 }
  const jab = { ...move, id: 'highPunch', input: { keys: ['highPunch'] } }
  const body = { ...move, id: 'lowPunch', input: { keys: ['lowPunch'] } }
  const view = { ...scene, gap: 120, rivalRecovery: 0, rivalStun: 0, options: [jab, body] }
  assert.deepEqual(copy(decide(bot, view)), jab.input)
  assert.deepEqual(copy(decide(bot, { ...view, time: 1.5 })), body.input)
  assert.deepEqual(copy(decide(bot, { ...view, time: 2, options: [{ ...jab, willWhiff: true }, body] })), body.input)
})

test('a bot uses the predicted contact to answer a block before the rival recovers', () => {
  const bot = createBot('neutral', () => .5)
  bot.nextAction = 1.5
  const move = { family: 'kick', min: 0, max: 115, startup: .13, travelTime: 0, recovery: .2, damage: 12, value: 0 }
  const low = { ...move, id: 'lowKick', contactTime: .15, input: { keys: ['lowKick'] } }
  const late = { ...move, id: 'highKick', contactTime: .39, damage: 23, input: { keys: ['highKick'] } }
  const view = { ...scene, gap: 152, blockRecovery: .3, rivalRecovery: .3, rivalStun: 0 }
  assert.deepEqual(copy(decide(bot, { ...view, options: [late, { ...low, contactTime: null }] })), { walk: 1, run: true })
  assert.deepEqual(copy(decide(bot, { ...view, options: [late, low] })), low.input)
})

test('a bot prefers the safer reply when a long attack can be interrupted', () => {
  const bot = createBot('neutral', () => .5)
  const slow = { id: 'trap', family: 'special', min: 0, max: 200, startup: .35,
    travelTime: .12, recovery: .2, damage: 22, value: 8, input: { keys: ['down','forward','lowPunch'] } }
  const quick = { id: 'poke', family: 'kick', min: 0, max: 150, startup: .13,
    travelTime: 0, recovery: .16, damage: 12, value: 0, input: { keys: ['lowKick'] } }
  const view = { ...scene, gap: 130, rivalRecovery: 0, rivalStun: 0 }
  assert.deepEqual(copy(decide(bot, { ...view, options: [slow, quick] })), slow.input)
  const risky = { ...slow, interruption: { at: .24, lead: .11, damage: 12, closing: true } }
  assert.deepEqual(copy(decide(bot, { ...view, time: 2, options: [risky, quick] })), quick.input)
})

test('an airborne bot keeps its attack until a move can reach the projected pose', () => {
  const bot = createBot('neutral', () => .5)
  const view = { ...scene, ready: false, gap: 105 }
  assert.deepEqual(copy(decide(bot, { ...view, airContact: { highPunch: null, highKick: null } })), {})
  assert.deepEqual(copy(decide(bot, { ...view, airContact: { highPunch: .12, highKick: null } })), { keys: ['highPunch'] })
})

test('a bot lets a visible attack come out instead of starting a slower move', () => {
  const bot = createBot('neutral', () => .5)
  const special = { id: 'rush', family: 'special', min: 0, max: 155, startup: .16, commandTime: .05,
    travelTime: 0, recovery: .15, damage: 24, value: 0, input: { keys: ['back','forward','highPunch'] } }
  const threat = { token: {}, level: 'mid', eta: .21 }
  const view = { ...scene, gap: 120, rivalRecovery: 0, rivalStun: 0, options: [special] }
  assert.deepEqual(copy(decide(bot, { ...view, threat })), {})
  assert.deepEqual(copy(decide(bot, { ...view, time: 1.16, threat: { ...threat, eta: .05 } })),
    { block: true, down: false, cancel: true })
  assert.deepEqual(copy(decide(bot, { ...view, time: 1.33 })), special.input)
})

test('a bot changes attack height after seeing two separate standing blocks', () => {
  const bot = createBot('neutral', () => .5)
  const move = { min: 0, max: 155, startup: .13, travelTime: 0, recovery: .15, value: 0 }
  const kick = { ...move, id: 'highKick', family: 'kick', level: 'mid', damage: 15, input: { keys: ['highKick'] } }
  const sweep = { ...move, id: 'trip', family: 'kick', level: 'low', damage: 10, input: { keys: ['back','lowKick'] } }
  const view = { ...scene, gap: 120, rivalRecovery: 0, rivalStun: 0, options: [kick, sweep] }
  const guarded = { token: {}, blocked: true }
  decide(bot, { ...view, ready: false, strike: guarded })
  decide(bot, { ...view, ready: false, strike: guarded })
  assert.deepEqual(copy(decide(bot, { ...view, time: 1.2 })), kick.input)
  decide(bot, { ...view, time: 1.5, ready: false, strike: { ...guarded, token: {} } })
  assert.deepEqual(copy(decide(bot, { ...view, time: 1.65 })), sweep.input)
})

test('a bot can place a zone over a downed rival and does not use it as an interrupt', () => {
  const bot = createBot('neutral', () => .5)
  const zone = { id: 'cloud', family: 'special', min: 58, max: 170, startup: .29,
    commandTime: .1, travelTime: .27, recovery: .27, damage: 4, value: 25, zoneControl: true,
    input: { keys: ['down','back','lowKick'] } }
  const normal = { ...zone, id: 'poke', family: 'kick', zoneControl: false, value: 60, input: { keys: ['lowKick'] } }
  const view = { ...scene, gap: 120, rivalRecovery: 0, rivalStun: 0,
    rivalDodge: true, rivalDown: true, options: [normal, zone] }
  assert.deepEqual(copy(decide(bot, view)), zone.input)
  assert.deepEqual(copy(decide(bot, { ...view, time: 2, rivalDown: false })), {})
  assert.deepEqual(copy(decide(bot, { ...view, time: 3, threat: { token: {}, level: 'mid', eta: .21 } })), {})
})

test('combo input waits for the hit and selects a route the fighter can afford', () => {
  const bot = createBot('neutral', () => .5)
  const routes = [
    { input: ['highPunch','lowKick','lowPunch'], finish: { damage: 15 } },
    { input: ['highPunch','highKick'], finish: { damage: 12 } }
  ]
  const strike={token:{},depth:1,damage:8,routes,confirmed:false}
  const view={...scene,ready:false,energy:21,strike}
  assert.deepEqual(copy(decide(bot,view)),{})
  strike.confirmed=true
  assert.deepEqual(copy(decide(bot,view)),{keys:['highKick']})
  assert.deepEqual(copy(decide(bot,view)),{})
})

test('a bot jumps in against a crouching guard or over an approaching low attack', () => {
  const bot=createBot('neutral',()=>.5)
  const crouching={...scene,gap:130,rivalGuard:true,rivalCrouch:true}
  assert.deepEqual(copy(decide(bot,crouching)),{keys:['forward','up'],spacing:0})
  const low={...scene,time:3,gap:170,threat:{token:{},level:'low',eta:.24,projectile:true}}
  assert.deepEqual(copy(decide(bot,low)),{keys:['forward','up'],spacing:0})
})

test('a cornered bot crosses first and uses an air strike after changing sides', () => {
  const bot=createBot('neutral',()=>.5)
  const corner={...scene,room:25,gap:170,roomPressure:true,cornerJump:true,rivalSide:1}
  decide(bot,corner)
  assert.deepEqual(copy(decide(bot,{...corner,time:1.26,rivalRecovery:.3})),
    {keys:['forward','up'],spacing:0,cancel:true})
  const inFlight={...corner,time:1.6,ready:false,inFlight:true,airContact:{highKick:.12}}
  assert.deepEqual(copy(decide(bot,inFlight)),{})
  assert.deepEqual(copy(decide(bot,{...inFlight,rivalSide:-1})),{keys:['highKick']})
})

test('a bot leaves a cloud between ticks and guards when a tick is too close to jump', () => {
  const bot=createBot('neutral',()=>.5)
  const cloud={token:{},kind:'cloud',level:'low',eta:.06}
  const inCloud={...scene,threat:cloud,cloudExit:{direction:'back',eta:.06}}
  assert.deepEqual(copy(decide(bot,inCloud)),{block:true,down:true,cancel:true})
  assert.deepEqual(copy(decide(bot,{...inCloud,time:1.12,threat:{...cloud,eta:.29},cloudExit:{direction:'back',eta:.29}})),
    {keys:['back','up'],spacing:0,cancel:true})
  const airborne={...scene,time:1.25,ready:false,canGuard:false,inFlight:true,cloudCovered:true,airContact:{highKick:.12}}
  assert.deepEqual(copy(decide(bot,airborne)),{})
  assert.deepEqual(copy(decide(bot,{...airborne,cloudCovered:false})),{keys:['highKick']})
  assert.deepEqual(copy(decide(bot,{...inCloud,time:1.3,cloudExit:{walk:1,eta:.26}})),
    {walk:1,run:true,cancel:true})
})

test('a possible air special earns a jump while a strong reachable ground hit takes priority', () => {
  const bot=createBot('neutral',()=>.5)
  const opportunity={...scene,time:2,gap:187,jumpAttack:{dive:true}}
  const quick={id:'kick',family:'kick',min:0,max:220,startup:.12,recovery:.12,travelTime:0,
    contactTime:.13,damage:26,value:2,input:{keys:['highKick']}}
  assert.deepEqual(copy(decide(bot,{...opportunity,options:[quick]})),quick.input)
  assert.deepEqual(copy(decide(bot,{...opportunity,time:3})),{keys:['forward','up'],spacing:0,cancel:true})
  assert.deepEqual(copy(decide(bot,{...opportunity,time:5})),{walk:1,run:true})
})

test('a grounded bot guards against a visible imminent overhead attack from the air', () => {
  const bot=createBot('neutral',()=>.5)
  const attack={token:{},airborne:true,level:'overhead',eta:.1}
  assert.deepEqual(copy(decide(bot,{...scene,threat:attack})),{block:true,cancel:true})
  assert.deepEqual(copy(decide(bot,{...scene,ready:false,canGuard:false,threat:attack})),{})
})

test('a bot takes a confirmed combo opening during its neutral cooldown and defends when threatened', () => {
  const bot=createBot('neutral',()=>.5)
  bot.nextAction=5
  const comboReply={id:'highPunch',family:'hand',input:{keys:['highPunch']}}
  assert.deepEqual(copy(decide(bot,{...scene,comboReply})),comboReply.input)
  assert.deepEqual(copy(decide(bot,{...scene,comboApproach:true})),{walk:1,run:true})
  const threat={token:{},kind:'kick',eta:.07,level:'low'}
  const firstView={...scene,comboReply,threat:{...threat,eta:.13}}
  decide(bot,firstView)
  assert.deepEqual(copy(decide(bot,{...scene,time:1.06,comboReply,threat})),{block:true,down:true,cancel:true})
  assert.deepEqual(copy(decide(bot,{...scene,ready:false,canGuard:false,comboReply,threat})),{})
})

test('a bot reserves the air special for punish windows and limits risky repeats', () => {
  const bot=createBot('neutral',()=>.5)
  const dive={eta:.13,keys:['down','forward','highKick'],high:true,punish:false}
  const airborne={...scene,ready:false,canGuard:false,inFlight:true,airContact:{highPunch:null},airDive:dive}
  assert.deepEqual(copy(decide(bot,airborne)),{keys:dive.keys,spacing:2})
  assert.deepEqual(copy(decide(bot,{...airborne,time:3.5})),{})
  assert.deepEqual(copy(decide(bot,{...airborne,time:5,airDive:{...dive,punish:true}})),{keys:dive.keys,spacing:2})
})

test('double elimination removes exactly five entrants after two losses and resets the final when needed', () => {
  for (let seed=0;seed<1024;seed++) {
    let cursor=0
    const result=tournament([0,1,2,3,4,5],()=>{
      const winner=(seed>>cursor++)&1
      return {winner,score:winner?[0,2]:[2,0]}
    })
    assert.ok(result.matches.length===10 || result.matches.length===11)
    assert.ok(Object.entries(result.losses).every(([fighter,count])=>Number(fighter)===result.champion ? count<=1 : count===2))
  }
  const upset=tournament([0,1,2,3,4,5],stage=>({winner:stage.id==='GF'?1:0}))
  assert.equal(upset.matches.at(-1).id,'GF2')
  assert.deepEqual(copy(upset.matches.at(-1).pair).sort(),copy(upset.matches.at(-2).pair).sort())
})

test('triple elimination gives everyone three losses and schedules at most one match per fighter per round', () => {
  for (let seed=0;seed<256;seed++) {
    let cursor=0
    const seen=new Set()
    const result=longTournament([0,1,2,3,4,5],(stage,pair)=>{
      for (const fighter of pair) {
        const appearance=stage.round+'-'+fighter
        assert.ok(!seen.has(appearance))
        seen.add(appearance)
      }
      assert.ok(stage.before.every(losses=>losses<3))
      const winner=(seed>>(cursor++%8))&1
      return {winner,score:winner?[0,2]:[2,0]}
    })
    assert.ok(result.matches.length>=15 && result.matches.length<=17)
    assert.ok(Object.entries(result.losses).every(([fighter,count])=>Number(fighter)===result.champion ? count<=2 : count===3))
  }
})
