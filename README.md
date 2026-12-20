<div align="center">

<img src="docs/assets/banner.svg" alt="TYPEVERSE: every keystroke reveals your potential" width="100%">

<br>

![Status](https://img.shields.io/badge/status-playable-E9AFC2?style=flat-square&labelColor=20262D)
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

> **Status.** All six modes are playable, the analytics dashboard and landing page are built, and the project installs, type-checks, builds and passes its tests. A production build is committed in [`dist/`](dist) so you can try it without installing anything. See [Project status](#project-status) for the detail.

---

## Project status

This table describes the repository as inspected on the branch `feat/typeverse-complete`.

| Area | Status | What exists |
|---|---|---|
| Typing metrics | Done, tested | WPM, accuracy, per-second WPM curve, consistency, inter-key intervals (`src/engine/metrics.ts`) |
| Keystroke capture | Done, tested | Hidden-input capture that handles auto-repeat, backspace, mobile keyboards and paste blocking (`TypingCapture.tsx`) |
| Neural Rush | Playable | Word selection, combo, live adaptive level (`src/modes/NeuralRush.tsx`) |
| Code Breaker | Playable | Snippets for Python, JavaScript, C, Java and SQL at three levels, three per run |
| Time Collapse | Playable | Countdown fragments, 3 lives, levels, tension effects, YOLO tracking |
| Precision Protocol | Playable | Cubed-accuracy score, repeat-mistake penalty, per-class breakdown and grade |
| Word Invasion | Playable | `InvasionEngine` simulation rendered as a live arena |
| Blindfold | Playable | Memorise, hide, recall, with aligned scoring |
| Intelligence engine | Done, tested | Adaptive difficulty, weakness detection, typing profile, prediction, coach |
| Progression | Done, tested | XP curve, 17 achievements, missions, daily challenge, streaks, 6 themes |
| Persistence | Done, tested | Versioned `localStorage` store with defensive parsing, export and import |
| Landing page, Arena, Insights, Profile | Done | Hash-routed pages, charts, heat maps and an empty state that never shows fake data |
| Automated tests | 135 passing | Eight Vitest files in `tests/` (see [Testing](#testing-and-verification)) |
| Production build | Passing | `npm run build`, committed in `dist/` |
| Screenshots | None committed | Pages were rendered in headless Chrome to check they load, but no images are stored |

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
| **Neural Rush** | Words appear one at a time, and the vocabulary gets harder as you do well | Combo multiplier of +0.5x per 5 clean words, capped at 5x. A mistake breaks the combo. Milestones at 10, 20, 30, 50, 75 and 100. Run length of 30, 60 or 90 s. A targeted drill weights words toward weak keys | Playable |
| **Code Breaker** | Type real syntax, including brackets, operators and indentation | Python, JavaScript, C, Java and SQL, at easy, medium and hard levels. Three snippets per run, Tab types two spaces, and a snippet clears only when it is perfect | Playable |
| **Time Collapse** | Fragments disappear unless you finish them in time | 3 lives, 4 fragments per level, a time limit that depends on length and level, a 0.35 s penalty for a wrong key, and a tension value that rises as time runs out. Clearing a fragment on the last life with under 10% of the time left counts toward the YOLO badge | Playable |
| **Precision Protocol** | Accuracy counts for more than speed | Precision score from strokes and uncorrected errors: accuracy is cubed, a repeat miss of the same key costs 1.5x more each time, and each uncorrected error costs 25 points | Playable |
| **Word Invasion** | Words advance on your base and you type them to destroy them | Waves of growing size and speed, spawn interval by wave, base health of 100. Lock-on by prefix, and clearing a wave repairs 6 HP | Playable |
| **Blindfold** | A sentence is shown briefly, then hidden, and you retype it from memory | Similarity from edit distance, a memory-difficulty score from sentence length and display time. Five rounds with a shrinking glance time | Playable |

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
| Achievements | 17, in four tiers (bronze, silver, gold, legend), each computed from recorded sessions. Examples: Lightning Fingers (100 WPM in a run of at least 15 s), Perfectionist (100% accuracy over 40 or more keystrokes), Code Ninja (10 Code Breaker snippets), Consistency King (seven-day streak), YOLO (a last-life, last-moment Time Collapse clear) | `src/game/achievements.ts` |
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
├── index.html                  entry page
├── package.json  package-lock.json
├── tsconfig.json               strict TypeScript
├── vite.config.ts              React plugin, chunk splitting, Vitest settings
├── tailwind.config.js          theme tokens, fonts, keyframes
├── postcss.config.js
├── public/favicon.svg
├── dist/                       committed production build
├── docs/assets/banner.svg      README banner
├── tests/                      Vitest suites and helpers
└── src/
    ├── main.tsx  App.tsx  index.css
    ├── engine/                 typing and game logic (no React)
    │   ├── metrics.ts  chars.ts  types.ts  recorder.ts  session.ts
    │   ├── passage.ts  words.ts  combo.ts  adaptive.ts
    │   └── code.ts  timeCollapse.ts  precision.ts  invasion.ts  blindfold.ts
    ├── intelligence/           weakness.ts  dna.ts  predict.ts  coach.ts  analytics.ts
    ├── game/                   xp.ts  achievements.ts  missions.ts  streak.ts  themes.ts  rewards.ts
    ├── storage/                store.ts  types.ts
    ├── modes/                  six mode screens, registry.tsx, shared.tsx
    ├── pages/                  Landing, Arena, Insights, Profile, landing/ sections
    ├── components/
    │   ├── typing/             TypingCapture.tsx  PassageView.tsx
    │   ├── fx/                 Burst.tsx  ParticleField.tsx
    │   ├── game/               GameShell  ResultsScreen  DailyPanel  ComboBadge
    │   ├── charts/             Heatmap  KeyboardHeat  DnaRadar  DnaHelix  Sparkline
    │   └── ui/                 Button  GlassCard  ProgressBar  Stat  CountUp  icons
    ├── hooks/                  useRaf.ts  useRerender.ts  useThemeColors.ts
    └── lib/                    rng.ts  time.ts
```

---

## Quick start

**Prerequisites:** a current Node.js release and npm.

```bash
npm install
npm run dev         # http://localhost:5173
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # typecheck + production build into dist/
npm run preview     # serve the production build
```

### Prebuilt version

The production build is committed in [`dist/`](dist), so you can run the game without installing anything:

```bash
npx serve dist        # or: python -m http.server --directory dist 8080
```

Open the printed address. The build uses relative asset paths and hash routing (`#/play`, `#/insights`), so `dist/` also works from any static host, including a GitHub Pages sub-path. It is the output of `npm run build` at the commit that last touched it. After changing the source, run `npm run build` and commit `dist/` again so it does not go stale.

---

## Testing and verification

| Check | Status |
|---|---|
| Type check (`tsc --noEmit`) | Passing |
| Unit and component tests (`npm test`) | 135 passing in 8 files |
| Production build (`npm run build`) | Passing. The main chunk is about 157 kB, with charts, motion and React in separate chunks |
| Rendering in a real browser | Landing page, Arena, mode setup and Profile were rendered in headless Chrome without errors |
| Browser testing of full play and responsive layouts | Not done |
| Mobile devices | Not tested on real hardware |
| Input latency measurement | Not done |

What the tests cover:

- **Metrics:** WPM, accuracy, consistency and stroke aggregation.
- **Typing engine:** `Passage` and `Recorder`, strict and non-strict typing.
- **Adaptive difficulty:** the session rating, the live Elo update and the start-level recommendation.
- **Game rules:** combo, Time Collapse timing and scoring, Precision scoring, Blindfold alignment, the Word Invasion simulation and the Code Breaker content.
- **Intelligence:** weakness detection, regression and forecast, the typing profile, the coach and the analytics helpers.
- **Gamification:** XP and levels, achievements (including YOLO), missions, the daily challenge, streaks and the reward pipeline.
- **Persistence:** round trip, corrupted data, storage quota errors, export and import.
- **Components:** keyboard handling (auto-repeat, mobile `beforeinput`, cross-path de-duplication, paste blocking) and all six modes driven through real key events to a finished run.

---

## Limitations and known issues

- **Not hand-played in a browser.** The play-throughs are automated tests that send real key events. Only static screens were checked visually, so Insights with real data and the in-game animations have not been seen by a person.
- **Mobile is untested on devices.** Virtual-keyboard input (`beforeinput`, composition) is handled and unit-tested, but not verified on real phones.
- **No sound.**
- **No screenshots committed.** The README banner is a simple generated SVG.
- **Estimates, not guarantees.** The prediction module fits a straight line to past sessions, needs at least 5 sessions, and cannot forecast a change in practice habits.
- **Local data only.** Progress lives in one browser's `localStorage`. Clearing site data or switching browser starts a new profile. Use Profile > Export backup to move it.
- **No `LICENSE` file yet.**

---

## Roadmap

| Item | Status | Next step |
|---|---|---|
| Six modes, analytics, landing page, profile | Done | Play-test by hand and tune difficulty curves |
| Automated tests | Done | Add browser end-to-end tests |
| Screenshots and demo | Not started | Capture from the committed build |
| Sound effects | Not started | Optional, behind a setting |
| Cloud sync | Not planned | Would need a backend |

---

## References

- Edit distance (Levenshtein) for the Blindfold similarity score.
- Elo rating system, which inspired the live difficulty update.
- Empirical Bayes shrinkage and Beta priors, used to stabilise per-key error rates.
- Ordinary least squares regression, used for the trend and prediction module.
- Mihaly Csikszentmihalyi's flow concept, the source of the "flow channel" target for difficulty.
- The convention of five characters per word for WPM, standard in typing tests.

Tools used by the project: [React](https://react.dev/), [Vite](https://vite.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/), [Framer Motion](https://www.framer.com/motion/), [Lucide](https://lucide.dev/), [Vitest](https://vitest.dev/).

