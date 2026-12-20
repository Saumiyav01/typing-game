# TYPEVERSE

> **Every keystroke reveals your potential.**

TYPEVERSE is a typing game and a typing-intelligence platform in one. It has six original game modes, and a local analytics engine that builds a profile of how *you* type, finds your weak keys, adapts difficulty, forecasts progress and coaches you after each run.

Everything runs in the browser. There is no backend, no account and no API key. Your data stays in `localStorage`.

## Screenshots

Screenshots are not committed yet. To capture them, run `npm run dev` and open the Landing page, the Arena, a game mode and the Insights dashboard.

## Features

### Six game modes (all playable)

| Mode | Mechanic |
|---|---|
| **Neural Rush** | Timed word stream whose vocabulary adapts after every word. Clean words build a combo multiplier (+0.5× per 5, max 5×). A wrong key breaks the combo. Higher levels add capitals, punctuation and digits. A *targeted drill* weights words toward your weak keys. |
| **Code Breaker** | Real Python, JavaScript, C, Java and SQL snippets at three difficulty levels. Symbols, brackets, operators and indentation count. `Enter` types a newline and `Tab` types two spaces. A snippet only clears when it is syntactically perfect. Three snippets per run. |
| **Time Collapse** | Fragments arrive with a shrinking countdown. Three lives, rising levels and streaks. A wrong key costs 0.35 s and does not advance. As time runs out the bar changes colour, a red vignette fades in and the screen shakes. |
| **Precision Protocol** | Dense sentences with punctuation, numbers and capitals. Accuracy is cubed in the score. Repeating the same mistake costs 1.5× more each time. Uncorrected errors cost extra. The results show a per-character-class breakdown and a grade (S–D). |
| **Word Invasion** | Arcade defence. Words fall toward your base. Type one to lock on and destroy it. Health, combo, score and escalating waves. Later waves are faster and use harder vocabulary. |
| **Blindfold** | A sentence flashes briefly, then vanishes. Type it from memory. Five rounds with shrinking glance time. Scored on Levenshtein similarity, completeness and memory difficulty. |

### Intelligence engine (`src/intelligence`, `src/engine/adaptive.ts`)

* **Typing DNA** is six measured axes: speed, precision, consistency, rhythm (inter-key-interval variation), reaction (stimulus to first key) and performance under time pressure. A rule-based archetype and a 12-letter signature (shown as a double helix) are derived from them. An axis with no data is shown as *not measured*, never as a made-up number.
* **Weakness detection**:
  * Per-key error rates are shrunk toward your global rate with a Beta prior (empirical Bayes) and ranked by z-score, so a key hit twice is not judged like a key hit 200 times.
  * Substitution confusions (for example `e → r`).
  * Difficult letter pairs, from bigram miss rates.
  * Per-class accuracy for letters, capitals, digits, punctuation and symbols.
  * Capitalisation slips and repeated misspelled words.
  * Concrete drill recommendations.
* **Adaptive difficulty**, in two stages:
  * A session *rating* is a transparent weighted sum of speed, accuracy, error rate, completion time and historical form (a recency-weighted average of past ratings). Weights re-normalise over the factors that are available.
  * A live Elo-style update, `level += K·(outcome − 0.72)`, runs after every word, so difficulty settles in a "flow" zone. Every adjustment is explained on screen.
* **Predictive analytics**:
  * An OLS regression over your sessions, with per-mode baselines removed.
  * It gives a next-session estimate with an 80 % Student-t prediction interval.
  * A trend is only called "improving" or "declining" when |t| ≥ 2. Otherwise it says *flat* or *unclear*.
  * It checks whether accuracy falls as speed rises, using the mode-adjusted WPM–accuracy correlation.
  * Confidence is labelled `insufficient`, `low` or `moderate`. It is never "reliable", and the UI says these are statistical estimates, not guarantees.
* **Typing coach** is deterministic local logic. After every run it compares you with your recent baseline and cites the numbers, for example *"Your speed increased by 12%, but your accuracy dropped by 4%."* It also covers punctuation under pressure, irregular rhythm, slowing reactions, fade-out in the second half and personal bests.

### Analytics dashboard (Insights)

All charts are computed from recorded sessions. With no data, the page says so instead of showing sample charts.

* WPM progression with a trend line and next-session forecast.
* Accuracy progression.
* Consistency, as a per-second speed curve plus a per-session trend.
* A 26-week daily activity heatmap.
* Error distribution (top substitutions) and accuracy by character class.
* A QWERTY weak-key heat map, plus ranked weak keys and difficult pairs.
* Performance comparison between modes.
* Personal bests and session history.

### Gamification

* XP and levels. Level thresholds follow `120·(level−1)^1.55`.
* 17 achievements with progress bars, including *Lightning Fingers* (100 WPM), *Perfectionist* (100 % accuracy), *Code Ninja* (10 snippets), *Consistency King* (7-day streak) and *YOLO* (clear a Time Collapse fragment on your last life with under 10 % of the time left).
* A daily challenge whose WPM bar is set from *your* recent average, and three daily missions. Both are seeded by the date and auto-claimed.
* Streaks, combo multipliers and personal records.
* Six unlockable themes.
* JSON export and import of your data.

## Tech stack

React 19 · TypeScript (strict) · Vite · Tailwind CSS 3 · Framer Motion · Recharts · Lucide icons · React Router (hash routing) · Vitest + Testing Library.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # tsc --noEmit
npm test           # vitest run
npm run build      # typecheck + production build into dist/
npm run preview
```

The build uses relative asset paths and hash routing, so `dist/` can be served from any static host, including a GitHub Pages sub-path.

## Architecture

```
src/
  engine/         Pure, framework-free game and typing logic
    passage.ts      one class backs words, fragments, code and prompts
    recorder.ts     single-clock keystroke log (mutable, O(1) per key)
    metrics.ts      WPM, accuracy, consistency, per-key/bigram aggregation
    adaptive.ts     session rating + live difficulty
    invasion.ts     Word Invasion simulation (step(dt) + typeChar)
    precision.ts / blindfold.ts / timeCollapse.ts / combo.ts / code.ts / words.ts
  intelligence/   weakness · dna · predict · coach · analytics
  game/           xp · achievements · missions · streak · themes · rewards (pure pipeline)
  storage/        versioned localStorage store with defensive parsing
  modes/          the six playable modes + registry
  components/     TypingCapture (input), PassageView, GameShell, ResultsScreen, charts, UI kit
  pages/          Landing, Arena, Insights, Profile
tests/            Vitest suites for the engine, intelligence, gamification, storage and UI
```

### Input and responsiveness

* **One input path.** `TypingCapture` is the only place keyboard input enters the app. On desktop, `keydown` is authoritative: auto-repeat is ignored, default is prevented and Ctrl/Cmd shortcuts are left alone.
* **Mobile and IME.** Virtual keyboards report `key = "Unidentified"`, so the component also handles `beforeinput` and `compositionend` through a hidden textarea. A 40 ms de-duplication window stops any press being counted twice, and paste is blocked.
* **Keystrokes never go through React state.** Game state lives in plain mutable engine objects in refs. A keystroke is an O(1) push onto an array. The UI re-renders only the small typing view, and effects run on CSS classes, `requestAnimationFrame` and direct DOM writes, so animation and charts cannot delay input.
* **Consistent metrics.** WPM is correct keystrokes ÷ 5 ÷ minutes. Accuracy is correct forward keystrokes ÷ all forward keystrokes, so a corrected typo still counts as an error.

## AI/ML — what is and isn't here

Everything is classical statistics implemented locally, with no neural network, no remote model and no API key. The "AI" in TYPEVERSE means *explainable inference from your own data*:

| Component | Technique |
|---|---|
| Weak keys | empirical-Bayes shrinkage (Beta prior) + z-score ranking |
| Confusions & pairs | substitution counts and bigram miss-rates with minimum-evidence thresholds |
| Trend & forecast | OLS regression, t-statistic significance test, Student-t prediction interval, per-mode normalisation |
| Speed–accuracy trade-off | Pearson correlation on mode-adjusted series |
| Difficulty | weighted multi-factor rating + recency-weighted history + Elo-style online update toward a flow target |
| Memory scoring | Levenshtein similarity with back-trace alignment |
| Typing DNA | six measured axes, rule-based archetype classifier |
| Coach | rule engine over baseline-vs-latest comparisons |

## Testing

`npm test` runs 135 Vitest tests in 8 files:

* **Metrics**: WPM, accuracy, consistency, stroke aggregation.
* **Typing engine**: the `Passage` and `Recorder` classes, and strict versus non-strict typing.
* **Adaptive difficulty**: session rating, live Elo update and start-level recommendation.
* **Game rules**: combo, Time Collapse, Precision scoring, Blindfold alignment, Word Invasion simulation and the Code Breaker content.
* **Intelligence**: weakness detection, regression and forecast, Typing DNA, the coach and the analytics helpers.
* **Gamification**: XP and levels, achievements (including YOLO), missions, the daily challenge, streaks and the reward pipeline.
* **Persistence**: round trip, corrupted data, quota errors, export and import.
* **Components**: keyboard handling (repeat, mobile `beforeinput`, de-dup, paste block). All six modes are driven through real key events to a finished run.

The production build was also served and the landing page, Arena, mode setup and Profile screens were rendered in headless Chrome to confirm they load without runtime errors.

## Known limitations

* No sound.
* Screenshots are not included.
* Predictions need at least 5 sessions and are statistical estimates.
* Data lives in one browser's `localStorage`. There is no sync, only manual export and import.
* The app has not been tested on physical mobile devices. Mobile input is handled and unit-tested, but not verified on real hardware.
* There are no end-to-end browser tests. UI behaviour is covered by jsdom component tests.
