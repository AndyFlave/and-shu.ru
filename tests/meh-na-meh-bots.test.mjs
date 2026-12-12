import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const root = new URL('../games/meh-na-meh/bots/', import.meta.url)
const context = createContext()
for (const source of ['controller.js', 'tournament.js']) {
  runInContext(readFileSync(new URL(source, root), 'utf8'), context, { filename: source })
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
