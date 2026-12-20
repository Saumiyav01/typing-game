import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { TypingCapture } from '../src/components/typing/TypingCapture'
import type { RawResult } from '../src/engine/session'
import { BlindfoldPlay } from '../src/modes/Blindfold'
import { CodeBreakerPlay } from '../src/modes/CodeBreaker'
import { NeuralRushPlay } from '../src/modes/NeuralRush'
import { PrecisionPlay } from '../src/modes/Precision'
import { TimeCollapsePlay } from '../src/modes/TimeCollapse'
import { WordInvasionPlay } from '../src/modes/WordInvasion'

afterEach(cleanup)

const ta = () => screen.getByLabelText('Typing input') as HTMLTextAreaElement
const press = (key: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(ta(), { key, ...init })
const typeText = (text: string) => {
  for (const ch of text) press(ch === '\n' ? 'Enter' : ch)
}
/** The currently displayed target text (PassageView labels itself with it). */
const shown = (c: HTMLElement) => c.querySelector('div.font-mono[aria-label]')!.getAttribute('aria-label')!

describe('TypingCapture input handling', () => {
  const setup = (active = true) => {
    const h = { onChar: vi.fn(), onBackspace: vi.fn(), onEnter: vi.fn(), onTab: vi.fn(), onEscape: vi.fn() }
    render(
      <TypingCapture active={active} {...h}>
        <div>area</div>
      </TypingCapture>,
    )
    return h
  }

  it('delivers printable keys once, including capitals, punctuation and space', () => {
    const h = setup()
    for (const k of ['a', 'B', '!', ' ', '{']) press(k)
    expect(h.onChar.mock.calls.map((c) => c[0])).toEqual(['a', 'B', '!', ' ', '{'])
  })
  it('ignores auto-repeat from a held key', () => {
    const h = setup()
    press('a')
    press('a', { repeat: true })
    press('a', { repeat: true })
    expect(h.onChar).toHaveBeenCalledTimes(1)
  })
  it('routes Backspace, Enter, Tab and Escape to their handlers and prevents default', () => {
    const h = setup()
    const ev = fireEvent.keyDown(ta(), { key: 'Tab' })
    expect(ev).toBe(false) // default prevented, focus stays in the game
    press('Backspace')
    press('Enter')
    press('Escape')
    expect(h.onTab).toHaveBeenCalledTimes(1)
    expect(h.onBackspace).toHaveBeenCalledTimes(1)
    expect(h.onEnter).toHaveBeenCalledTimes(1)
    expect(h.onEscape).toHaveBeenCalledTimes(1)
    expect(h.onChar).not.toHaveBeenCalled()
  })
  it('leaves browser shortcuts (Ctrl/Cmd combos) alone', () => {
    const h = setup()
    const notPrevented = fireEvent.keyDown(ta(), { key: 'r', ctrlKey: true })
    press('c', { metaKey: true })
    expect(notPrevented).toBe(true)
    expect(h.onChar).not.toHaveBeenCalled()
  })
  it('does nothing while inactive', () => {
    const h = setup(false)
    press('a')
    press('Backspace')
    expect(h.onChar).not.toHaveBeenCalled()
    expect(h.onBackspace).not.toHaveBeenCalled()
  })
  it('handles mobile keyboards through beforeinput (key = Unidentified)', () => {
    const h = setup()
    const input = (inputType: string, data?: string) => {
      const e = new InputEvent('beforeinput', { inputType, data, cancelable: true, bubbles: true })
      ta().dispatchEvent(e)
      return e
    }
    press('Unidentified')
    expect(h.onChar).not.toHaveBeenCalled()
    expect(input('insertText', 'q').defaultPrevented).toBe(true)
    expect(h.onChar).toHaveBeenLastCalledWith('q')
    input('deleteContentBackward')
    expect(h.onBackspace).toHaveBeenCalledTimes(1)
    input('insertLineBreak')
    expect(h.onEnter).toHaveBeenCalledTimes(1)
  })
  it('never double-counts a press delivered through both keydown and beforeinput', () => {
    const h = setup()
    press('x')
    ta().dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: 'x', cancelable: true }))
    expect(h.onChar).toHaveBeenCalledTimes(1)
  })
  it('blocks paste and other edits', () => {
    setup()
    const e = new InputEvent('beforeinput', { inputType: 'insertFromPaste', data: 'cheat', cancelable: true })
    ta().dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true)
    const p = new Event('paste', { cancelable: true })
    ta().dispatchEvent(p)
    expect(p.defaultPrevented).toBe(true)
  })
})

const base = { startLevel: 30, focus: [] as string[], onQuit: () => {} }

describe('game modes are playable end-to-end', () => {
  it('Neural Rush: types words, scores a combo, and finishes with recorded strokes', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<NeuralRushPlay {...base} config={{ duration: 30 }} onFinish={onFinish} />)
    for (let w = 0; w < 4; w++) {
      const word = container.querySelector('div.font-mono[aria-label]')!.getAttribute('aria-label')!.replace('␣', ' ')
      typeText(word)
    }
    press('Escape')
    expect(onFinish).toHaveBeenCalledTimes(1)
    const r = onFinish.mock.calls[0][0]
    expect(r.mode).toBe('neural-rush')
    expect(r.recorder.correct).toBeGreaterThan(10)
    expect(r.meta?.words).toBe(4)
    expect(r.meta?.maxCombo).toBe(4)
    expect(r.score).toBeGreaterThan(0)
    expect(r.completed).toBe(false)
  })
  it('Neural Rush: a wrong key breaks the combo', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<NeuralRushPlay {...base} config={{ duration: 30 }} onFinish={onFinish} />)
    const w1 = shown(container).replace('␣', ' ')
    typeText(w1)
    const w2 = shown(container).replace('␣', ' ')
    press(w2[0] === 'q' ? 'z' : 'q')
    press('Escape')
    expect(onFinish.mock.calls[0][0].recorder.strokes.some((s) => !s.ok)).toBe(true)
  })
  it('Code Breaker: clears three real snippets and reports them', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<CodeBreakerPlay {...base} config={{ lang: 'javascript', level: 'easy' }} onFinish={onFinish} />)
    for (let i = 0; i < 3; i++) typeText(shown(container))
    expect(onFinish).toHaveBeenCalledTimes(1)
    const r = onFinish.mock.calls[0][0]
    expect(r.completed).toBe(true)
    expect(r.meta?.snippets).toBe(3)
    expect(r.recorder.strokes.every((s) => s.ok)).toBe(true)
  })
  it('Code Breaker: Tab inserts indentation and errors must be fixed before advancing', async () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<CodeBreakerPlay {...base} config={{ lang: 'javascript', level: 'medium' }} onFinish={onFinish} />)
    const code = shown(container)
    expect(code).toContain('\n  ') // both medium JS snippets indent their second line
    const first = code.split('\n')[0]
    typeText(first + '\n')
    press('Tab') // two spaces of indentation
    expect(onFinish).not.toHaveBeenCalled()
    // finish the snippet with one deliberate error in the last char, then confirm it blocks completion
    const rest = code.slice(first.length + 1 + 2)
    typeText(rest.slice(0, -1) + (rest.endsWith('x') ? 'y' : 'x'))
    expect(screen.getByText(/Syntax errors remain/)).toBeTruthy()
    press('Backspace')
    typeText(rest.slice(-1))
    // the warning fades out (exit animation), and the snippet is now cleared → next snippet is shown
    await waitFor(() => expect(screen.queryByText(/Syntax errors remain/)).toBeNull())
    expect(shown(container)).not.toBe(code)
  })
  it('Time Collapse: strict typing clears fragments; the run ends on Esc with a score', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<TimeCollapsePlay {...base} config={{}} onFinish={onFinish} />)
    typeText(shown(container))
    typeText(shown(container))
    press('Escape')
    const r = onFinish.mock.calls[0][0]
    expect(r.mode).toBe('time-collapse')
    expect(r.meta?.cleared).toBe(2)
    expect(r.score).toBeGreaterThan(0)
  })
  it('Time Collapse: a wrong key is recorded but does not advance the cursor', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<TimeCollapsePlay {...base} config={{}} onFinish={onFinish} />)
    const t = shown(container)
    press(t[0] === 'z' ? 'q' : 'z')
    typeText(t)
    press('Escape')
    const r = onFinish.mock.calls[0][0]
    expect(r.recorder.strokes.filter((s) => !s.ok)).toHaveLength(1)
    expect(r.meta?.cleared).toBe(1)
  })
  it('Precision Protocol: needs Enter to submit and reports a grade', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<PrecisionPlay {...base} config={{ prompts: 4 }} onFinish={onFinish} />)
    for (let i = 0; i < 4; i++) {
      typeText(shown(container))
      press('Enter')
    }
    expect(onFinish).toHaveBeenCalledTimes(1)
    const r = onFinish.mock.calls[0][0]
    expect(r.meta?.grade).toBe('S')
    expect(r.completed).toBe(true)
    expect(r.score).toBeGreaterThan(700)
  })
  it('Precision Protocol: typos are penalised', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<PrecisionPlay {...base} config={{ prompts: 4 }} onFinish={onFinish} />)
    for (let i = 0; i < 4; i++) {
      const t = shown(container)
      typeText(t.slice(0, 3) + (t[3] === 'q' ? 'z' : 'q') + t.slice(4))
      press('Enter')
    }
    const r = onFinish.mock.calls[0][0]
    expect(r.meta?.uncorrected).toBe(4)
    expect(Number(r.meta?.penalty)).toBeGreaterThan(100)
    expect(r.meta?.grade).not.toBe('S')
  })
  it('Word Invasion renders a live arena and ends cleanly', () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    render(<WordInvasionPlay {...base} config={{}} onFinish={onFinish} />)
    expect(screen.getByText('Base shield')).toBeTruthy()
    press('a')
    press('Escape')
    expect(onFinish.mock.calls[0][0].mode).toBe('word-invasion')
    expect(onFinish.mock.calls[0][0].meta?.wave).toBe(1)
  })
  it('Blindfold: memorise → hide → recall → feedback with a similarity score', async () => {
    const onFinish = vi.fn<(r: RawResult) => void>()
    const { container } = render(<BlindfoldPlay {...base} config={{ tier: 0 }} onFinish={onFinish} />)
    const sentence = container.querySelector('p.font-display')!.textContent!
    press('Enter') // hide early
    expect(await screen.findByText(/Type it from memory/)).toBeTruthy()
    expect(container.textContent).not.toContain(sentence)
    typeText(sentence)
    press('Enter')
    expect(await screen.findByText(/Round 1 result/)).toBeTruthy()
    expect(container.textContent).toContain('100%')
    press('Escape')
    const r = onFinish.mock.calls[0][0]
    expect(r.meta?.recall).toBe(100)
    expect(r.recorder.strokes.length).toBe(sentence.length)
    expect(r.recorder.strokes.every((s) => s.ok)).toBe(true)
  })
})

describe('app shell', () => {
  it('renders the landing page with a working primary call to action', async () => {
    const { App } = await import('../src/App')
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    expect(await screen.findAllByText(/Start Playing/i)).not.toHaveLength(0)
    expect(screen.getAllByRole('link', { name: /Start Playing/i })[0].getAttribute('href')).toBe('/play')
  })
})
