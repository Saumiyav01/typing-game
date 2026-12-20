import { CATEGORY_LABEL, displayChar } from '../engine/chars'
import { CATEGORIES, type CharCategory, type SessionRecord } from '../engine/types'
import { BANK_WORDS } from '../engine/words'

/**
 * Weakness detection.
 *
 * Raw miss rates are misleading for rarely-typed keys (1 miss in 2 tries = 50%). Each key's
 * error rate is therefore *shrunk toward the player's global error rate* with a Beta prior
 * (empirical Bayes):   smoothed = (misses + k·p) / (attempts + k)
 * and keys are ranked by a one-sided z-score of how far above the global rate they sit. Only
 * keys with enough evidence are flagged.
 */

const PRIOR_STRENGTH = 8
const MIN_ATTEMPTS = 6

export interface KeyWeakness {
  key: string
  label: string
  attempts: number
  misses: number
  rawRate: number
  smoothedRate: number
  z: number
  avgMs: number | null
}

export interface Confusion {
  expected: string
  typed: string
  count: number
  /** share of all misses on the `expected` key that were this particular wrong key */
  share: number
}

export interface PairWeakness {
  pair: string
  attempts: number
  misses: number
  rate: number
}

export interface CategoryWeakness {
  category: CharCategory
  label: string
  attempts: number
  misses: number
  accuracy: number
}

export interface WeaknessReport {
  globalErrorRate: number
  totalAttempts: number
  keys: KeyWeakness[]
  confusions: Confusion[]
  pairs: PairWeakness[]
  categories: CategoryWeakness[]
  repeatedWords: { word: string; count: number }[]
  capitalization: { attempts: number; misses: number; accuracy: number } | null
  recommendations: Recommendation[]
  /** true once there is enough data to say anything meaningful */
  ready: boolean
}

export interface Recommendation {
  title: string
  detail: string
  /** characters to focus a targeted drill on */
  focus: string[]
}

export function analyzeWeaknesses(sessions: readonly SessionRecord[]): WeaknessReport {
  const keyAgg = new Map<string, { n: number; miss: number; ms: number }>()
  const conf = new Map<string, number>()
  const big = new Map<string, { n: number; miss: number }>()
  const cats = new Map<CharCategory, { n: number; miss: number }>()
  const words = new Map<string, number>()
  for (const s of sessions) {
    for (const [k, v] of Object.entries(s.keyStats)) {
      const a = keyAgg.get(k) ?? { n: 0, miss: 0, ms: 0 }
      a.n += v.n
      a.miss += v.miss
      a.ms += v.ms
      keyAgg.set(k, a)
    }
    for (const [k, v] of Object.entries(s.confusions)) conf.set(k, (conf.get(k) ?? 0) + v)
    for (const [k, v] of Object.entries(s.bigrams)) {
      const a = big.get(k) ?? { n: 0, miss: 0 }
      a.n += v.n
      a.miss += v.miss
      big.set(k, a)
    }
    for (const c of CATEGORIES) {
      const a = cats.get(c) ?? { n: 0, miss: 0 }
      a.n += s.catStats?.[c]?.n ?? 0
      a.miss += s.catStats?.[c]?.miss ?? 0
      cats.set(c, a)
    }
    for (const [w, n] of Object.entries(s.wordMisses ?? {})) words.set(w, (words.get(w) ?? 0) + n)
  }

  let totalN = 0
  let totalMiss = 0
  for (const v of keyAgg.values()) {
    totalN += v.n
    totalMiss += v.miss
  }
  const p = totalN ? totalMiss / totalN : 0

  const keys: KeyWeakness[] = []
  for (const [key, v] of keyAgg) {
    if (v.n < MIN_ATTEMPTS || key === '\n' || key === '\t') continue
    const smoothed = (v.miss + PRIOR_STRENGTH * p) / (v.n + PRIOR_STRENGTH)
    const se = Math.sqrt((Math.max(p, 0.005) * (1 - Math.max(p, 0.005))) / v.n)
    keys.push({
      key,
      label: displayChar(key),
      attempts: v.n,
      misses: v.miss,
      rawRate: v.miss / v.n,
      smoothedRate: smoothed,
      z: (v.miss / v.n - p) / se,
      avgMs: v.ms && v.n ? v.ms / v.n : null,
    })
  }
  keys.sort((a, b) => b.z - a.z)

  const missByExpected = new Map<string, number>()
  for (const [k, c] of conf) {
    const e = k.split('>')[0]
    missByExpected.set(e, (missByExpected.get(e) ?? 0) + c)
  }
  const confusions: Confusion[] = [...conf.entries()]
    .map(([k, count]) => {
      const i = k.indexOf('>')
      const expected = k.slice(0, i)
      return { expected, typed: k.slice(i + 1), count, share: count / (missByExpected.get(expected) ?? count) }
    })
    .filter((c) => c.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)

  const pairs: PairWeakness[] = [...big.entries()]
    .filter(([, v]) => v.n >= 5 && v.miss >= 2)
    .map(([pair, v]) => ({ pair, attempts: v.n, misses: v.miss, rate: v.miss / v.n }))
    .filter((x) => x.rate > p * 1.4)
    .sort((a, b) => b.rate * Math.log(1 + b.attempts) - a.rate * Math.log(1 + a.attempts))
    .slice(0, 10)

  const categories: CategoryWeakness[] = CATEGORIES.map((c) => {
    const v = cats.get(c) ?? { n: 0, miss: 0 }
    return {
      category: c,
      label: CATEGORY_LABEL[c],
      attempts: v.n,
      misses: v.miss,
      accuracy: v.n ? (1 - v.miss / v.n) * 100 : 100,
    }
  })

  const up = cats.get('upper') ?? { n: 0, miss: 0 }
  // Case slips: confusions where the wrong key is the same letter in the other case.
  let caseMiss = 0
  for (const [k, c] of conf) {
    const i = k.indexOf('>')
    const e = k.slice(0, i)
    const t = k.slice(i + 1)
    if (e !== t && e.toLowerCase() === t.toLowerCase()) caseMiss += c
  }
  const capitalization = up.n >= 8 ? { attempts: up.n, misses: Math.max(up.miss, caseMiss), accuracy: (1 - Math.max(up.miss, caseMiss) / up.n) * 100 } : null

  const repeatedWords = [...words.entries()]
    .filter(([, n]) => n >= 3)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)

  const report: WeaknessReport = {
    globalErrorRate: p,
    totalAttempts: totalN,
    keys,
    confusions,
    pairs,
    categories,
    repeatedWords,
    capitalization,
    recommendations: [],
    ready: totalN >= 150,
  }
  report.recommendations = recommend(report)
  return report
}

function recommend(r: WeaknessReport): Recommendation[] {
  const out: Recommendation[] = []
  const top = r.confusions[0]
  if (top && top.count >= 3) {
    const a = top.expected
    const b = top.typed
    out.push({
      title: `You often hit “${displayChar(b)}” instead of “${displayChar(a)}”`,
      detail: `${top.count} times so far (${Math.round(top.share * 100)}% of your “${displayChar(a)}” misses). Drill words that alternate the two keys.`,
      focus: [a, b].filter((c) => /[a-z]/i.test(c)),
    })
  }
  const weakKeys = r.keys.filter((k) => k.z > 1.5 && k.misses >= 3).slice(0, 3)
  if (weakKeys.length) {
    out.push({
      title: `Weak keys: ${weakKeys.map((k) => k.label).join(', ')}`,
      detail: `Error rates ${weakKeys.map((k) => `${(k.rawRate * 100).toFixed(0)}%`).join(', ')} vs your ${(r.globalErrorRate * 100).toFixed(1)}% average. A targeted drill weights words toward these keys.`,
      focus: weakKeys.map((k) => k.key).filter((c) => /[a-z]/i.test(c)),
    })
  }
  const pair = r.pairs[0]
  if (pair) {
    out.push({
      title: `Tricky combination “${pair.pair}”`,
      detail: `${pair.misses} slips in ${pair.attempts} attempts (${(pair.rate * 100).toFixed(0)}%). Slow down on this transition and practise it inside words.`,
      focus: pair.pair.split('').filter((c) => /[a-z]/i.test(c)),
    })
  }
  const worstCat = r.categories
    .filter((c) => c.attempts >= 25 && c.category !== 'space')
    .sort((a, b) => a.accuracy - b.accuracy)[0]
  if (worstCat && worstCat.accuracy < 94) {
    out.push({
      title: `${worstCat.label} are your weakest class`,
      detail: `${worstCat.accuracy.toFixed(1)}% accuracy over ${worstCat.attempts} keystrokes. Precision Protocol and Code Breaker train this directly.`,
      focus: [],
    })
  }
  if (r.capitalization && r.capitalization.accuracy < 92) {
    out.push({
      title: 'Capitalisation slips',
      detail: `${r.capitalization.accuracy.toFixed(0)}% accuracy on capital letters — practise the Shift timing in Precision Protocol.`,
      focus: [],
    })
  }
  const rw = r.repeatedWords[0]
  if (rw) {
    out.push({
      title: `Repeated misspelling: “${rw.word}”`,
      detail: `You have stumbled on this word ${rw.count} times. Type it five times in a row, slowly.`,
      focus: [...new Set(rw.word.toLowerCase().replace(/[^a-z]/g, '').split(''))].slice(0, 4),
    })
  }
  return out.slice(0, 5)
}

/** Build a short list of drill words for the given focus characters (used by the drill preview). */
export function drillPreview(focus: readonly string[], limit = 8): string[] {
  if (!focus.length) return []
  const f = focus.map((c) => c.toLowerCase())
  return BANK_WORDS.map((w) => ({ w, s: f.reduce((n, c) => n + (w.includes(c) ? 1 : 0), 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.w.length - b.w.length)
    .slice(0, limit)
    .map((x) => x.w)
}
