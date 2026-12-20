<div align="center">

<img src="docs/assets/banner.svg" alt="TYPEVERSE: every keystroke reveals your potential" width="100%">

<br>

![Status](https://img.shields.io/badge/status-work%20in%20progress-E9AFC2?style=flat-square&labelColor=20262D)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-UI-149ECA?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-build-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-styling-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer%20Motion-animation-0055FF?style=flat-square&logo=framer&logoColor=white)

**TYPEVERSE is a browser typing game whose game logic and typing-analysis engine run entirely on your device.**<br>
No server, no account and no API key is needed to play or to get feedback.

[Overview](#overview) ·
[Project status](#project-status) ·
[Architecture](#architecture) ·
[Game modes](#game-modes) ·
[Intelligence engine](#intelligence-engine) ·
[Gamification](#gamification-and-persistence) ·
[Structure](#project-structure) ·
[Quick start](#quick-start) ·
[Testing](#testing-and-verification) ·
[Limitations](#limitations-and-known-issues) ·
[Roadmap](#roadmap) ·
[References](#references)

</div>

---

## Overview

### The problem

Most typing sites report the same few numbers (WPM and accuracy) and leave the player to work out what to practise. They also tend to offer one activity: type a passage against a timer.

### What TYPEVERSE does

TYPEVERSE records every keystroke of a session (which key was expected, which key was typed, and when) and uses that record for three things:

1. **Game modes.** Six modes with different rules: a combo-based word run, code snippets in five languages, a survival mode with expiring text, an accuracy mode, an arcade defence game and a memory mode.
2. **Analysis.** A set of local, deterministic and explainable algorithms that find weak keys, build a profile of the player, adapt difficulty, fit a trend line, and write feedback after each session.
3. **Progression.** XP, levels, achievements, daily missions, streaks and unlockable colour themes, all derived from recorded sessions.

### Design principles

- **Local first.** Everything is computed in the browser and saved in `localStorage`. An external language model is not used anywhere.
- **Explainable.** The scoring code cites its formulas and weights in comments, and the engine returns the factors behind each number.
- **Honest about uncertainty.** A trend fitted to four sessions is reported with its confidence. A measure with no data is `null`, not a made-up value.

> **Read this first.** The repository is an unfinished work in progress. The engine and intelligence layers are written, but the application shell is missing, so **the project cannot be started yet**. See [Project status](#project-status) for exactly what exists.

---

## Project status

This table describes the repository as inspected: one commit, `WIP: save partial TYPEVERSE implementation`, on the branch `feat/typeverse-complete`, with 51 tracked files and about 3,800 lines of TypeScript, TSX and CSS.

| Area | Status | What exists |
|---|---|---|
| Typing metrics | Written, untested | WPM, accuracy, per-second WPM curve, consistency, inter-key intervals (`src/engine/metrics.ts`) |
| Keystroke capture | Written, untested | Hidden-input capture that handles auto-repeat, backspace and mobile keyboards (`TypingCapture.tsx`) |
| Neural Rush | **Game logic and screen written** | Word selection, combo, live adaptive level, setup and play screen (`src/modes/NeuralRush.tsx`) |
| Code Breaker | Engine only | Snippet bank for Python, JavaScript, C, Java and SQL at three levels (`src/engine/code.ts`). No screen |
| Time Collapse | Engine only | Time limits, lives, scoring, tension curve (`src/engine/timeCollapse.ts`). No screen |
| Precision Protocol | Engine only | Precision scoring (`src/engine/precision.ts`). No screen |
| Word Invasion | Engine only | `InvasionEngine` class, waves, health (`src/engine/invasion.ts`). No screen |
| Blindfold | Engine only | Edit-distance similarity, round scoring (`src/engine/blindfold.ts`). No screen |
| Intelligence engine | Written, untested | Adaptive difficulty, weakness detection, typing profile, prediction, coach |
| Progression | Written, untested | XP curve, 16 achievements, missions, streaks, 6 themes |
| Persistence | Written, untested | Versioned `localStorage` store with defensive parsing |
| Landing page, router, dashboard, charts | **Not started** | No `src/main.tsx`, no app component, no pages, no chart components |
| Automated tests | **None** | Vitest is configured, but there is no `tests/` folder |
| Production build | **Not possible yet** | `index.html` loads `/src/main.tsx`, which does not exist, and `package.json` declares no dependencies |
| Screenshots | None | Nothing has been run in a browser |

Status labels in this README:

| Label | Meaning |
|---|---|
| Written, untested | The code exists. It has not been type-checked, built or tested, because the project cannot yet install or build |
| Engine only | The rules and scoring exist, with no playable screen |
| Not started | No code exists |

---

## Architecture

### Data flow

Every game mode feeds the same pipeline. A mode produces keystrokes, the recorder turns them into one `SessionRecord`, and that record drives both the progression system and the analysis.

```mermaid
flowchart LR
    K["Keyboard or mobile input"] --> C["TypingCapture<br/>hidden input, key-repeat filter"]
    C --> M["Game mode<br/>engine + screen"]
    M --> R["Recorder<br/>strokes with timestamps"]
    R --> B["buildSession()<br/>SessionRecord"]
    B --> S[("Store<br/>localStorage 'typeverse:v1'")]
    S --> P["applySession()<br/>XP, achievements, missions, streak"]
    S --> I["Intelligence<br/>weakness, profile, prediction"]
    B --> H["Coach<br/>feedback for the latest session"]
    I --> H
    A["Adaptive difficulty"] -. "live level" .-> M
```

### Layers

| Layer | Folder | Responsibility |
|---|---|---|
| Input | `src/components/typing/` | Captures keystrokes once each, renders the passage with per-character state |
| Engine | `src/engine/` | Pure game and typing logic: metrics, passages, words, combo, mode rules, recorder, session builder, adaptive difficulty |
| Intelligence | `src/intelligence/` | Weakness detection, typing profile, prediction, coach |
| Game systems | `src/game/` | XP, achievements, missions, streaks, themes, reward application |
| Storage | `src/storage/` | Session and profile types, versioned store, `sanitize()` |
| UI | `src/components/`, `src/modes/` | Reusable parts (buttons, cards, bursts, particle field) and mode screens |
| Utilities | `src/lib/`, `src/hooks/` | Seeded random numbers, time helpers, animation-frame and re-render hooks |

The engine and intelligence layers contain no React code, so they can be tested without a browser.

### Input handling

`TypingCapture` is the single entry point for keyboard input. It keeps a hidden text area focused and holds a zero-width sentinel character in it so that mobile keyboards still emit Backspace. On desktop, `keydown` is the authority and auto-repeat events are ignored, so a held key is not counted as several keystrokes.

---

## Game modes

| Mode | Idea | Rules in the code | Screen |
|---|---|---|---|
| **Neural Rush** | Words appear one at a time, and the vocabulary gets harder as you do well | Combo multiplier of +0.5x per 5 clean words, capped at 5x. A mistake breaks the combo. Milestones at 10, 20, 30, 50, 75 and 100. Run length of 30, 60 or 90 s | Written |
| **Code Breaker** | Type real syntax, including brackets, operators and indentation | Python, JavaScript, C, Java and SQL, at easy, medium and hard levels | Not yet |
| **Time Collapse** | Fragments disappear unless you finish them in time | 3 lives, 4 fragments per level, a time limit that depends on length and level, a 0.35 s penalty for a wrong key, and a tension value that rises as time runs out | Not yet |
| **Precision Protocol** | Accuracy counts for more than speed | Precision score from strokes and uncorrected errors | Not yet |
| **Word Invasion** | Words advance on your base and you type them to destroy them | Waves of growing size and speed, spawn interval by wave, base health of 100 | Not yet |
| **Blindfold** | A sentence is shown briefly, then hidden, and you retype it from memory | Similarity from edit distance, a memory-difficulty score from sentence length and display time | Not yet |

---

## Intelligence engine

All of this is ordinary statistics and rule-based logic that runs locally. It is not a neural network and it does not call an external model.

| Component | File | Method |
|---|---|---|
| **Adaptive difficulty** | `src/engine/adaptive.ts` | A session rating from 0 to 100 is a weighted sum of five normalised factors: speed 0.30, accuracy 0.30, error rate 0.15, completion time 0.10 and history 0.15. Weights are re-normalised over the factors available, and the result lists each factor's share. During play an Elo-style update, `level += K x (outcome - flowThreshold)`, moves the level so the player succeeds about 72% of the time |
| **Weakness detection** | `src/intelligence/weakness.ts` | Each key's miss rate is shrunk toward the player's overall rate with a Beta prior (empirical Bayes, prior strength 8). Keys are ranked by a one-sided z-score and only flagged with at least 6 attempts. It also reports letter confusions (for example expecting `e` and typing `r`), weak bigrams, weak character categories, repeated word misses and capitalisation accuracy |
| **Typing profile** | `src/intelligence/dna.ts` | Six measured axes from 0 to 100: speed, precision, consistency, rhythm, reaction and pressure. An axis with no data is `null`. It also derives a rule-based archetype and a short signature string |
| **Prediction** | `src/intelligence/predict.ts` | Ordinary least squares on the session index, with a prediction interval and a confidence level, plus a Pearson correlation between speed and accuracy. Results are estimates and carry their confidence |
| **Coach** | `src/intelligence/coach.ts` | Deterministic rules compare the latest session with the player's previous ones, in the same mode when there are enough, and cite the numbers behind each observation |

**Metric definitions** (`src/engine/metrics.ts`):

- WPM is correct characters divided by 5, per minute.
- Accuracy is the share of forward keystrokes that were correct. An empty run counts as 100.
- Consistency is 100 x (1 - coefficient of variation) of the per-second speed curve, falling back to inter-key intervals for very short runs.

---

## Gamification and persistence

| Feature | Details | File |
|---|---|---|
| XP and levels | XP needed to reach level L is `round(120 x (L - 1)^1.55)`. Each mode has an XP multiplier | `src/game/xp.ts` |
| Achievements | 16, in four tiers (bronze, silver, gold, legend), each computed from recorded sessions. Examples: Lightning Fingers (100 WPM in a run of at least 15 s), Perfectionist (100% accuracy over 40 or more keystrokes), Code Ninja (10 Code Breaker snippets), Consistency King (seven-day streak) | `src/game/achievements.ts` |
| Daily missions | Three missions per local day, picked deterministically from a pool of 10 by a seeded generator | `src/game/missions.ts` |
| Daily challenge | A per-day challenge with a mode, a minimum WPM and a minimum accuracy | `src/game/missions.ts` |
| Streaks | Current and longest streak from the days with at least one session | `src/game/streak.ts` |
| Themes | Six colour themes unlocked at levels 1, 3, 6, 9, 12 and 15 | `src/game/themes.ts` |
| Persistence | Versioned (`v: 1`) store in `localStorage` under `typeverse:v1`, capped at 600 sessions. Malformed saved data is discarded instead of crashing | `src/storage/` |

Achievements and missions only read recorded sessions, so nothing unlocks without matching gameplay.

---

## Project structure

```text
typing-game/
├── index.html                  entry page (loads /src/main.tsx, which is not written yet)
├── package.json                scripts only, no dependencies declared yet
├── tsconfig.json               strict TypeScript
├── vite.config.ts              React plugin, chunk splitting, Vitest settings
├── tailwind.config.js          theme tokens, fonts, keyframes
├── postcss.config.js
├── public/favicon.svg
└── src/
    ├── index.css
    ├── engine/                 typing and game logic (no React)
    │   ├── metrics.ts  chars.ts  types.ts  recorder.ts  session.ts
    │   ├── passage.ts  words.ts  combo.ts  adaptive.ts
    │   └── code.ts  timeCollapse.ts  precision.ts  invasion.ts  blindfold.ts
    ├── intelligence/           weakness.ts  dna.ts  predict.ts  coach.ts
    ├── game/                   xp.ts  achievements.ts  missions.ts  streak.ts  themes.ts  rewards.ts
    ├── storage/                store.ts  types.ts
    ├── modes/                  NeuralRush.tsx  shared.tsx
    ├── components/
    │   ├── typing/             TypingCapture.tsx  PassageView.tsx
    │   ├── fx/                 Burst.tsx  ParticleField.tsx
    │   ├── game/               ComboBadge.tsx
    │   └── ui/                 Button  GlassCard  ProgressBar  Stat  icons
    ├── hooks/                  useRaf.ts  useRerender.ts
    └── lib/                    rng.ts  time.ts
```

---

## Quick start

> **The project cannot be installed and run in its current state.** `package.json` lists scripts but no dependencies, and the app entry file does not exist. These steps describe what is needed to get there. They have not been run.

**Prerequisites:** a current Node.js release and npm.

**What the source imports** (and so must be added to `package.json`):

| Package | Used for |
|---|---|
| `react`, `react-dom` | UI |
| `react-router-dom` | Routing (imported in the source) |
| `framer-motion` | Animation |
| `lucide-react` | Icons |
| `vite`, `@vitejs/plugin-react`, `typescript` | Build and type checking |
| `tailwindcss`, `postcss`, `autoprefixer` | Styling |
| `vitest`, `jsdom` | Tests (configured) |
| `@fontsource-variable/space-grotesk`, `@fontsource-variable/jetbrains-mono` | The font families named in the Tailwind config. These two are an inference from the font names |

`vite.config.ts` also reserves a chunk for `recharts`, but no source file imports it yet.

**Scripts already defined** in `package.json`:

```bash
npm run dev         # vite
npm run typecheck   # tsc --noEmit
npm run build       # tsc --noEmit && vite build
npm run preview     # vite preview
npm test            # vitest run
```

---

## Testing and verification

| Check | Status |
|---|---|
| Type check (`tsc --noEmit`) | Not run. Dependencies are not declared, so it cannot resolve imports |
| Production build | Not possible. `src/main.tsx` is missing |
| Unit tests | None written. `vite.config.ts` expects them in `tests/**/*.test.ts(x)` |
| Browser testing and responsive layout | Not done |
| Input latency measurement | Not done |

The pure-logic modules (`metrics`, `adaptive`, `weakness`, `predict`, `blindfold`, `streak`, `xp`, `store.sanitize`) are the best first targets for tests because they need no browser.

---

## Limitations and known issues

- **No runnable application.** There is no entry file, app component, router or page.
- **Five of six modes have no screen.** Their engines exist and are unplayed.
- **No dashboard.** The analytics layer produces data, and no chart or table shows it yet.
- **Nothing has been type-checked or tested**, so there may be compile errors and logic errors in the code that has been written.
- **Estimates, not guarantees.** The prediction module fits a straight line to past sessions. It cannot forecast a change in practice habits.
- **Local data only.** Progress lives in one browser's `localStorage`. Clearing site data or switching browser starts a new profile.
- **Single branch.** The only branch is `feat/typeverse-complete`.

---

## Roadmap

| Item | Status | Next step |
|---|---|---|
| Engine and intelligence modules | Written | Add unit tests, then type-check |
| Neural Rush screen | Written | Wire into the app shell and play-test |
| Application shell (entry, router, layout) | Not started | Write `src/main.tsx`, the app component and the routes |
| Dependencies in `package.json` | Not started | Declare the packages listed under [Quick start](#quick-start) |
| Five remaining mode screens | Not started | Build on the shared mode components |
| Landing page | Not started | After the shell exists |
| Analytics dashboard and charts | Not started | Choose a chart library and render the recorded data |
| Automated tests | Not started | Cover the pure-logic modules first |
| Screenshots and demo | Not started | Capture after the first playable build |

---

## References

- Edit distance (Levenshtein) for the Blindfold similarity score.
- Elo rating system, which inspired the live difficulty update.
- Empirical Bayes shrinkage and Beta priors, used to stabilise per-key error rates.
- Ordinary least squares regression, used for the trend and prediction module.
- Mihaly Csikszentmihalyi's flow concept, the source of the "flow channel" target for difficulty.
- The convention of five characters per word for WPM, standard in typing tests.

Tools used by the project: [React](https://react.dev/), [Vite](https://vite.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/), [Framer Motion](https://www.framer.com/motion/), [Lucide](https://lucide.dev/), [Vitest](https://vitest.dev/).

The repository has no `LICENSE` file yet. Add one before others reuse the code.
