import type { ComponentType } from 'react'
import type { ModeId } from '../engine/types'
import { MODE_IDS } from '../engine/types'
import type { ModeMeta, PlayProps, SetupProps } from './shared'
import { BlindfoldPlay, BlindfoldSetup, blindfoldDefaults } from './Blindfold'
import { CodeBreakerPlay, CodeBreakerSetup, codeBreakerDefaults } from './CodeBreaker'
import { NeuralRushPlay, NeuralRushSetup, neuralRushDefaults } from './NeuralRush'
import { PrecisionPlay, PrecisionSetup, precisionDefaults } from './Precision'
import { TimeCollapsePlay, timeCollapseDefaults } from './TimeCollapse'
import { WordInvasionPlay, wordInvasionDefaults } from './WordInvasion'

export interface ModeDef {
  meta: ModeMeta
  // each mode owns its config shape; the shell only passes it through
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  defaults: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Setup?: ComponentType<SetupProps<any>>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Play: ComponentType<PlayProps<any>>
}

export const MODES: Record<ModeId, ModeDef> = {
  'neural-rush': {
    meta: {
      id: 'neural-rush',
      name: 'Neural Rush',
      tagline: 'Words that learn you back.',
      description: 'A timed word stream whose vocabulary adapts to you in real time. Chain clean words to build a multiplier — one wrong key shatters it.',
      rules: ['Type each word and press Space to lock it in.', 'Clean words build a combo; every 5 adds +0.5× (max 5×).', 'The adaptive engine raises or lowers word difficulty after every word.'],
      icon: 'BrainCircuit',
      gradient: 'from-violet-500/30 to-cyan-400/10',
      pressure: false,
    },
    defaults: neuralRushDefaults,
    Setup: NeuralRushSetup,
    Play: NeuralRushPlay,
  },
  'code-breaker': {
    meta: {
      id: 'code-breaker',
      name: 'Code Breaker',
      tagline: 'Brackets, operators, indentation.',
      description: 'Type real Python, JavaScript, C, Java and SQL. Every symbol counts, and a snippet is only cleared when it is syntactically perfect.',
      rules: ['Three snippets per run in the language you choose.', 'Enter inserts a newline, Tab inserts two spaces.', 'Errors stay highlighted until you Backspace and fix them.'],
      icon: 'Terminal',
      gradient: 'from-emerald-400/25 to-sky-500/10',
      pressure: false,
    },
    defaults: codeBreakerDefaults,
    Setup: CodeBreakerSetup,
    Play: CodeBreakerPlay,
  },
  'time-collapse': {
    meta: {
      id: 'time-collapse',
      name: 'Time Collapse',
      tagline: 'Finish it before it vanishes.',
      description: 'Fragments appear with a shrinking countdown. Clear them before the bar empties — three lives, rising levels, a world that grows tense as time runs out.',
      rules: ['A wrong key costs 0.35 s and does not advance.', 'Every 4 clears raises the level and tightens the clock.', 'Run out of time on a fragment and you lose a life.'],
      icon: 'Hourglass',
      gradient: 'from-rose-500/30 to-orange-400/10',
      pressure: true,
    },
    defaults: timeCollapseDefaults,
    Play: TimeCollapsePlay,
  },
  precision: {
    meta: {
      id: 'precision',
      name: 'Precision Protocol',
      tagline: 'Accuracy outranks speed.',
      description: 'Dense sentences full of punctuation, numbers and capitals. Your score cubes your accuracy and punishes repeating the same mistake.',
      rules: ['Press Enter to submit each prompt once it is fully typed.', 'Missing the same key again costs 1.5× more each time.', 'Errors left uncorrected cost an extra 25 points each.'],
      icon: 'Crosshair',
      gradient: 'from-cyan-400/30 to-indigo-500/10',
      pressure: false,
    },
    defaults: precisionDefaults,
    Setup: PrecisionSetup,
    Play: PrecisionPlay,
  },
  'word-invasion': {
    meta: {
      id: 'word-invasion',
      name: 'Word Invasion',
      tagline: 'Defend the base, one word at a time.',
      description: 'Words fall toward your base. Type one to lock on and destroy it. Waves get faster and the vocabulary gets nastier.',
      rules: ['Start typing a word to lock onto it; finish it to destroy it.', 'A word that reaches the base damages your shield and breaks your combo.', 'Space releases a lock. Clearing a wave repairs 6 HP.'],
      icon: 'Rocket',
      gradient: 'from-fuchsia-500/30 to-violet-500/10',
      pressure: true,
    },
    defaults: wordInvasionDefaults,
    Play: WordInvasionPlay,
  },
  blindfold: {
    meta: {
      id: 'blindfold',
      name: 'Blindfold',
      tagline: 'See it. Lose it. Type it.',
      description: 'A sentence flashes briefly, then vanishes. Reproduce it from memory. Scored on similarity, completeness and how hard the memory task was.',
      rules: ['Five sentences, each shown for a shorter time.', 'No on-screen hints while you type.', 'Press Enter to submit; omissions and extra letters are aligned fairly.'],
      icon: 'EyeOff',
      gradient: 'from-amber-400/25 to-pink-500/10',
      pressure: false,
    },
    defaults: blindfoldDefaults,
    Setup: BlindfoldSetup,
    Play: BlindfoldPlay,
  },
}

export const MODE_LIST: ModeDef[] = MODE_IDS.map((id) => MODES[id])
export const isModeId = (s: string | undefined): s is ModeId => !!s && (MODE_IDS as string[]).includes(s)
