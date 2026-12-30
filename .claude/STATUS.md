# obZen — Build Status
Last updated: 2026-12-29 | SHA: 0e2ce438

Local-first training and drum-practice PWA. One profile, one device, no
account, no server. Everything lives in IndexedDB and localStorage, and a JSON
backup is the only way data leaves the phone.

---

## Shape of the app

**Navigation:** Home · Train · **Plan** · Progress · More. Plan took the slot
Drums vacated and Calendar stepped back into More — it is a month grid you
visit deliberately, not something consulted between sets. The sidebar has the
room and keeps both. Drums is hidden behind `SHOW_DRUMS`, off — the section is
intact in the tree, not deleted, so turning the flag back on restores it whole.

**One kit of parts** (`components/ui`): `RowLink` for a list of links, `Fold` and
`CollapsibleCard` for anything that opens in place, `Card` for every card, and
`InlineSelect` for a small choice in a title line. At most one `SegmentedPill` a card.

**Home is the day.** One Readiness card (check-in, warnings and the top tip, with
the rest behind "N more tips"), then today's lift with its sets and Start session,
then Pitta today. The advice that used to sit on Progress (stalled lifts, next
training max, a lighter week) is tips here, built in `lib/progressTips.ts`.

**The next lift** is the block lift trained longest ago (`lib/nextLift.ts`). Home's
dropdown changes it, Plan follows, and the choice is not saved past the visit.
Start session passes it to Train as `?start=`, which loads the week's next day and opens
that lift, adding it first when the day lacks it. A day already under way is left alone.
A lift the block covers shows its own work sets there, filled in as plates, worked out from
the log before that date (`prescriptionOn`) so logging the top set does not change them.

**Plan is what the training is meant to be.** The next lift is open and the others
are rows with their training max. End block is in the header menu, and Change
program is the last row. The questionnaire is in More. Progress is what it has been.

**One profile.** The two-person switcher is gone. The id string `'pronit'`
survives as an internal key — sessions are stamped with it, and the bodyweight
log and ladder rungs are prefixed by it — but there is no way to change who you
are. Name, Ayurvedic type and training days are editable in Settings; key lifts
and which Progress panels appear stay in `config/profiles.ts` as programme data.

**Feature flags** (`config/features.ts`), all currently off: Nutrition, Yoga,
Vedic, Astrology, Drums. Yoga's screens and data are still in the tree — its
programme is also the source of fifteen library exercises, so it cannot simply
be deleted. Drums is the same shape and for the same reason: the flag gates the
route, both nav surfaces and the dashboard chart, and nothing was removed.

---

## Built

### Infrastructure
- Vite 5 + React 18 + TypeScript strict, Tailwind + CSS custom properties
- Dexie v4 — 24 tables, schema version 4. Non-indexed fields (`rpe`, `isAmrap`,
  `isSupplemental`, `circuitId`, `circuits`) were added without a version bump;
  only indexes are versioned.
- **Dates are local.** `todayISO()` and `localISO(d)` in `lib/utils.ts` are the only
  way to get a day out of a `Date`. Slicing `toISOString` gives the UTC day, which
  from 7pm in Toronto is tomorrow; until 2026-12-28 the whole app did that, so rows
  logged on an evening before then can be dated a day late. `lib/lateDates.ts` moves
  the eight Pronit reviewed, at launch and when an old backup is restored; one never
  marked finished is judged by its first set. `localDate.test.tsx`
  fails if the pattern comes back. Weeks run Monday to Sunday everywhere but the
  Calendar page's grid.
- **Empty days are gone.** Opening a day used to save its template. `lib/emptyDays.ts`
  removes the ones with nothing entered, up to the date Pronit reviewed, at launch and
  on restore, and keeps a copy in `meta` under `removed-empty-days`. A day with a
  note is kept, and one with only skips is kept from June 2026 on. `meta` restores by `key`, not id.
- **9 themes**. Amethyst is the default and is what `:root` declares. The other
  eight, in `styles/design-systems.css`, change shape, type and charts as well as
  colour — Carbon, Pumpkin (`pie`), Posh (`porsche`), Material, Forest (`nvidia`), Astro, Current
  (`gradient-dark`), Fire (`fitness`). How each draws lines, bars and the gauge is
  `config/chartStyles.ts`. The names are Pronit's: to
  change one, edit `name` in `useThemeStore`, never `id`. Current and Fire come
  from Freepik, so the "Designed by Freepik" credit in the switcher has to stay.
  The other colour families and every light theme were removed 2026-12-27 at
  Pronit's request, and Blue, Shade and Fluent on 2026-12-29. A stored id that no
  longer exists becomes Amethyst; removing another means raising the store's `version` so `migrate` runs.
- **Warm-ups** (`warmupSets`: 40, 50 and 60% of the training max) sit above each
  lift's work sets on Plan, and are left off a deload, which is that light already.
- **Boring But Big is added a day at a time** on a 5/3/1 block (`lib/bbb.ts`,
  `BbbPicker`): the lifter picks the lift, the app suggests 50, 60 or 70% and
  steps up once five sets of ten are logged. Days live in the block (`bbb`), the
  sets are logged as supplemental, and supplemental sets are ignored by
  `workingSetFor` and every strength reading, so a light day never holds a lift
  back or dents its trend.
- **The coach** (`lib/coach.ts`, `useCoach`, on Home, Train and Plan) gives tips from rules
  Pronit approved, each with its source in a comment. Sore areas are the
  questionnaire's `injuries` answer, so they stay on the device: anything that
  loads one gets no nudge to do more, there or in Train. Front lever and pistol
  squat steps are approved but not built: they need new exercises.
- Tinted surfaces mix from `--accent-rgb` / `--accent-soft-rgb` /
  `--accent-deep-rgb` rather than literal violet rgba. Until they did, every
  theme wore a violet wash: a selected day tab came out lavender in the blue
  theme. The only accent literals left are the switcher's own swatches, which
  must stay literal: they all render while one theme is active, so a var
  would paint them identically. A sweep that matches only `rgba(...)` misses
  bare hex — a chart fill survived the first pass that way.
- PWA: service worker, manifest, offline-first
- GitHub Pages deploy on every push to main, with the tests gating it
- **1,295 tests**, `src/lib` at 96% of statements
- All type sizes come from `--text-*` tokens (globals.css) — no hardcoded
  `fontSize`/`text-[Npx]` anywhere, including SVG (which needs
  `style={{ fontSize: 'var(...)' }}`, not the `fontSize="N"` attribute — a
  first sweep missed 41 of these because it only matched the CSS/Tailwind
  forms, and left `.input` at a literal 15px until the scale moved under it)
- The scale sits **one rung above the design's original**, on a ladder 1px
  apart to 18px and 2px apart above it. It went two rungs up first and read
  too large on a phone. The cost of coming back down is that `--text-3xs` and
  `--text-2xs` are under 11px again; both are label-only.

### Train
- One exercise is open at a time, the first unfinished one, with its next set
  marked. The rest, circuits and the coach are rows. Warnings live on Home.
- **Tools** are three folded rows. The 1-rep max starts from the last top set
  (`latestTopSet`), Wilks/DOTS from the last weigh-in, and the 5/3/1 one is a
  what-if that changes nothing. `jokerSets` has no screen now.
- 2–6 day week, set in Settings. Day N is the week's Nth logged session, and
  the number is derived from the date every time — backdating a session
  renumbers the week rather than leaving two claiming the same number. The
  stored `dayLabel` is an opaque key, not the number on screen.
- Only the date box changes the date being logged. A day tab for a session trained
  on another date opens that session's page instead.
- A typed exercise is matched to the catalog and to earlier hand-added ones
  (`lib/exerciseMatch.ts`); a typo is offered, never assumed. Every swap can be
  undone: `buildLibrary` adds the way back.
- The Plan card's bar counts top sets made across the lifts, for the cycle the slowest
  lift is on. A training max set by hand is kept in the block's `tmEdits`, pinned to
  the lift's last session, so sessions already judged keep their result.
- Three day templates (Pull/Legs/Arms, Zercher/Quad/Shoulders, Posterior/Delts)
  load as a starting point; slots beyond them start empty.
- Set-by-set logging, drag-to-reorder, swap, add from a **141-exercise
  library**. The catalog is derived from both programme templates plus their
  swaps and `EXTRA_LIBRARY`; the free-weight set added there covers EZ bar (six
  movements, the first in the app), barbell, dumbbell, and the cable, machine
  and kettlebell work that came with them. Every entry but
  the 15 newest has a movement animation. A test enforces it, so any other
  addition without one fails.
- **Train → Exercises** lists the whole catalog by style (Powerlifting,
  Calisthenics, Kettlebell), then by muscle, with an equipment filter. The sorting
  is `src/lib/exerciseStyle.ts`. Kettlebell drills carry no sets or reps, and 15
  new movements have no animation yet (named in `exerciseGuides.test.ts`).
- The picker groups those 141 into **29 families by parent lift**
  (`exercise-families.ts`) — Squat, Deadlift, Curl, Rear Delt and so on.
  Families are collapsed while browsing, so the list reads as an index, and
  open automatically while searching, because a hit inside a collapsed family
  looks like no hit. Legs splits four ways at the top: Squat (leg press
  included), Lunge & Split Squat, Deadlift, Hinge (every RDL, plus the swing).
  Tests hold both directions — nothing in the library is unfiled, nothing is
  filed twice, no family names a movement the library lacks, and no family
  spans two muscle groups, which the filter chips assume.
- Session RPE, and two per-set flags: **AMRAP**, which drives the 5/3/1 training
  max and the top-set history, and **supplemental**, which separates assistance
  volume from main work. Both are recorded rather than inferred — a session
  holds each exercise once, so a lift's five-by-ten sits in the same entry as
  its working sets and nothing downstream could tell them apart.
- **Circuits** — group the day's own exercises into rounds, up to five
  movements and three or four deep. Ungrouping never deletes. The set logger
  does not yet know about rounds.
- Tabs: Program · History · Tools. The open tab lives in the URL.

### Progress
Three views, in the URL as `?view=`: **Strength · Body · Workload**. Closed
views stay mounted and are hidden only on screen, so Print still captures the
whole page. The line between the first two is what supplies the resistance —
a barbell lift is Strength, and a movement where your own body is the load
(push-ups, planks, the assisted progressions and their ladders) sits in Body
beside the weight that body is. Before that, Strength carried eleven cards and
Body carried one.

The stat row stays above the tabs. Then:

- **Strength:** the lift trend (Est. 1RM or top set, lift and range in the title
  line), Records, and Strength standards folded with lift balance inside.
- **Records** (`liftRecords`): one row per lift. "New" means a record that beat an
  older one in the last 14 days; opening a row lists every record it set.
- **Body:** weight check with each lift against bodyweight, then Calisthenics,
  folded: the ladders, and each bodyweight movement's chart.
- **Workload:** weekly volume, volume history, volume by muscle, then Attendance.
- `LIFT_MEASURES` still holds ×BW and % change; the trend card offers only two.
- **Kept but drawn nowhere, at Pronit's request:** `AmrapHistoryCard`, `AmrapCard`,
  `ProgressOverloadChart`. Do not delete them as dead code.
- **Bar mode** — every total and trend can be read with the bar or as plates
  only. DOTS and the strength standards never follow it: they are calibrated
  against real load, so plates-only there would be a wrong score rather than
  the same strength read differently.
- Print to PDF through the browser's own dialog (all pages and folded cards,
  in ink on white from any theme)

### Programmes
- `data/programs.ts` holds four: **5/3/1**, **Boring But Big** and **Tactical
  Barbell** are `available`; **Bigger Leaner Stronger** is `needs-source` and
  prescribes nothing.
- **Tactical Barbell** has Operator, Fighter, Zulu (Standard) and Gladiator, six
  weeks each, copied from the tables in the book and pinned by a test. Each lift
  walks its own sessions in the log; a session counts once every set is made at
  the asked weight. The max only moves when the lifter changes it. Operator and
  Gladiator work off a training max, Fighter and Zulu off a one-rep max. Barbell
  lifts only. Not included: Zulu I/A and Mass. The book's Zulu week 5 asks 85%
  of one half and 80% of the other on the last session; the app uses 80%.
- **A 20-question intake** (`data/intake-questions.ts`) across six sections,
  each question recording what it drives. A skipped question is absent, never
  defaulted.
- `recommendProgram` scores rather than filters: unanswered questions count
  neither way, and a programme that cannot be followed never leads. The card
  shows the reasons for *and* against, and what the recommendation is based on.
- **Starting a block** records programme, start date and the training maxes it
  began with, seeded from logged history via `bestCurrentE1RM`. A lift with
  nothing logged gets no entry rather than a guessed one. Replacing a running
  block, or choosing a template and its lifts, goes through `StartBlockSheet`.

### Everything else
Drums (timer, 39 rudiments, songs, jams, book library, PDF viewer), Calendar,
Meetings, Projects kanban.

**Settings** is ordered by what you do with it: the two cards you edit
(Profile, then Appearance) come first, then the one you act on (Data), then the
ones you only read. Everything in that last group folds — Appearance, Storage,
Image Cache, Migration, App — and each closed header carries its own answer, so
Appearance reads "Amethyst" and Storage reads "24.8 KB" without opening.
A folded section that says nothing only costs a tap.

### Data
- **JSON export and import** — every table plus weigh-ins, goal, name and
  dosha. Import validates the whole file before writing anything, merges day
  sessions on profile+date+day, and fills gaps in personal settings without
  overwriting what is already there.
- Imported workouts are adopted into this device's profile.

---

## Known and deliberate

- **The bar counts.** Sets are logged as plates; the bar is added wherever load
  is computed, for 22 Olympic-bar lifts at 45 lb and 6 EZ-bar lifts at 25 lb.
  Stored values are never rewritten, so it cannot be applied twice. Which lifts
  count comes from the motion table's `equipment` tag, with two id lists for the
  exceptions: the EZ bar (drawn as a bar, but not a 45 lb one) and the six that
  carry no free bar at all (cable stacks, the Smith machine, the landmine, the
  T-bar).
- **Bodyweight is in strength, not in records.** A weighted pull-up PR reads
  "25 lb × 5" — what went on the belt — while its estimated 1RM includes the
  lifter.
- **Silence over invention.** ×BW with no weigh-in, ACWR under three rated
  sessions, a trend under two points: each says so rather than showing a number.
- Retired second-profile sessions stay in the database and in backups, matched
  by nothing, so they neither display nor count.

---

## Remaining

### Untested
`src/pages` still sits at 0% — several findings from the last review land there.

### Partially built
| Area | What's missing |
|---|---|
| Nutrition | Meal logging UI is a stub; flag-hidden |
| Meetings | Action items table exists in Dexie, not surfaced |
| Calendar | Week / day tabs exist, only month renders |
| Projects | Board cards show a task count of 0 |

### Waiting on numbers
**Bigger Leaner Stronger** is untouched, per instruction.

### Rehomed
Two charts that lost their caller when Home's Weekly tab went have one:
`MacroComplianceChart` to Nutrition and
`DrumPieChart` to Drums, above the tabs, since it summarises all of them.

Two needed correcting before they were honest in their new homes. The macro
chart scored against hardcoded targets of its own (`{ protein: 150, carbs: 270,
fat: 59 }`, roughly the midpoints of the training-day ranges) while the page
above it used the real `PITTA_NUTRITION` ranges and swapped them on training
days; it now takes both targets and colours from that page. The drum donut used
four literal greys, identical in all ten themes, and now uses `--series-*`.

One limitation stands: the macro chart applies today's targets across its whole
seven-day window, because nothing records whether a past day was a training
day — the flag is a single toggle for now, not history.

### Deferred
Yoga pose animation rewrite, streaks, focus timer, weekly review, global search,
progress photos, analytics (external tool). Circuits exist but the set logger
does not yet know about rounds.

### Traps worth knowing
- `exercise-motions-data.ts` type-imports from `exercise-motions.ts`, which
  value-imports the data back. Safe only because that import is `import type`.
  The same shape now holds for `exercise-motions-extra.ts` and
  `exercise-guides-extra.ts`, which exist because their parents were at the
  file-size ceiling. Both tables are merged by the module that owns the types.
- A new theme needs three accent channels as well as its ramp. Ship the ramp
  alone and every tinted surface silently falls back to the violet in `:root`.
- **Renaming a movement strands its history.** A session stores the slug of the
  name it was logged under and nothing rewrites it, so the old id has to keep
  resolving: add it to `exercise-renames.ts`, which `libraryFor`, `motionFor`
  and `guideFor` all pass through. Entries there are permanent. Reverse Pec Deck
  → Rear Delt Fly Machine is the one that exists, and the test for it is the
  template.
- `epley1RM` exists twice with different units — `progress.ts` in kg,
  `strengthTools.ts` in lb. Correct today, easy to import the wrong one.
- **A rule stated twice is a rule half-tested.** The top-set history guarded the
  deload both explicitly and through the wave's own `isAmrap` flag; either half
  could be deleted with every test still passing. Derive the guard once and let
  the mutation fail.
- **Set flags are omitted, never `false`.** `isAmrap` and `isSupplemental` are
  deleted from the object when off, so no stored row or backup gains a key that
  says nothing. `withFlag` in `SetLogger` is the only place that rule lives.
- **`--accent` is not the accent colour.** It is a legacy noircut alias declared
  `--accent: var(--ink)` — the primary *text* colour. Filling a surface with it
  and labelling with `--on-accent` (white) gives white on white, silently, in
  every theme; it cost two illegible buttons and two ink-coloured progress bars
  before anything noticed. The real fills are `violet-200 → violet-700` with
  dark text (the `primary` Button variant), `violet-400 → violet-900` with
  `--on-accent`, or a flat `--violet-400` for a bar.
  `src/test/accentAlias.test.ts` guards it, ternary spelling included.
- **A guard the type could enforce instead.** `WeekPrescription` was one flat
  shape until a review pointed out nothing stopped `unavailable` and a list of
  lifts existing together — they were kept apart only by every early return
  happening to fire first. It is a discriminated union now and the combination
  does not compile. Worth reaching for when two fields are only ever valid
  apart.
- **The status bar is translucent.** `black-translucent` plus
  `viewport-fit=cover` means the clock is painted onto the page, and
  `.page-container` is the scroller — so content scrolls under it. `AppShell`
  paints a scrim over the top inset, as `BottomNav` always has at its end.
- **iOS leaves an empty strip under the bottom bar** in a home-screen app, about
  59pt, from a WebKit bug (313800). `BottomNav` no longer adds the safe area on
  top of it; the rest cannot be fixed from here.
- Tools has both a route and a Train tab, the same duplication the Progress tab
  had before it was removed.
- **Four charts live under `components/modules/dashboard/` but three are no
  longer dashboard components** — they moved to Progress, Nutrition and Drums
  when Home's Weekly tab went. The directory name is now wrong for them; a
  rename was left for a deliberate decision rather than taken in passing.
