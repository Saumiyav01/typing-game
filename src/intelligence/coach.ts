import { mean } from '../lib/rng'
import { ratingOfSession } from '../engine/adaptive'
import { charCategory, displayChar } from '../engine/chars'
import type { SessionRecord } from '../engine/types'
import type { WeaknessReport } from './weakness'

export interface Insight {
  tone: 'win' | 'warn' | 'tip' | 'info'
  text: string
  /** higher = shown first */
  priority: number
}

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0)

/**
 * Typing coach: deterministic, local, explainable. It compares the latest session with a
 * baseline of the player's previous sessions (same mode when there are enough) and emits the
 * handful of observations that actually matter, each citing the numbers behind it.
 */
export function coach(latest: SessionRecord, previous: readonly SessionRecord[], weaknesses?: WeaknessReport): Insight[] {
  const out: Insight[] = []
  const prev = [...previous].filter((s) => s.id !== latest.id).sort((a, b) => b.startedAt - a.startedAt)
  const sameMode = prev.filter((s) => s.mode === latest.mode).slice(0, 5)
  const base = sameMode.length >= 2 ? sameMode : prev.slice(0, 5)
  const scope = sameMode.length >= 2 ? 'in this mode' : 'across modes'

  if (base.length) {
    const bw = mean(base.map((s) => s.wpm))
    const ba = mean(base.map((s) => s.accuracy))
    const dw = pct(latest.wpm, bw)
    const da = latest.accuracy - ba
    if (dw >= 6 && da <= -2.5) {
      out.push({ tone: 'warn', priority: 90, text: `Your speed increased by ${dw.toFixed(0)}%, but your accuracy dropped by ${Math.abs(da).toFixed(1)}%. You are trading precision for pace — ease off slightly.` })
    } else if (dw >= 6 && da >= -1) {
      out.push({ tone: 'win', priority: 88, text: `Speed up ${dw.toFixed(0)}% ${scope} with accuracy holding (${da >= 0 ? '+' : ''}${da.toFixed(1)}%). That is real improvement, not just risk-taking.` })
    } else if (dw <= -8) {
      out.push({ tone: 'info', priority: 60, text: `Speed is ${Math.abs(dw).toFixed(0)}% below your recent average ${scope}. One slow run is noise; two in a row means rest or a warm-up.` })
    } else if (da >= 2.5) {
      out.push({ tone: 'win', priority: 70, text: `Accuracy improved by ${da.toFixed(1)}% compared with your recent sessions ${scope}.` })
    }

    // Reaction vs accuracy
    const baseRt = base.filter((s) => s.reactionMs !== null).map((s) => s.reactionMs as number)
    if (latest.reactionMs !== null && baseRt.length >= 2) {
      const rtChange = pct(latest.reactionMs, mean(baseRt))
      if (rtChange >= 12 && latest.accuracy >= 95) {
        out.push({ tone: 'tip', priority: 72, text: `Your accuracy is strong (${latest.accuracy.toFixed(0)}%), but your reaction time is slowing — ${latest.reactionMs} ms vs ${mean(baseRt).toFixed(0)} ms usually. Read one word ahead.` })
      } else if (rtChange <= -12) {
        out.push({ tone: 'win', priority: 55, text: `Reactions are ${Math.abs(rtChange).toFixed(0)}% faster than usual (${latest.reactionMs} ms to first key).` })
      }
    }
  } else {
    out.push({ tone: 'info', priority: 50, text: `First session logged: ${latest.wpm.toFixed(0)} WPM at ${latest.accuracy.toFixed(0)}% accuracy. Play a few more and I can start spotting trends.` })
  }

  // Punctuation / symbols under pressure
  const punctMiss = latest.catStats.punct.miss + latest.catStats.symbol.miss
  const punctN = latest.catStats.punct.n + latest.catStats.symbol.n
  if (punctN >= 12) {
    const acc = (1 - punctMiss / punctN) * 100
    if (acc < 88) {
      out.push({
        tone: 'warn',
        priority: latest.pressure ? 85 : 74,
        text: latest.pressure
          ? `You consistently struggle with punctuation under time pressure (${acc.toFixed(0)}% on ${punctN} symbols). Practise them in Precision Protocol where the clock is off.`
          : `Punctuation & symbols are costing you: ${acc.toFixed(0)}% accuracy on ${punctN} keystrokes.`,
      })
    }
  }

  // Rhythm
  if (latest.ikiMean > 0 && latest.chars >= 40) {
    const cv = latest.ikiStd / latest.ikiMean
    if (cv > 0.95) {
      out.push({ tone: 'tip', priority: 66, text: `Your typing rhythm is irregular (keystroke-gap variation ${(cv * 100).toFixed(0)}%). Try maintaining consistent bursts instead of sprint-and-stall.` })
    } else if (cv < 0.5) {
      out.push({ tone: 'win', priority: 52, text: `Very even rhythm this run (gap variation ${(cv * 100).toFixed(0)}%). Metronome-grade cadence.` })
    }
  }

  // Fatigue / warm-up within the session
  const s = latest.wpmSeries
  if (s.length >= 20) {
    const half = Math.floor(s.length / 2)
    const first = mean(s.slice(3, half))
    const second = mean(s.slice(half))
    if (first > 0 && pct(second, first) <= -12) out.push({ tone: 'tip', priority: 64, text: `You faded in the second half (${Math.abs(pct(second, first)).toFixed(0)}% slower). Pace yourself — start 5% slower and finish stronger.` })
    else if (first > 0 && pct(second, first) >= 12) out.push({ tone: 'info', priority: 40, text: `You warmed up well: the second half was ${pct(second, first).toFixed(0)}% faster than the first.` })
  }

  // Personal best
  const bestBefore = prev.filter((x) => x.mode === latest.mode).reduce((m, x) => Math.max(m, x.wpm), 0)
  if (prev.some((x) => x.mode === latest.mode) && latest.wpm > bestBefore && latest.chars >= 40) {
    out.push({ tone: 'win', priority: 95, text: `New personal best in this mode: ${latest.wpm.toFixed(0)} WPM (previous ${bestBefore.toFixed(0)}).` })
  }

  // This session's worst key (needs a few attempts)
  const worst = Object.entries(latest.keyStats)
    .filter(([k, v]) => v.n >= 4 && v.miss / v.n >= 0.3 && k.length === 1)
    .sort((a, b) => b[1].miss / b[1].n - a[1].miss / a[1].n)[0]
  if (worst) {
    const [k, v] = worst
    const conf = Object.entries(latest.confusions).filter(([c]) => c.startsWith(`${k}>`) || c.toLowerCase().startsWith(`${k}>`)).sort((a, b) => b[1] - a[1])[0]
    out.push({
      tone: 'tip',
      priority: 68,
      text: `“${displayChar(k)}” was your trouble key: ${v.miss} of ${v.n} attempts missed${conf ? `, mostly by hitting “${displayChar(conf[0].split('>')[1])}”` : ''}.`,
    })
  }

  // Long-run pattern from the weakness engine
  const top = weaknesses?.confusions[0]
  if (top && top.count >= 4 && charCategory(top.expected) === 'letter') {
    out.push({ tone: 'tip', priority: 58, text: `Over time you confuse “${displayChar(top.expected)}” with “${displayChar(top.typed)}” (${top.count} times). A targeted drill is waiting in Insights.` })
  }

  if (latest.accuracy >= 99 && latest.chars >= 40) out.push({ tone: 'win', priority: 80, text: `Near-flawless run: ${latest.accuracy.toFixed(1)}% accuracy over ${latest.chars} keystrokes.` })
  if (!latest.completed && latest.mode !== 'neural-rush' && latest.mode !== 'time-collapse' && latest.mode !== 'word-invasion') {
    out.push({ tone: 'info', priority: 30, text: 'You ended this run early — finishing runs gives the engine cleaner data.' })
  }

  const rating = ratingOfSession(latest)
  if (out.length < 2) out.push({ tone: 'info', priority: 10, text: `Session rating ${rating.toFixed(0)}/100 (speed, accuracy and error rate combined).` })

  return out.sort((a, b) => b.priority - a.priority).slice(0, 5)
}
