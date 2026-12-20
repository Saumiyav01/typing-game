import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

export interface TypingHandlers {
  onChar: (ch: string) => void
  onBackspace?: () => void
  onEnter?: () => void
  onTab?: () => void
  onEscape?: () => void
}

interface Props extends TypingHandlers {
  active: boolean
  children: ReactNode
  className?: string
  /** label shown while the hidden input is not focused */
  idleLabel?: string
}

/** A zero-width character keeps the hidden textarea non-empty so mobile keyboards can emit Backspace. */
const SENTINEL = '\u200b'

/**
 * The one place keyboard input enters the app.
 *
 * Desktop: `keydown` is authoritative — printable keys are handled once (auto-repeat ignored),
 * default is prevented, so nothing is inserted into the textarea and nothing is double counted.
 * Mobile / IME: virtual keyboards report key="Unidentified", so `beforeinput` and
 * `compositionend` carry the text instead. A 40 ms cross-path de-dup guarantees one event per press
 * even on browsers that fire both paths, without ever swallowing a genuine double letter.
 *
 * The component never re-renders on keystrokes: handlers live in a ref and game state belongs
 * to the caller, which keeps input latency independent of any animation.
 */
export function TypingCapture({ active, children, className = '', idleLabel = 'Click here or press a key to focus', ...handlers }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const h = useRef<TypingHandlers>(handlers)
  h.current = handlers
  const last = useRef<{ ch: string; t: number; src: 'key' | 'input' }>({ ch: '', t: 0, src: 'key' })
  const [focused, setFocused] = useState(false)

  const emitChar = useCallback((ch: string, src: 'key' | 'input') => {
    const t = performance.now()
    // Only the *same press arriving through two different paths* (keydown + beforeinput) is a duplicate.
    // Two genuine presses of the same key come through the same path and are always counted.
    if (last.current.ch === ch && last.current.src !== src && t - last.current.t < 40) return
    last.current = { ch, t, src }
    h.current.onChar(ch)
  }, [])

  const focus = useCallback(() => ref.current?.focus({ preventScroll: true }), [])

  useEffect(() => {
    if (active) focus()
  }, [active, focus])

  useEffect(() => {
    const ta = ref.current
    if (!ta) return
    const reset = () => {
      ta.value = SENTINEL
      ta.setSelectionRange(ta.value.length, ta.value.length)
    }
    reset()

    const onBeforeInput = (e: InputEvent) => {
      if (e.isComposing) return
      switch (e.inputType) {
        case 'insertText':
          e.preventDefault()
          for (const ch of e.data ?? '') emitChar(ch, 'input')
          break
        case 'deleteContentBackward':
        case 'deleteWordBackward':
          e.preventDefault()
          h.current.onBackspace?.()
          break
        case 'insertLineBreak':
        case 'insertParagraph':
          e.preventDefault()
          h.current.onEnter?.()
          break
        default:
          if (e.inputType !== 'insertCompositionText') e.preventDefault() // paste, drop, undo, …
      }
    }
    const onCompositionEnd = (e: CompositionEvent) => {
      for (const ch of e.data ?? '') emitChar(ch, 'input')
      reset()
    }
    const onPaste = (e: ClipboardEvent) => e.preventDefault()
    ta.addEventListener('beforeinput', onBeforeInput)
    ta.addEventListener('compositionend', onCompositionEnd)
    ta.addEventListener('paste', onPaste)
    return () => {
      ta.removeEventListener('beforeinput', onBeforeInput)
      ta.removeEventListener('compositionend', onCompositionEnd)
      ta.removeEventListener('paste', onPaste)
    }
  }, [emitChar])

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!active || e.nativeEvent.isComposing) return
    if ((e.ctrlKey || e.metaKey) && !e.getModifierState('AltGraph')) return // leave browser shortcuts alone
    switch (e.key) {
      case 'Backspace':
        e.preventDefault()
        h.current.onBackspace?.()
        return
      case 'Enter':
        e.preventDefault()
        if (!e.repeat) h.current.onEnter?.()
        return
      case 'Tab':
        e.preventDefault()
        if (!e.repeat) h.current.onTab?.()
        return
      case 'Escape':
        h.current.onEscape?.()
        return
    }
    if (e.key.length === 1) {
      e.preventDefault()
      if (e.repeat) return // a held key must not type a run of characters
      emitChar(e.key, 'key')
    }
  }

  return (
    <div className={`relative ${className}`} onMouseDown={(e) => { e.preventDefault(); focus() }} onTouchStart={focus}>
      <textarea
        ref={ref}
        aria-label="Typing input"
        className="absolute left-0 top-0 h-px w-px resize-none opacity-0"
        style={{ fontSize: 16 }}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        inputMode="text"
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        tabIndex={0}
      />
      {children}
      {active && !focused && (
        <button
          type="button"
          onClick={focus}
          className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-void/70 text-sm font-medium text-slate-200 backdrop-blur-sm"
        >
          {idleLabel}
        </button>
      )}
    </div>
  )
}
