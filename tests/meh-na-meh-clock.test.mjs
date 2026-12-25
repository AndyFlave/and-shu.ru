import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const root = new URL('../public/games/meh-na-meh/', import.meta.url)
const context = createContext()
for (const file of ['combat-clock.js', 'arena-camera.js']) {
  runInContext(readFileSync(new URL(file, root), 'utf8'), context, { filename: file })
}
const createCombatClock = runInContext('createCombatClock', context)
const mergeFightInput = runInContext('mergeFightInput', context)
const heldFightInput = runInContext('heldFightInput', context)
const fitArenaPresentation = runInContext('fitArenaPresentation', context)
const fitArenaPanorama = runInContext('fitArenaPanorama', context)

test('equal elapsed time runs the same 120 combat steps at different render rates', () => {
  for (const fps of [30, 60, 120, 144, 165]) {
    const clock = createCombatClock(120)
    let ticks = 0
    for (let frame = 0; frame < fps; frame++) {
      clock.advance(1 / fps, step => {
        assert.equal(step, 1 / 120)
        ticks++
      })
    }
    assert.equal(ticks, 120, `${fps} FPS`)
  }
})

test('a late frame catches up within a bounded budget and a pause discards fractional time', () => {
  const clock = createCombatClock(120)
  let ticks = 0
  const update = () => { ticks++ }
  clock.advance(.08, update)
  clock.advance(.02, update)
  assert.equal(ticks, 12)
  clock.advance(1, update)
  assert.equal(ticks, 24)
  clock.advance(.007, update)
  clock.reset()
  clock.advance(.002, update)
  assert.equal(ticks, 24)
  clock.advance(.01, () => { ticks++; return false })
  clock.advance(.002, update)
  assert.equal(ticks, 25)
})

test('render interpolation fills the time between fixed steps at a higher refresh rate', () => {
  const clock = createCombatClock(120)
  let x = 0
  let previousX = 0
  const rendered = []
  for (let frame = 0; frame < 165; frame++) {
    clock.advance(1 / 165, () => { previousX = x; x += 2.45 })
    rendered.push(previousX + (x - previousX) * clock.renderFraction())
  }
  for (let i = 2; i < rendered.length; i++) {
    assert.ok(Math.abs(rendered[i] - rendered[i - 1] - 294 / 165) < 1e-8)
  }
  clock.reset()
  assert.equal(clock.renderFraction(), 0)
})

test('input edges survive a render frame without a simulation step and are consumed once', () => {
  const first = { direction: -1, commands: [{ key: 'highKick', direction: -1 }], jump: true, backstep: false, throw: true }
  const second = { direction: 0, commands: [{ key: 'lowPunch', direction: 0 }], jump: false, backstep: true, throw: false }
  const merged = mergeFightInput(first, second)
  assert.deepEqual([...merged.commands], [...first.commands, ...second.commands])
  assert.equal(merged.direction, 0)
  assert.equal(merged.jumpDirection, -1)
  assert.ok(merged.jump && merged.backstep && merged.throw)
  const held = heldFightInput(merged)
  assert.equal(held.commands.length, 0)
  assert.equal(held.jump || held.backstep || held.throw, false)
  assert.equal(held.direction, 0)
})

test('presentation fits proportionally, including the jump headroom, and caps the backing bitmap at 2200 by 1160', () => {
  for (const [width, height, dpr] of [[1280,720,1], [800,900,1], [1920,1080,1], [2560,1080,1], [3840,2160,1], [1920,1080,2]]) {
    const fit = fitArenaPresentation(width, height, dpr)
    assert.ok(fit.displayWidth <= width + 1e-8 && fit.displayHeight <= height + 1e-8)
    assert.ok(Math.abs(fit.displayWidth / fit.displayHeight - fit.viewWidth / 580) < 1e-10)
    assert.ok(Math.abs(fit.renderWidth - fit.renderHeight * fit.viewWidth / 580) < 2)
    assert.ok(fit.renderWidth <= 2200 && fit.renderHeight <= 1160)
    for (const anchor of [422 / 510, 481 / 564]) {
      const floorPosition = height * anchor
      assert.ok(floorPosition - fit.displayHeight * (422 + 70) / 580 >= 0)
      assert.ok(floorPosition + fit.displayHeight * 88 / 580 <= height + 1e-8)
    }
  }
  const fullHd = fitArenaPresentation(1920, 1080, 1)
  assert.ok(fullHd.renderWidth >= 1920)
})

test('narrow desktop windows retain the height-based size and resize never requires dragging the fighters together', () => {
  const desktop = fitArenaPresentation(1600, 1000, 1, 694)
  const narrow = fitArenaPresentation(1037, 839, 1, 694)
  assert.equal(desktop.viewWidth, 1100)
  assert.equal(desktop.displayWidth, 1600)
  assert.ok(narrow.viewWidth < 900)
  assert.ok(narrow.displayHeight / 839 > desktop.displayHeight / 1000 - .002)
  const separated = fitArenaPresentation(1037, 839, 1, 1100)
  assert.equal(separated.viewWidth, 1100)
  assert.ok(separated.displayHeight < narrow.displayHeight)
})

test('the panoramic background covers tall, standard and ultrawide windows without changing its aspect ratio', () => {
  const aspect = 2072 / 564
  for (const [width, height] of [[1037,839], [800,900], [1920,1080], [3840,1080], [3840,2160]]) {
    const center = fitArenaPanorama(width, height, 1875, aspect, .5)
    assert.ok(center.width >= width)
    assert.ok(center.width / aspect >= height - 1e-8)
    assert.equal(center.position, .5)
    const left = fitArenaPanorama(width, height, 1875, aspect, 550 / 1875)
    const right = fitArenaPanorama(width, height, 1875, aspect, 1325 / 1875)
    assert.ok(left.position >= 0 && left.position <= center.position)
    assert.ok(right.position >= center.position && right.position <= 1)
  }
})

test('the fixed framing preserves space for both fighters and the panoramic scale during horizontal camera travel', () => {
  const aspect = 2072 / 564
  for (const [width, height] of [[1037,839], [800,900], [1600,1000], [1920,1080], [3840,1080]]) {
    const fit = fitArenaPresentation(width, height, 1)
    assert.ok(fit.displayHeight <= height * 580 / 600 + 1e-8)
    assert.ok(fit.displayWidth <= width + 1e-8)
    const center = fitArenaPanorama(width, height, 1875, aspect, .5)
    const left = fitArenaPanorama(width, height, 1875, aspect, 550 / 1875)
    const right = fitArenaPanorama(width, height, 1875, aspect, 1325 / 1875)
    assert.equal(left.width, center.width)
    assert.equal(right.width, center.width)
    assert.ok(left.position <= center.position && right.position >= center.position)
  }
  assert.equal(fitArenaPresentation(3840,1080,1).displayHeight, 1044)
})

test('the arena floor and fighter positions scroll at the same pixel rate throughout the camera range', () => {
  for (const [width, height] of [[1037,839], [800,900], [1600,1000], [1920,1080], [3840,1080], [3840,2160]]) {
    const fit = fitArenaPresentation(width, height, 1)
    for (const [worldWidth, aspect] of [[1875, 2072 / 564], [1100, 1672 / 941]]) {
      const viewFraction = fit.viewWidth / worldWidth
      const left = fitArenaPanorama(width, height, worldWidth, aspect, viewFraction / 2, fit.viewWidth)
      const right = fitArenaPanorama(width, height, worldWidth, aspect, 1 - viewFraction / 2, fit.viewWidth)
      const travel = (worldWidth - fit.viewWidth) * fit.displayWidth / fit.viewWidth
      assert.equal(right.width, left.width)
      assert.ok(Math.abs(right.offset - left.offset - travel) < 1e-8)
      assert.ok(left.offset >= 0 && right.offset <= right.width - width + 1e-8)
      assert.ok(Math.abs((right.position - left.position) * (left.width - width) - travel) < 1e-8)
    }
  }
})
