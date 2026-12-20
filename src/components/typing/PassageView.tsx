import { memo } from 'react'

interface Props {
  target: string
  typed: string
  /** monospace code styling and visible line breaks */
  code?: boolean
  /** show the expected char of a wrong key in the error tint */
  className?: string
  /** hide upcoming text (Blindfold) */
  hidden?: boolean
}

/**
 * Character-by-character renderer. Only CSS classes change per keystroke: the most recent
 * character gets a one-shot "pop" (correct) or "nudge" (wrong) animation, so feedback is
 * instant and never blocks the main thread.
 */
function PassageViewBase({ target, typed, code = false, className = '', hidden = false }: Props) {
  const nodes = []
  for (let i = 0; i < target.length; i++) {
    const ch = target[i]
    const isTyped = i < typed.length
    const ok = isTyped && typed[i] === ch
    const isCur = i === typed.length
    const isLast = i === typed.length - 1
    let cls = 'tv-ch '
    if (hidden) cls += 'text-transparent bg-ink-600/60 rounded-sm'
    else if (!isTyped) cls += 'text-slate-500'
    else if (ok) cls += isLast ? 'text-white tv-pop' : 'text-white'
    else cls += isLast ? 'text-bad bg-bad/20 rounded-sm tv-nudge' : 'text-bad bg-bad/20 rounded-sm'
    if (isCur && !hidden) cls += ' tv-caret'
    if (ch === '\n') {
      nodes.push(
        <span key={i} className={cls + ' opacity-70'}>
          {'↵'}
          {'\n'}
        </span>,
      )
    } else if (ch === ' ' && isTyped && !ok) {
      nodes.push(
        <span key={i} className={cls}>
          {typed[i] === ' ' ? ' ' : typed[i]}
        </span>,
      )
    } else {
      nodes.push(
        <span key={i} className={cls}>
          {ch}
        </span>,
      )
    }
  }
  return (
    <div
      className={`whitespace-pre-wrap break-words font-mono leading-relaxed ${code ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'} ${className}`}
      aria-label={hidden ? 'Hidden text' : target}
    >
      {nodes}
    </div>
  )
}

export const PassageView = memo(PassageViewBase)
