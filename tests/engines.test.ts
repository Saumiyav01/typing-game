import { describe, expect, it } from 'vitest'
import { alignTyped, editDistance, memoryDifficulty, roundConfig, scoreRound, similarity, strokesFromAlignment } from '../src/engine/blindfold'
import { milestoneAt, multiplier } from '../src/engine/combo'
import { pickRun, SNIPPETS, snippetsFor, LANGUAGES, CODE_LEVELS } from '../src/engine/code'
import { InvasionEngine, MAX_HP, waveSize, waveSpeed } from '../src/engine/invasion'
import { scorePrecision } from '../src/engine/precision'
import { Recorder } from '../src/engine/recorder'
import { clearScore, fragmentTimeLimit, tension } from '../src/engine/timeCollapse'
import type { Stroke } from '../src/engine/types'
import { BANK_WORDS, pickFragment, pickWord, wordDifficulty } from '../src/engine/words'
import { mulberry32 } from '../src/lib/rng'
import { fakeClock } from './helpers'

const st = (expected: string, typed: string, t = 0): Stroke => ({ t, expected, typed, ok: expected === typed, prev: '' })

describe('combo', () => {
  it('adds 0.5× per 5 combo, capped at 5×', () => {
    expect([0, 4, 5, 10, 20, 100].map(multiplier)).toEqual([1, 1, 1.5, 2, 3, 5])
    expect(milestoneAt(10)).toBe(10)
    expect(milestoneAt(11)).toBeNull()
  })
})

describe('word selection', () => {
  it('harder levels give harder words on average', () => {
    const rng = mulberry32(7)
    const avg = (lv: number) => {
      let s = 0
      for (let i = 0; i < 200; i++) s += wordDifficulty(pickWord(lv, { rng }).replace(/[^a-z]/gi, ''))
      return s / 200
    }
    expect(avg(80)).toBeGreaterThan(avg(40))
    expect(avg(40)).toBeGreaterThan(avg(5))
  })
  it('high levels introduce capitals, punctuation or digits', () => {
    const rng = mulberry32(3)
    const words = Array.from({ length: 300 }, () => pickWord(95, { rng }))
    expect(words.some((w) => /[A-Z]/.test(w))).toBe(true)
    expect(words.some((w) => /[,.;!?:]/.test(w))).toBe(true)
    expect(words.some((w) => /\d/.test(w))).toBe(true)
  })
  it('low levels stay plain lowercase', () => {
    const rng = mulberry32(3)
    for (let i = 0; i < 100; i++) expect(pickWord(10, { rng })).toMatch(/^[a-z]+$/)
  })
  it('focus keys bias selection toward words containing them', () => {
    const rng = mulberry32(11)
    const share = (focus?: string[]) => Array.from({ length: 400 }, () => pickWord(40, { rng, focus })).filter((w) => /z|q|x/i.test(w)).length
    expect(share(['z', 'q', 'x'])).toBeGreaterThan(share(undefined))
  })
  it('the bank is large and fragments scale with difficulty', () => {
    expect(BANK_WORDS.length).toBeGreaterThan(250)
    const rng = mulberry32(5)
    const len = (lv: number) => Array.from({ length: 50 }, () => pickFragment(lv, rng).length).reduce((a, b) => a + b, 0) / 50
    expect(len(90)).toBeGreaterThan(len(10))
  })
})

describe('Time Collapse rules', () => {
  it('gives less time per character as the level rises, never below the floor', () => {
    const t = (lv: number) => fragmentTimeLimit(30, lv)
    expect(t(1)).toBeGreaterThan(t(5))
    expect(t(5)).toBeGreaterThan(t(12))
    expect(fragmentTimeLimit(2, 50)).toBeGreaterThanOrEqual(2.6)
  })
  it('rewards remaining time and streaks', () => {
    const base = { length: 20, level: 1 }
    expect(clearScore({ ...base, timeLeftRatio: 0.8, streak: 0 })).toBeGreaterThan(clearScore({ ...base, timeLeftRatio: 0.1, streak: 0 }))
    expect(clearScore({ ...base, timeLeftRatio: 0.5, streak: 5 })).toBeGreaterThan(clearScore({ ...base, timeLeftRatio: 0.5, streak: 0 }))
  })
  it('tension only builds in the last 45% of the clock', () => {
    expect(tension(1)).toBe(0)
    expect(tension(0.45)).toBe(0)
    expect(tension(0.225)).toBeCloseTo(0.5)
    expect(tension(0)).toBe(1)
  })
})

describe('Precision Protocol scoring', () => {
  const run = (pairs: [string, string][]) => pairs.map(([e, t], i) => st(e, t, i * 100))
  const clean = run(Array.from({ length: 80 }, () => ['a', 'a'] as [string, string]))
  it('a flawless run scores highest and earns grade S', () => {
    const s = scorePrecision(clean, 0)
    expect(s.accuracy).toBe(100)
    expect(s.grade).toBe('S')
    expect(s.penalty).toBe(0)
  })
  it('accuracy is cubed: a few errors cost far more than linear', () => {
    const noisy = run([...Array.from({ length: 76 }, () => ['a', 'a'] as [string, string]), ['b', 'x'], ['c', 'x'], ['d', 'x'], ['e', 'x']])
    // 95% accuracy: a linear scale would leave 950; cubing plus per-miss penalties leaves far less
    expect(scorePrecision(noisy, 0).score).toBeLessThan(scorePrecision(clean, 0).score * 0.95)
  })
  it('repeating the same mistake is penalised 1.5× each time', () => {
    const once = scorePrecision(run([...Array.from({ length: 80 }, () => ['a', 'a'] as [string, string]), ['e', 'r']]), 0)
    const thrice = scorePrecision(run([...Array.from({ length: 80 }, () => ['a', 'a'] as [string, string]), ['e', 'r'], ['e', 'r'], ['e', 'r']]), 0)
    expect(once.penalty).toBe(12)
    expect(thrice.penalty).toBe(Math.round(12 + 18 + 27))
    expect(thrice.repeated[0]).toEqual({ char: 'e', misses: 3 })
  })
  it('uncorrected errors add a flat penalty and block grade S', () => {
    const s = scorePrecision(clean, 2)
    expect(s.penalty).toBe(50)
    expect(s.grade).not.toBe('S')
  })
})

describe('Blindfold scoring', () => {
  it('edit distance and similarity behave', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3)
    expect(similarity('abc', 'abc')).toBe(1)
    expect(similarity('abcd', 'wxyz')).toBe(0)
    expect(similarity('', '')).toBe(1)
  })
  it('shorter glances and longer sentences are harder', () => {
    expect(memoryDifficulty(12, 3000)).toBeGreaterThan(memoryDifficulty(5, 6000))
    expect(roundConfig(4, 2, 8).displayMs).toBeLessThan(roundConfig(0, 0, 8).displayMs)
    expect(roundConfig(9, 2, 3).displayMs).toBeGreaterThanOrEqual(1200)
  })
  it('perfect recall beats partial recall; harder memory scores more', () => {
    const s = 'the red kite climbed above the quiet harbor'
    expect(scoreRound(s, s, 8, 3000).score).toBeGreaterThan(scoreRound(s, s.slice(0, 20), 8, 3000).score)
    expect(scoreRound(s, s, 8, 2000).score).toBeGreaterThan(scoreRound(s, s, 8, 6000).score)
  })
  it('aligns an omission so later characters are still judged correct', () => {
    const strokes = strokesFromAlignment('hello world', 'hello wrld', Array.from({ length: 10 }, (_, i) => i * 100))
    expect(strokes).toHaveLength(10)
    expect(strokes.filter((s) => !s.ok)).toHaveLength(0) // 'o' omitted, nothing typed wrongly
    const sub = alignTyped('cat', 'cut')
    expect(sub.find((a) => a.expected === 'a')?.typed).toBe('u')
  })
  it('flags extra characters as errors with no expected key', () => {
    const strokes = strokesFromAlignment('cat', 'caat', [0, 1, 2, 3])
    expect(strokes.filter((s) => !s.ok)).toHaveLength(1)
    expect(strokes.some((s) => s.expected === '')).toBe(true)
  })
})

describe('Code Breaker content', () => {
  it('covers every language × difficulty with real, non-empty snippets', () => {
    for (const l of LANGUAGES) for (const lv of CODE_LEVELS) expect(snippetsFor(l.id, lv).length).toBeGreaterThanOrEqual(1)
    expect(SNIPPETS.every((s) => s.code.length > 10 && !s.code.startsWith('\n') && !s.code.endsWith('\n'))).toBe(true)
  })
  it('exercises symbols, brackets and indentation', () => {
    const all = SNIPPETS.map((s) => s.code).join('\n')
    expect(all).toMatch(/[{}()[\]]/)
    expect(all).toMatch(/\n {2}/)
    expect(all).toMatch(/[=<>+*/%&|!]/)
  })
  it('pickRun returns three distinct snippets for the language', () => {
    const run = pickRun('python', 'medium', 3, mulberry32(1))
    expect(run).toHaveLength(3)
    expect(new Set(run.map((r) => r.code)).size).toBe(3)
    expect(run.every((r) => r.lang === 'python')).toBe(true)
  })
})

describe('Word Invasion engine', () => {
  const make = (seed = 42) => {
    const clock = fakeClock()
    const rec = new Recorder(clock.now)
    rec.start()
    return { eng: new InvasionEngine(mulberry32(seed), rec), rec }
  }
  const runUntilSpawn = (eng: InvasionEngine) => {
    for (let i = 0; i < 400 && eng.invaders.length === 0; i++) eng.step(0.05)
    return eng.invaders[0]
  }
  it('spawns words that fall toward the base', () => {
    const { eng } = make()
    const inv = runUntilSpawn(eng)
    expect(inv).toBeDefined()
    const y0 = inv.y
    eng.step(1)
    expect(eng.invaders.find((v) => v.id === inv.id)!.y).toBeGreaterThan(y0)
  })
  it('typing a word locks on, destroys it, scores and builds combo', () => {
    const { eng, rec } = make()
    const inv = runUntilSpawn(eng)
    for (const ch of inv.text) eng.typeChar(ch)
    expect(eng.kills).toBe(1)
    expect(eng.combo).toBe(1)
    expect(eng.score).toBeGreaterThan(0)
    expect(eng.invaders.find((v) => v.id === inv.id)).toBeUndefined()
    expect(rec.strokes.length).toBe(inv.text.length)
    expect(rec.strokes.every((s) => s.ok)).toBe(true)
  })
  it('a wrong key breaks the combo and is recorded as an error', () => {
    const { eng, rec } = make()
    const inv = runUntilSpawn(eng)
    eng.combo = 7
    const wrong = inv.text[0].toLowerCase() === 'q' ? 'z' : 'q'
    eng.typeChar(wrong)
    expect(eng.combo).toBe(0)
    expect(rec.strokes.some((s) => !s.ok)).toBe(true)
  })
  it('letting a word reach the base costs health and breaks the combo', () => {
    const { eng } = make()
    runUntilSpawn(eng)
    eng.combo = 4
    for (let i = 0; i < 600 && eng.leaks === 0; i++) eng.step(0.1)
    expect(eng.leaks).toBe(1)
    expect(eng.hp).toBeLessThan(MAX_HP)
    expect(eng.combo).toBe(0)
  })
  it('ends the game when health runs out', () => {
    const { eng } = make()
    for (let i = 0; i < 20000 && !eng.over; i++) eng.step(0.1)
    expect(eng.over).toBe(true)
    expect(eng.hp).toBe(0)
  })
  it('waves get larger and faster; backspace and space release the lock', () => {
    expect(waveSize(5)).toBeGreaterThan(waveSize(1))
    expect(waveSpeed(5)).toBeGreaterThan(waveSpeed(1))
    const { eng } = make()
    const inv = runUntilSpawn(eng)
    eng.typeChar(inv.text[0])
    expect(eng.locked?.id).toBe(inv.id)
    eng.backspace()
    expect(eng.locked).toBeNull()
    eng.typeChar(inv.text[0])
    eng.typeChar(' ')
    expect(eng.locked).toBeNull()
    expect(eng.buffer).toBe('')
  })
})
