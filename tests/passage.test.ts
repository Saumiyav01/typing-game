import { describe, expect, it } from 'vitest'
import { Passage } from '../src/engine/passage'
import { Recorder } from '../src/engine/recorder'
import { fakeClock } from './helpers'

const make = (target: string, opts = {}) => {
  const clock = fakeClock()
  const rec = new Recorder(clock.now)
  return { rec, clock, p: new Passage(target, rec, opts) }
}

describe('Passage (non-strict)', () => {
  it('advances on every key, right or wrong, and tracks errors', () => {
    const { p, rec } = make('cat')
    p.type('c')
    p.type('x')
    p.type('t')
    expect(p.typed).toBe('cxt')
    expect(p.done).toBe(true)
    expect(p.perfect).toBe(false)
    expect(p.errors).toBe(1)
    expect(p.wrongIndices).toEqual([1])
    expect(rec.strokes.map((s) => s.ok)).toEqual([true, false, true])
  })
  it('backspace removes a character and counts a correction only for wrong ones', () => {
    const { p, rec } = make('cat')
    p.type('c')
    p.type('x')
    p.backspace()
    expect(rec.corrections).toBe(1)
    p.type('a')
    p.backspace() // undoing a right key is not a correction
    expect(rec.corrections).toBe(1)
    expect(p.typed).toBe('c')
  })
  it('a corrected word is perfect but dirty (error was still made)', () => {
    const { p } = make('go')
    p.type('x')
    p.backspace()
    p.type('g')
    p.type('o')
    expect(p.perfect).toBe(true)
    expect(p.dirty).toBe(true)
  })
  it('ignores input after completion and multi-character input', () => {
    const { p } = make('a')
    expect(p.type('ab')).toBe(false)
    expect(p.type('a')).toBe(true)
    expect(p.type('a')).toBe(false)
  })
  it('handles capitals, punctuation and newlines as ordinary characters', () => {
    const { p } = make('A,\nb')
    for (const ch of 'A,\nb') p.type(ch)
    expect(p.perfect).toBe(true)
  })
})

describe('Passage (strict)', () => {
  it('records the miss but does not advance, and forbids backspace', () => {
    const { p, rec } = make('ab', { strict: true })
    p.type('x')
    expect(p.typed).toBe('')
    expect(p.errors).toBe(1)
    expect(p.backspace()).toBe(false)
    p.type('a')
    p.type('b')
    expect(p.perfect).toBe(true)
    expect(rec.strokes).toHaveLength(3)
  })
})

describe('Recorder', () => {
  it('measures reaction from stimulus to first key and then clears it', () => {
    const { rec, clock } = make('abc')
    rec.start()
    clock.advance(100)
    rec.stimulus()
    clock.advance(450)
    rec.record('a', 'a', '')
    clock.advance(50)
    rec.record('b', 'b', 'a')
    expect(rec.reactions).toEqual([450])
    expect(rec.reactionMs).toBe(450)
  })
})
