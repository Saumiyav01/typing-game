import { beforeEach, describe, expect, it } from 'vitest'
import { sanitize, Store, STORAGE_KEY } from '../src/storage/store'
import { emptyState } from '../src/storage/types'
import { scriptedSession } from './helpers'

class MemStorage implements Storage {
  private m = new Map<string, string>()
  get length() { return this.m.size }
  clear() { this.m.clear() }
  getItem(k: string) { return this.m.get(k) ?? null }
  key(i: number) { return [...this.m.keys()][i] ?? null }
  removeItem(k: string) { this.m.delete(k) }
  setItem(k: string, v: string) { this.m.set(k, v) }
}

describe('persistence', () => {
  let mem: MemStorage
  beforeEach(() => {
    mem = new MemStorage()
  })

  it('round-trips sessions and profile through storage', () => {
    const a = new Store(mem)
    a.commitSession(scriptedSession())
    a.setTheme('violet')
    const b = new Store(mem) // simulates a page reload
    expect(b.getState().sessions).toHaveLength(1)
    expect(b.getState().sessions[0].wpm).toBe(a.getState().sessions[0].wpm)
    expect(b.getState().profile.xp).toBe(a.getState().profile.xp)
    expect(b.getState().profile.unlocked['first-signal']).toBeTruthy()
  })
  it('notifies subscribers and returns a new state object on change', () => {
    const s = new Store(mem)
    let calls = 0
    const off = s.subscribe(() => calls++)
    const before = s.getState()
    s.commitSession(scriptedSession())
    expect(calls).toBe(1)
    expect(s.getState()).not.toBe(before)
    off()
    s.setTheme('cyan')
    expect(calls).toBe(1)
  })
  it('survives corrupted JSON and wrong schema by starting fresh', () => {
    mem.setItem(STORAGE_KEY, '{not json')
    expect(new Store(mem).getState().sessions).toEqual([])
    mem.setItem(STORAGE_KEY, JSON.stringify({ v: 99, sessions: [] }))
    expect(new Store(mem).getState().sessions).toEqual([])
  })
  it('drops malformed sessions but keeps valid ones', () => {
    const good = scriptedSession()
    const raw = { ...emptyState(), sessions: [good, { mode: 'nope', wpm: 1, startedAt: 1 }, null, { ...good, wpm: NaN }] }
    expect(sanitize(raw)!.sessions).toHaveLength(1)
  })
  it('tolerates a full storage (quota exceeded) without throwing', () => {
    const full = new MemStorage()
    full.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    const s = new Store(full)
    expect(() => s.commitSession(scriptedSession())).not.toThrow()
    expect(s.getState().sessions).toHaveLength(1) // still works in memory
  })
  it('works with no storage at all', () => {
    const s = new Store(null)
    s.commitSession(scriptedSession())
    expect(s.getState().sessions).toHaveLength(1)
  })
  it('exports and imports a backup, rejecting garbage without changing anything', () => {
    const a = new Store(mem)
    a.commitSession(scriptedSession())
    const json = a.exportJson()
    const b = new Store(new MemStorage())
    expect(b.importJson(json)).toBe(true)
    expect(b.getState().sessions).toHaveLength(1)
    expect(b.importJson('definitely not a backup')).toBe(false)
    expect(b.importJson('{"v":1}')).toBe(false)
    expect(b.getState().sessions).toHaveLength(1)
  })
  it('reset wipes progress', () => {
    const s = new Store(mem)
    s.commitSession(scriptedSession())
    s.reset()
    expect(s.getState().sessions).toHaveLength(0)
    expect(new Store(mem).getState().profile.xp).toBe(0)
  })
  it('stores settings', () => {
    const s = new Store(mem)
    s.setSettings({ reduceMotion: true })
    expect(new Store(mem).getState().profile.settings.reduceMotion).toBe(true)
  })
})
