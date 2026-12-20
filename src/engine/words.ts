import { clamp, pick, type Rng } from '../lib/rng'

const split = (s: string) => s.trim().split(/\s+/)

const EASY = split(`
the and for are but not you all can had her was one our out day get has him his how man new now old see two way who
boy did its let put say she too use code type fast keys flow time word game play move jump grid wave link note mind
star moon wind fire rain tree lamp road book hand blue gold sand wolf bird fish lake hill rock cold warm calm bold
dark glow spin dash rush beam core node data byte loop ping zone able echo gate half idea join kind last mark next
open pace quick read ride safe tide unit view walk year zero acid bolt cave dome edge fuel gift hope iron just keen
`)

const MEDIUM = split(`
planet signal rhythm bridge forest silver market anchor shadow engine thunder crystal harbor orbit pattern
velocity compass lantern horizon journey fiction quantum balance library network station digital pursuit
vintage whisper kingdom machine monitor science fortune captain gravity diamond element finally
imagine justice kitchen library morning nowhere outside planet quickly respond silence travels uniform
voltage weather yellowish zealous bandwidth cascade dynamic eclipse fabric granite hologram
impulse jackpot kernel lattice meteor nucleus oxygen paradox quartz radiant spectrum tangent
upgrade vector wizard xenon yonder zenith
`)

const HARD = split(`
asymmetric bureaucracy catastrophe deliberate extraordinary fluorescent gregarious hypothesis
incomprehensible juxtaposition kaleidoscope labyrinthine metamorphosis nonchalant onomatopoeia
paradigmatic quintessential rhapsodic synchronous thermodynamics unequivocal vulnerability
wholeheartedly xylophone zygomorphic acknowledgment bioluminescence claustrophobic dichotomy
electromagnetic fibonacci geopolitical heterogeneous idiosyncratic jeopardize knowledgeable
lexicographer microprocessor neurotransmitter obfuscation phenomenon questionnaire reverberation
sesquipedalian tchaikovsky ubiquitous vicissitude weltanschauung xenophobia yachtsman zeitgeist
asynchronous cryptography decentralized exponential hyperparameter interpolation quadrilateral
`)

export interface WordEntry {
  word: string
  difficulty: number
}

const RARE = new Set('qxzjkvwy')

/** 0–100 heuristic: length + awkward letters + non-letters + capitals. */
export function wordDifficulty(w: string): number {
  let d = (w.length - 2) * 5.2
  for (const c of w) {
    if (RARE.has(c.toLowerCase())) d += 4
    else if (c >= 'A' && c <= 'Z') d += 5
    else if (!/[a-z]/.test(c)) d += 9
  }
  return clamp(d, 0, 100)
}

const BANK: WordEntry[] = [...EASY, ...MEDIUM, ...HARD]
  .map((word) => ({ word, difficulty: wordDifficulty(word) }))
  .sort((a, b) => a.difficulty - b.difficulty)

export const WORD_BANK_SIZE = BANK.length
export const BANK_WORDS: readonly string[] = BANK.map((e) => e.word)

export function tierName(level: number): string {
  if (level < 20) return 'Novice'
  if (level < 40) return 'Fluent'
  if (level < 60) return 'Adept'
  if (level < 80) return 'Virtuoso'
  return 'Savant'
}

const TRAIL = [',', '.', ';', '!', '?', ':']

export interface PickOptions {
  /** characters the player is weak on; words containing them are favoured */
  focus?: readonly string[]
  /** recently used words to avoid repeating */
  recent?: readonly string[]
  rng?: Rng
}

/**
 * Pick a token whose difficulty sits near `level`. At higher levels tokens gain capitals,
 * trailing punctuation and digits so progression is not only "longer words".
 */
export function pickWord(level: number, opts: PickOptions = {}): string {
  const rng = opts.rng ?? Math.random
  const lv = clamp(level, 0, 100)
  // Map level → target base-word difficulty (words alone top out below 100).
  const target = clamp(lv * 0.75, 0, 80)
  let band = 10
  let pool: WordEntry[] = []
  while (pool.length < 10 && band < 100) {
    pool = BANK.filter((e) => Math.abs(e.difficulty - target) <= band)
    band += 8
  }
  if (opts.recent?.length) {
    const r = new Set(opts.recent)
    const fresh = pool.filter((e) => !r.has(e.word))
    if (fresh.length >= 4) pool = fresh
  }
  let word: string
  if (opts.focus && opts.focus.length) {
    const focus = opts.focus.map((c) => c.toLowerCase())
    const weighted: WordEntry[] = []
    for (const e of pool) {
      const hits = focus.reduce((n, c) => n + (e.word.includes(c) ? 1 : 0), 0)
      for (let i = 0; i < 1 + hits * 4; i++) weighted.push(e)
    }
    word = pick(weighted, rng).word
  } else {
    word = pick(pool, rng).word
  }
  if (lv >= 45 && rng() < (lv - 35) / 160) word = word[0].toUpperCase() + word.slice(1)
  if (lv >= 55 && rng() < (lv - 45) / 150) word += pick(TRAIL, rng)
  if (lv >= 75 && rng() < 0.12) word += String(Math.floor(rng() * 90) + 10)
  return word
}

/** Words for Word Invasion: tuned by wave rather than a continuous level. */
export function invasionWord(wave: number, rng: Rng = Math.random): string {
  return pickWord(clamp(8 + wave * 11, 8, 95), { rng })
}

// ---------------------------------------------------------------------------------------------
// Time Collapse fragments, Precision prompts and Blindfold sentences.
// ---------------------------------------------------------------------------------------------

export const FRAGMENTS: string[] = [
  'run the loop',
  'keep your focus',
  'signal received',
  'break the pattern',
  'hold the line',
  'every second counts',
  'steady hands win',
  'rewrite the rules',
  'light bends at the edge',
  'the clock is ticking',
  'trust your fingers',
  'speed without panic',
  'quiet minds type fast',
  'one more step forward',
  'chase the horizon line',
  'collapse is only a beginning',
  'patterns hide inside the noise',
  'precision beats raw speed',
  'the future arrives one key at a time',
  'build momentum and never look back',
  'calm breathing keeps the rhythm alive',
  'a single typo can unravel everything',
  'sharp reflexes turn pressure into power',
  'the machine learns from every mistake',
  'when the timer shrinks, focus expands',
  'rhythm is the quiet secret of fast typists',
  'fall behind and the whole system collapses',
]

export const PRECISION_PROMPTS: string[] = [
  'Mr. Okafor said, "Meet me at 7:45 sharp."',
  'Wait... was it 3.14, or 2.718? (Check twice!)',
  'Dr. Reyes ordered 12 kilograms of zinc, 8 of copper & 5 of tin.',
  'It\'s true: "quick" foxes jump over lazy dogs; however, few notice.',
  'Please ship item #4096 to Zürich-Nord by 18:30, not 19:30!',
  'Her formula, y = 3x² + 2x - 7, wasn\'t as hard as it looked.',
  'Error 404: page "not found" — try again later; or call 555-0142.',
  'The committee (all 11 members) voted 9-2 in favour; Jan abstained.',
  'Pack: tent, rope, 2 lamps, maps; & remember — never rush a summit.',
  'Quinn\'s jazz quartet played "Blue Monk" at 9:15 on Friday, May 3rd.',
  'He wrote: "if (x > 10 && y < 5) { go(); }" — then stopped, puzzled.',
  'Balance = $1,250.75; interest 4.5% per year, compounded monthly.',
]

export const BLINDFOLD_SENTENCES: string[] = [
  'The red kite climbed above the quiet harbor',
  'Seven silver coins rolled under the wooden stairs',
  'A patient fox watched the lantern fade at dawn',
  'Three small clouds drifted over the frozen lake',
  'Nobody noticed the clock stop at midnight in the library',
  'She folded the map twice and hid it inside her violin case',
  'Cold wind carried the smell of rain across the empty marketplace',
  'The engineer tested every bridge before the festival began',
  'Violet lightning flickered behind the distant mountain ridge tonight',
  'An old radio hummed a forgotten melody in the abandoned station',
  'Careful travelers learn that the shortest road is rarely the safest one',
  'Beneath the glowing city the river kept its ancient and patient rhythm',
  'The astronomer wrote nineteen numbers on the window before sunrise arrived',
  'Every lantern along the quiet canal flickered when the ferry passed by',
  'A curious robot collected seventeen smooth stones from the silent shoreline during autumn',
  'Long after the festival ended the musicians kept playing beneath the crooked bridge',
  'When the power failed the entire neighborhood gathered on the rooftop to count stars',
  'The cartographer insisted that the missing island appeared only when nobody was looking for it',
]

export interface Phrase {
  text: string
  difficulty: number
}

const PHRASES: Phrase[] = FRAGMENTS.map((text) => ({ text, difficulty: clamp(text.length * 2.2, 0, 100) })).sort(
  (a, b) => a.difficulty - b.difficulty,
)

export function pickFragment(level: number, rng: Rng = Math.random, recent: readonly string[] = []): string {
  const target = clamp(level, 0, 100)
  let band = 14
  let pool: Phrase[] = []
  while (pool.length < 3 && band < 120) {
    pool = PHRASES.filter((p) => Math.abs(p.difficulty - target) <= band && !recent.includes(p.text))
    band += 10
  }
  if (!pool.length) pool = PHRASES
  return pick(pool, rng).text
}
