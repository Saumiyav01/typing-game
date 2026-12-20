import type { CharCategory } from './types'

const PUNCT = new Set(".,;:!?'\"-–—…`")

export function charCategory(ch: string): CharCategory {
  if (ch === ' ' || ch === '\n' || ch === '\t') return 'space'
  if (ch >= 'a' && ch <= 'z') return 'letter'
  if (ch >= 'A' && ch <= 'Z') return 'upper'
  if (ch >= '0' && ch <= '9') return 'digit'
  if (PUNCT.has(ch)) return 'punct'
  return 'symbol'
}

export const CATEGORY_LABEL: Record<CharCategory, string> = {
  letter: 'Lowercase letters',
  upper: 'Capitals',
  digit: 'Numbers',
  punct: 'Punctuation',
  symbol: 'Symbols & brackets',
  space: 'Spaces & line breaks',
}

export function displayChar(ch: string): string {
  if (ch === ' ') return 'Space'
  if (ch === '\n') return 'Enter'
  if (ch === '\t') return 'Tab'
  return ch
}
