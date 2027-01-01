import { canonicalExerciseId } from './exercise-renames'

export type MuscleGroup = 'legs' | 'back' | 'shoulders' | 'arms' | 'chest' | 'core'

export interface ProgramExercise {
  name: string
  muscle: MuscleGroup
  /** Prescribed working sets (sets/reps/rest style plans). */
  sets?: number
  /** Rep target as written on the plan, e.g. '10–12', '8/leg', '20–30s', or 'timed' where the plan gives no seconds. */
  reps?: string
  /** Rest between sets as written on the plan, e.g. '90s', '2–3 min'. */
  rest?: string
  /** Warm-up prescription as written, e.g. '45×10, 110×10' (load-based plans). */
  warmup?: string
  /** Working-set prescription as written, e.g. '140×8×2' (load-based plans). */
  working?: string
  /** Core/ab movement — surfaced with a CORE tag in the UI. */
  isCore?: boolean
  /** Coaching cue for this movement, as written on the plan. */
  cue?: string
  /** Lifts the plan marks "Pronit coaches this". */
  coached?: boolean
  /** Suggested alternatives for this movement. */
  swaps?: string[]
}

export interface ProgramDay {
  focus: string
  exercises: ProgramExercise[]
}

/**
 * Human-readable prescription summary. Supports both plan styles: sets/reps/rest
 * (e.g. '4 × 10–12 · rest 90s', '3 × 10 per side · rest 60s') and load-based working sets (e.g. '140×8×2').
 */
export function formatTarget(ex: ProgramExercise): string {
  if (ex.sets != null && ex.reps) {
    const reps = ex.reps.replace(/\/(side|leg)$/, ' per $1')
    return `${ex.sets} × ${reps}${ex.rest ? ` · rest ${ex.rest}` : ''}`
  }
  return ex.working ?? ''
}

/** Slug used as the stable exerciseId for a movement name. */
export function toExerciseId(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}

/**
 * Aishwarya — Phase 1 (Weeks 1–4): Glutes, Core & Strength.
 * Sets/reps/rest style with swap options per movement.
 */
/**
 * No longer a selectable program — kept because `EXERCISE_LIBRARY` is built
 * from both templates, and fifteen movements appear only here: assisted
 * pull-ups and dips, barbell back squat, Bulgarian split squat, face pulls,
 * hollow body holds, walking lunges and the rest. Dropping it would remove
 * them from the exercise picker and leave any already-logged sets pointing at
 * an id the library no longer knows.
 */
export const AISHWARYA_PROGRAM: Record<string, ProgramDay> = {
  'Day 1': {
    focus: 'Glutes & Hamstrings',
    exercises: [
      { name: 'Hip Thrust Machine',    muscle: 'legs', sets: 4, reps: '10–12',  rest: '90s', cue: 'Chin tucked, ribs down. Hold the squeeze at the top for a full second before lowering.', swaps: ['Barbell Hip Thrust', 'Single-Leg Hip Thrust', 'Cable Pull-Through'] },
      { name: 'Romanian Deadlift',     muscle: 'legs', sets: 3, reps: '10',      rest: '90s', cue: 'Push the hips back with soft knees. Stop the moment you feel the hamstring stretch, not lower.', swaps: ['Dumbbell RDL', 'Good Morning', 'Single-Leg RDL'] },
      { name: 'Bulgarian Split Squat', muscle: 'legs', sets: 3, reps: '8/leg',   rest: '75s', cue: 'Lean the torso slightly forward. That is what shifts the work out of the quad and into the glute.', swaps: ['Reverse Lunge', 'Step-Up', 'Walking Lunge'] },
      { name: 'Leg Press',             muscle: 'legs', sets: 3, reps: '12',      rest: '90s', cue: 'Feet high and wide. High foot placement loads glutes and hamstrings. Never lock the knees out at the top.', swaps: ['Hack Squat', 'Goblet Squat', 'Smith Machine Squat'] },
      { name: 'Cable Glute Kickback',  muscle: 'legs', sets: 2, reps: '15/side', rest: '45s', cue: 'Slow on the way back. This is a finisher for blood flow, not a max effort lift.', swaps: ['Machine Kickback', 'Banded Kickback', 'Frog Pump'] },
      { name: 'Dead Bug',              muscle: 'core', sets: 3, reps: 'timed', rest: '45s', isCore: true, cue: 'Lower back stays glued to the floor for the entire set. If it lifts, shorten the reach.', swaps: ['Hanging Knee Raise', 'Reverse Crunch', 'Bird Dog'] },
    ],
  },
  'Day 2': {
    focus: 'Upper Body & Core',
    exercises: [
      { name: 'Assisted Pull-Up',        muscle: 'back',      sets: 3, reps: '6–8',    rest: '90s', coached: true, cue: 'Start with the most assistance available. Full hang at the bottom, chest toward the bar.', swaps: ['Lat Pulldown', 'Inverted Row', 'Band-Assisted Pull-Up'] },
      { name: 'Assisted Dip',            muscle: 'chest',     sets: 3, reps: '6–8',    rest: '90s', coached: true, cue: 'Lean forward slightly. Stop at the depth where the shoulder feels stretched, never below it.', swaps: ['Push-Up', 'Bench Dip', 'Chest Press Machine'] },
      { name: 'Seated Cable Row',        muscle: 'back',      sets: 3, reps: '10–12',  rest: '75s', cue: 'Pull to the belly button and drive the shoulder blades back. No rocking the torso.', swaps: ['Chest-Supported Row', 'One-Arm DB Row', 'Machine Row'] },
      { name: 'Dumbbell Shoulder Press', muscle: 'shoulders', sets: 3, reps: '10',     rest: '75s', cue: 'Ribs down, glutes tight. Press up and slightly back rather than forward.', swaps: ['Machine Shoulder Press', 'Arnold Press', 'Landmine Press'] },
      { name: 'Face Pull',               muscle: 'shoulders', sets: 2, reps: '15',     rest: '45s', cue: 'Pull toward the forehead with elbows high. This is the antidote to a desk job.', swaps: ['Rear Delt Fly Machine', 'Band Pull-Apart', 'Rear Delt Fly'] },
      { name: 'Cable Pallof Press',      muscle: 'core',      sets: 3, reps: '10/side',rest: '45s', isCore: true, cue: 'Resist the twist. Nothing moves except your arms. This is the waist exercise that works.', swaps: ['Side Plank', 'Suitcase Carry', 'Half-Kneeling Chop'] },
      { name: 'Hollow Body Hold',        muscle: 'core',      sets: 3, reps: '20–30s', rest: '45s', isCore: true, cue: 'Lower back pressed flat into the floor. Drop the legs closer to the ground to make it harder.', swaps: ['Plank', 'Ab Wheel from Knees', 'Leg Lowers'] },
    ],
  },
  'Day 3': {
    focus: 'Legs, Deadlift & Glutes',
    exercises: [
      { name: 'Deadlift',           muscle: 'legs', sets: 4, reps: '5',      rest: '2–3 min', coached: true, cue: 'Weeks 1 to 4 are technique only. Bar stays against the shins. End the set the moment the back rounds.', swaps: ['Trap-Bar Deadlift', 'Sumo Deadlift', 'Rack Pull', 'Kettlebell Deadlift'] },
      { name: 'Barbell Back Squat', muscle: 'legs', sets: 3, reps: '8',      rest: '2 min',   cue: 'Sit down between the hips, knees tracking over the toes. Earn depth before you add weight.', swaps: ['Goblet Squat', 'Hack Squat', 'Front-Foot-Elevated Split Squat'] },
      { name: 'Hip Thrust Machine', muscle: 'legs', sets: 3, reps: '12',     rest: '90s',     cue: 'Second glute session of the week. Go lighter than Day 1 and chase the squeeze instead of the load.', swaps: ['Glute Bridge', 'Cable Pull-Through', 'Single-Leg Hip Thrust'] },
      { name: 'Walking Lunge',      muscle: 'legs', sets: 2, reps: '10/leg', rest: '75s',     cue: 'A long stride hits the glutes, a short stride hits the quads. Take the long one.', swaps: ['Reverse Lunge', 'Step-Up', 'Curtsy Lunge'] },
      { name: 'Seated Leg Curl',    muscle: 'legs', sets: 2, reps: '12',     rest: '60s',     cue: 'Slow on the way back. The hamstrings finish what the Romanian deadlift started on Day 1.', swaps: ['Lying Leg Curl', 'Nordic Negative', 'Stability Ball Curl'] },
      { name: 'Cable Crunch',       muscle: 'core', sets: 3, reps: '12',     rest: '45s',     isCore: true, cue: 'Curl the ribs toward the hips. The hips themselves stay completely still.', swaps: ['Reverse Crunch', 'Hanging Knee Raise', 'Ab Wheel'] },
    ],
  },
}

/**
 * Pronit — 3-day split. Load-based prescriptions (warm-up + working sets) as
 * originally programmed.
 */
export const PRONIT_PROGRAM: Record<string, ProgramDay> = {
  'Day 1': {
    focus: 'Pull / Push / Legs',
    exercises: [
      { name: 'Weighted Pull-ups',    muscle: 'back',  warmup: 'BW×5',                   working: '+25lbs×5×6',
        // Not Chin-Ups: Day 1 already holds it, so it would show as taken.
        swaps: ['Pull-Ups', 'Neutral Grip Pull-Ups', 'Lat Pulldown'] },
      { name: 'Barbell Squat',        muscle: 'legs',  warmup: 'BW×10, 20×5, 40×5',      working: '50×5×2',
        swaps: ['Front Squat', 'Zercher Squat', 'Hack Squat'] },
      { name: 'Bar Dips',             muscle: 'chest', warmup: 'BW×5',                   working: 'BW×10×3' },
      { name: 'Deadlift',             muscle: 'legs',  warmup: 'BW×5, 20×5, 50×5, 70×5', working: '90×5×3' },
      { name: 'Chin-Ups',             muscle: 'back',  warmup: 'BW×5',                   working: 'BW×10×3' },
      { name: 'Leg Press',            muscle: 'legs',  warmup: '45×10, 110×10',          working: '140×8×2' },
    ],
  },
  'Day 2': {
    focus: 'Squat / Shoulders / Pull',
    exercises: [
      { name: 'Barbell Squat',        muscle: 'legs',      warmup: 'BW×5, 50×5, 70×5', working: '90×5×3' },
      { name: 'Weighted Pull-ups',    muscle: 'back',      warmup: 'BW×5',             working: '+25lbs×5×6' },
      { name: 'Weighted Push-ups',    muscle: 'chest',     warmup: 'BW×10',            working: '10lbs×12×3',
        swaps: ['Push-Up', 'Bench Press', 'Chest Press Machine'] },
      { name: 'Shoulder Press (Bar)', muscle: 'shoulders', warmup: '40×8, 65×8',       working: '80×8×2',
        swaps: ['DB Shoulder Press', 'Machine Shoulder Press', 'Landmine Press'] },
      { name: 'Leg Press',            muscle: 'legs',      warmup: '45×10, 110×10',    working: '130×8×3' },
      { name: 'Hanging Leg Raises',   muscle: 'core',      warmup: '—',                working: 'BW×10×3', isCore: true,
        swaps: ['Hanging Knee Raise', 'Bar Knee Raises', 'Reverse Crunch'] },
    ],
  },
  'Day 3': {
    focus: 'Delts / Arms / Calves / Core',
    exercises: [
      { name: 'DB Lateral Raises',  muscle: 'shoulders', warmup: '10×10', working: '12×10×3',
        swaps: ['Dumbbell Lateral Raises', 'Rear Delt Raises', 'Barbell Front Raises'] },
      { name: 'Standing Calf Raises', muscle: 'legs', warmup: '40×15', working: '50lbs×15×3',
        swaps: ['Seated Calf Raise'] },
      { name: 'Bar Knee Raises', muscle: 'core', warmup: '—', working: 'BW×10×3', isCore: true,
        swaps: ['Hanging Leg Raises', 'Russian Twists'] },
      { name: 'Cable Bicep Curls', muscle: 'arms', warmup: 'light', working: '30lbs×8×3',
        swaps: ['Barbell Curls', 'Hammer Curls', 'EZ-Bar Curl'] },
      { name: 'Cable Triceps', muscle: 'arms', warmup: 'light', working: '30lbs×10×3',
        swaps: ['EZ-Bar Skull Crusher', 'EZ-Bar Overhead Triceps Extension'] },
      { name: 'Inner Thigh Machine', muscle: 'legs', sets: 3, reps: '12–15', rest: '60s',
        swaps: ['Sumo Deadlift', 'Goblet Squat'] },
    ],
  },
}

/**
 * The day templates. There is one profile now, so this always returns the same
 * set — the parameter is kept because the signature is threaded through the
 * session store and the screens, and because sessions are still stamped with a
 * profile id.
 */
export function getProgram(_profileId?: string): Record<string, ProgramDay> {
  return PRONIT_PROGRAM
}

/**
 * How progress is measured for a movement.
 *  - `load`            heavier weight is better (default)
 *  - `assisted`        less assistance is better — trends down toward bodyweight
 *  - `bodyweight-reps` more reps in a set is better
 *  - `timed`           a longer hold is better
 */
export type TrackingMode = 'load' | 'assisted' | 'bodyweight-reps' | 'timed'

/** Rungs a bodyweight movement climbs on the way to being unassisted. */
export const DEFAULT_PROGRESSION_PATH = [
  'Negatives', 'Band-assisted', 'Machine-assisted', 'Bodyweight', 'Weighted',
]

/** Movements whose tracking mode differs from the `load` default. */
const TRACKING_MODES: Record<string, TrackingMode> = {
  'Assisted Pull-Up': 'assisted',
  'Assisted Dip': 'assisted',
  'Band-Assisted Pull-Up': 'assisted',
  'Hollow Body Hold': 'timed',
  'Plank': 'timed',
  'Side Plank': 'timed',
  'Suitcase Carry': 'timed',
  'Dead Bug': 'timed',
  'Push-Up': 'bodyweight-reps',
  'Ab Wheel': 'bodyweight-reps',
  'Ab Wheel from Knees': 'bodyweight-reps',
  'Bird Dog': 'bodyweight-reps',
  'Glute Bridge': 'bodyweight-reps',
  'Frog Pump': 'bodyweight-reps',
  'Hanging Knee Raise': 'bodyweight-reps',
  'Leg Lowers': 'bodyweight-reps',
  'Reverse Crunch': 'bodyweight-reps',
  'Inverted Row': 'bodyweight-reps',
  'Bench Dip': 'bodyweight-reps',
  'Nordic Negative': 'bodyweight-reps',
  'Pistol Squat': 'bodyweight-reps',
}

/** Named only as a swap, and done one side at a time, so the default reps are for each. */
const ONE_SIDE_AT_A_TIME = new Set([
  'Banded Kickback', 'Bird Dog', 'Cable Lateral Raises', 'Curtsy Lunge', 'Front-Foot-Elevated Split Squat',
  'Half-Kneeling Chop', 'Machine Kickback', 'One-Arm DB Row', 'Reverse Lunge', 'Single-Leg Hip Thrust',
  'Single-Leg RDL', 'Step-Up',
])

/** The three powerlifting competition lifts (Pronit's SBD total). */
const COMPETITION_LIFTS = new Set(['Barbell Squat', 'Bench Press', 'Deadlift'])

/**
 * Fraction of bodyweight a movement actually loads, for movements where the
 * body is the resistance. Used to compute effective load: a weighted pull-up
 * at +25 lb moves bodyweight *plus* the plates, so scoring it on the plates
 * alone badly understates it.
 *
 * Deliberately not derived from `trackingMode` — "weighted pull-up" is a
 * `load` movement that is still bodyweight-driven, which is exactly the case
 * a mode-based rule missed. Anything absent here is pure external load
 * (barbells, machines) and needs no adjustment.
 */
const BODYWEIGHT_FACTORS: Record<string, number> = {
  'Weighted Pull-ups': 1,
  'Assisted Pull-Up': 1,
  'Band-Assisted Pull-Up': 1,
  'Assisted Dip': 1,
  'Weighted Push-ups': 0.65,
  'Push-Up': 0.65,
  'Inverted Row': 0.5,
  'Bench Dip': 0.4,
}

/** A pickable catalog entry — same shape a template exercise carries. */
export interface LibraryExercise {
  name: string
  muscle: MuscleGroup
  sets?: number
  reps?: string
  rest?: string
  warmup?: string
  working?: string
  isCore?: boolean
  swaps: string[]
  /** How progress is measured for this movement. */
  trackingMode: TrackingMode
  /** Part of the squat/bench/deadlift total. */
  isCompetitionLift: boolean
  /** Ladder rungs, for movements worked up to unassisted. */
  progressionPath?: string[]
  /** Fraction of bodyweight this movement loads (absent = external load only). */
  bodyweightFactor?: number
}

/**
 * Deduped exercise library derived from the templates. Every main movement is
 * included with its full prescription; each swap is folded in as a pickable
 * entry that inherits its parent's muscle group (with a sensible default
 * prescription the user can edit). Deduped by name — main prescriptions win, so
 * e.g. Hip Thrust Machine appears once despite being on Days 1 and 3.
 */
function buildLibrary(programs: Record<string, ProgramDay>[]): LibraryExercise[] {
  const byName = new Map<string, LibraryExercise>()
  const mains = programs.flatMap(p => Object.values(p).flatMap(day => day.exercises))

  /** Attach the progress-tracking metadata every catalog entry carries. */
  const withTracking = (entry: Omit<LibraryExercise, 'trackingMode' | 'isCompetitionLift'>): LibraryExercise => {
    const trackingMode = TRACKING_MODES[entry.name] ?? 'load'
    return {
      ...entry,
      trackingMode,
      isCompetitionLift: COMPETITION_LIFTS.has(entry.name),
      progressionPath: entry.progressionPath ?? (trackingMode === 'assisted' || trackingMode === 'bodyweight-reps'
        ? DEFAULT_PROGRESSION_PATH
        : undefined),
      bodyweightFactor: BODYWEIGHT_FACTORS[entry.name],
    }
  }

  /**
   * The alternatives a synthesized entry offers: the movement that named it,
   * then that movement's other alternatives. Without this a swap is one-way —
   * swapping Barbell Squat for Hack Squat left Hack Squat offering nothing,
   * not even the way back.
   */
  const siblingsOf = (parent: { name: string, swaps?: string[] }, self: string) =>
    [parent.name, ...(parent.swaps ?? []).filter(s => s !== self)]

  /**
   * Keep the alternatives a later definition carries. Dedupe is first-wins so
   * the fullest prescription survives, but that also threw away the swap list
   * when the winner had none — Deadlift, Leg Press, Bar Dips and Chin-Ups all
   * named alternatives elsewhere in this file and offered none in the app.
   * Only fills a gap: a movement that already lists swaps keeps its own.
   */
  const fillSwaps = (name: string, swaps: string[] | undefined) => {
    const held = byName.get(name)
    if (!swaps?.length || !held || held.swaps.length > 0) return
    byName.set(name, { ...held, swaps })
  }

  for (const ex of mains) {
    if (!byName.has(ex.name)) {
      byName.set(ex.name, withTracking({
        name: ex.name, muscle: ex.muscle, sets: ex.sets, reps: ex.reps, rest: ex.rest,
        warmup: ex.warmup, working: ex.working, isCore: ex.isCore, swaps: ex.swaps ?? [],
      }))
    } else {
      fillSwaps(ex.name, ex.swaps)
    }
  }
  // Movements that belong in the catalog but appear in neither program —
  // Bench Press completes the SBD total, the rest are common alternatives.
  for (const extra of EXTRA_LIBRARY) {
    if (!byName.has(extra.name)) byName.set(extra.name, withTracking(extra))
    else fillSwaps(extra.name, extra.swaps)
  }
  // Every real definition is in by now, so anything still named only as a swap
  // has none of its own and needs one built. A swap target with no entry is
  // not an inert name: picking it logs real sets against an id that resolves
  // to nothing, and the movement loses its name, muscle and tracking mode.
  //
  // This runs last for a reason. Synthesizing before EXTRA_LIBRARY let a stub
  // take a name a real entry was waiting to fill, which cost Bench Press its
  // prescription and its alternatives. One pass is enough: a stub's swaps all
  // come from its parent's list, and the parent's own turn creates those.
  // Read from every list, not just the deduped entries: a movement defined on
  // two days can name different alternatives each time, and dedupe keeps only
  // the first. Glute Bridge is named solely by the Hip Thrust Machine entry
  // that loses, and reading the survivors alone dropped it from the catalog.
  const everyList: { name: string, muscle: MuscleGroup, isCore?: boolean, swaps?: string[] }[] =
    [...mains, ...EXTRA_LIBRARY, ...byName.values()]
  for (const parent of everyList) {
    for (const swapName of parent.swaps ?? []) {
      if (byName.has(swapName)) continue
      byName.set(swapName, withTracking({
        name: swapName, muscle: parent.muscle,
        // A hold is counted in seconds, and nothing here says how many.
        ...(TRACKING_MODES[swapName] === 'timed' ? {} : {
          sets: 3, reps: ONE_SIDE_AT_A_TIME.has(swapName) ? '10/side' : '10', rest: '60s',
        }),
        isCore: parent.isCore, swaps: siblingsOf(parent, swapName),
      }))
    }
  }
  // Every swap can be undone: what offers a movement is offered back by it,
  // after the alternatives the plan chose for it.
  const entries = [...byName.values()]
  return entries
    .map(e => ({
      ...e,
      swaps: [...e.swaps, ...entries.filter(x => x.swaps.includes(e.name) && !e.swaps.includes(x.name)).map(x => x.name)],
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Pickable movements outside either program's day templates. */
const EXTRA_LIBRARY: Omit<LibraryExercise, 'trackingMode' | 'isCompetitionLift'>[] = [
  // Dropped from the Day 1 and Day 2 templates when it was cut to the six movements the
  // log actually shows, but kept pickable: each was defined only there, so
  // removing it outright would have taken the catalog entry that months of
  // logged sets point at, and broken the swap lists that name it.
  { name: 'Zercher Squat', muscle: 'legs', warmup: 'BW×8, 20×10', working: '40×8×2, 50×5×2',
    swaps: ['Front Squat', 'Goblet Squat', 'Barbell Squat'] },
  { name: 'Leg Extension', muscle: 'legs', warmup: '60×8, 90×8', working: '100×8×2, 110×8×1',
    swaps: ['Leg Press', 'Hack Squat', 'Pendulum Squat'] },
  { name: 'Russian Twists', muscle: 'core', warmup: '—', working: '15lbs×10×3', isCore: true,
    swaps: ['Hanging Leg Raises', 'Bar Knee Raises'] },
  { name: 'DB Shoulder Press', muscle: 'shoulders', warmup: '25×10', working: '30×10×3, 35×10×2',
    swaps: ['Shoulder Press (Bar)', 'Dumbbell Shoulder Press'] },
  { name: 'Rear Delt Raises', muscle: 'shoulders', warmup: 'light', working: '10-12lbs×12×3',
    swaps: ['Barbell Rear Delt Row', 'Dumbbell Rear Delt Row'] },
  { name: 'Hammer Curls', muscle: 'arms', warmup: '25×10', working: '35lbs×10×3',
    swaps: ['Cable Bicep Curls', 'Barbell Curls', 'EZ-Bar Curl'] },
  { name: 'Barbell Row', muscle: 'back', warmup: 'light', working: '20×10×3',
    swaps: ['T-Bar Row', 'Chest-Supported Row', 'One-Arm DB Row'] },
  { name: 'Bench Press', muscle: 'chest', sets: 3, reps: '5', rest: '2–3 min',
    swaps: ['Dumbbell Bench Press', 'Close-Grip Bench Press', 'Chest Press Machine'] },
  { name: 'Bar Dips', muscle: 'chest', sets: 3, reps: '6–10', rest: '90s',
    swaps: ['Assisted Dip', 'Bench Dip', 'Push-Up'] },
  { name: 'Pull-Ups', muscle: 'back', sets: 3, reps: '5–8', rest: '90s',
    swaps: ['Chin-Ups', 'Neutral Grip Pull-Ups', 'Lat Pulldown'] },
  { name: 'Chin-Ups', muscle: 'back', sets: 3, reps: '5–8', rest: '90s',
    swaps: ['Pull-Ups', 'Neutral Grip Pull-Ups', 'Lat Pulldown'] },
  { name: 'Neutral Grip Pull-Ups', muscle: 'back', sets: 3, reps: '5–8', rest: '90s',
    swaps: ['Pull-Ups', 'Chin-Ups', 'Lat Pulldown'] },
  { name: 'Barbell Rear Delt Row', muscle: 'shoulders', sets: 3, reps: '10–12', rest: '75s',
    swaps: ['Dumbbell Rear Delt Row', 'Face Pull', 'Rear Delt Fly Machine'] },
  { name: 'Dumbbell Rear Delt Row', muscle: 'shoulders', sets: 3, reps: '10–12', rest: '75s',
    swaps: ['Barbell Rear Delt Row', 'Face Pull', 'Rear Delt Fly'] },
  { name: 'Barbell Front Raises', muscle: 'shoulders', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Dumbbell Lateral Raises', 'Landmine Press'] },
  { name: 'Dumbbell Lateral Raises', muscle: 'shoulders', sets: 3, reps: '12–15', rest: '60s',
    swaps: ['Cable Lateral Raises', 'Barbell Front Raises'] },
  { name: 'Barbell Curls', muscle: 'arms', sets: 3, reps: '8–10', rest: '60s',
    swaps: ['Hammer Curls', 'Zottman Curl', 'Cable Bicep Curls'] },
  { name: 'Zottman Curl', muscle: 'arms', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Barbell Curls', 'Hammer Curls'] },

  // EZ bar. Nothing in the catalog used one until now, and the cambered grip is
  // the reason to reach for it — it takes the wrist out of a straight bar's
  // forced supination, which matters on a day the forearms are already spent.
  { name: 'EZ-Bar Curl', muscle: 'arms', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Barbell Curls', 'Hammer Curls', 'Cable Bicep Curls'] },
  { name: 'EZ-Bar Preacher Curl', muscle: 'arms', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Concentration Curl', 'EZ-Bar Curl', 'Cable Bicep Curls'] },
  { name: 'EZ-Bar Reverse Curl', muscle: 'arms', sets: 3, reps: '12–15', rest: '45s',
    swaps: ['Zottman Curl', 'EZ-Bar Curl', 'Barbell Wrist Curl'] },
  { name: 'EZ-Bar Skull Crusher', muscle: 'arms', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['EZ-Bar Overhead Triceps Extension', 'Close-Grip Bench Press', 'Cable Triceps'] },
  { name: 'EZ-Bar Overhead Triceps Extension', muscle: 'arms', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Dumbbell Overhead Triceps Extension', 'EZ-Bar Skull Crusher', 'Cable Triceps'] },
  { name: 'EZ-Bar Upright Row', muscle: 'shoulders', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Dumbbell Lateral Raises', 'Barbell Shrug', 'Face Pull'] },

  // Barbell
  { name: 'Front Squat', muscle: 'legs', sets: 3, reps: '5–8', rest: '2–3 min',
    swaps: ['Barbell Squat', 'Zercher Squat', 'Goblet Squat'] },
  { name: 'Incline Bench Press', muscle: 'chest', sets: 3, reps: '6–10', rest: '2 min',
    swaps: ['Bench Press', 'Incline Dumbbell Press', 'Chest Press Machine'] },
  { name: 'Barbell Push Press', muscle: 'shoulders', sets: 3, reps: '5', rest: '2 min',
    swaps: ['Shoulder Press (Bar)', 'DB Shoulder Press', 'Landmine Press'] },
  { name: 'Barbell Shrug', muscle: 'shoulders', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Dumbbell Shrug', 'Trap Raises', 'EZ-Bar Upright Row'] },
  { name: 'T-Bar Row', muscle: 'back', sets: 3, reps: '8–10', rest: '90s',
    swaps: ['Barbell Row', 'Chest-Supported Row', 'One-Arm DB Row'] },
  { name: 'Barbell Wrist Curl', muscle: 'arms', sets: 3, reps: '15–20', rest: '45s',
    swaps: ['EZ-Bar Reverse Curl', 'Hammer Curls'] },

  // Dumbbell
  { name: 'Goblet Squat', muscle: 'legs', sets: 3, reps: '10', rest: '60s',
    swaps: ['Leg Press', 'Front Squat', 'Smith Machine Squat'] },
  { name: 'Incline Dumbbell Press', muscle: 'chest', sets: 3, reps: '8–12', rest: '90s',
    swaps: ['Dumbbell Bench Press', 'Incline Bench Press', 'Dumbbell Fly'] },
  { name: 'Dumbbell Fly', muscle: 'chest', sets: 3, reps: '12–15', rest: '60s',
    swaps: ['Cable Fly', 'Pec Deck', 'Dumbbell Bench Press'] },
  { name: 'Dumbbell Pullover', muscle: 'chest', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['Dumbbell Fly', 'Lat Pulldown'] },
  { name: 'Dumbbell Shrug', muscle: 'shoulders', sets: 3, reps: '12–15', rest: '60s',
    swaps: ['Barbell Shrug', 'Trap Raises'] },
  { name: 'Dumbbell Front Raise', muscle: 'shoulders', sets: 3, reps: '12–15', rest: '60s',
    swaps: ['Barbell Front Raises', 'Dumbbell Lateral Raises', 'Cable Lateral Raises'] },
  { name: 'Concentration Curl', muscle: 'arms', sets: 3, reps: '10–12/side', rest: '60s',
    swaps: ['EZ-Bar Preacher Curl', 'Hammer Curls', 'Cable Bicep Curls'] },
  { name: 'Dumbbell Overhead Triceps Extension', muscle: 'arms', sets: 3, reps: '10–12', rest: '60s',
    swaps: ['EZ-Bar Overhead Triceps Extension', 'Cable Triceps', 'Dumbbell Triceps Kickback'] },
  { name: 'Dumbbell Triceps Kickback', muscle: 'arms', sets: 3, reps: '12–15', rest: '45s',
    swaps: ['Cable Triceps', 'Dumbbell Overhead Triceps Extension'] },
  { name: 'Kettlebell Swing', muscle: 'legs', sets: 4, reps: '12–15', rest: '60s',
    swaps: ['Kettlebell Deadlift', 'Cable Pull-Through', 'Romanian Deadlift'] },

  // Cable and machine
  { name: 'Cable Fly', muscle: 'chest', sets: 3, reps: '12–15', rest: '60s',
    swaps: ['Pec Deck', 'Dumbbell Fly', 'Chest Press Machine'] },
  { name: 'Pec Deck', muscle: 'chest', sets: 3, reps: '12–15', rest: '60s',
    swaps: ['Cable Fly', 'Dumbbell Fly', 'Chest Press Machine'] },
  { name: 'Seated Calf Raise', muscle: 'legs', sets: 3, reps: '15–20', rest: '45s',
    swaps: ['Standing Calf Raises'] },
  { name: 'Incline Chest Press Machine', muscle: 'chest', sets: 3, reps: '8–12', rest: '90s',
    swaps: ['Chest Press Machine', 'Incline Dumbbell Press', 'Incline Bench Press'] },

  // Kettlebell drills from The Russian Kettlebell Challenge. No target:
  // the book caps presses at five reps a set but gives no fixed sets.
  { name: 'Kettlebell One-Arm Swing', muscle: 'legs', swaps: ['Kettlebell Swing'] },
  { name: 'Kettlebell Clean', muscle: 'legs', swaps: ['Kettlebell One-Arm Swing'] },
  { name: 'Kettlebell Snatch', muscle: 'legs', swaps: ['Kettlebell One-Arm Swing', 'Kettlebell Clean'] },
  { name: 'Kettlebell Good Morning', muscle: 'legs', swaps: ['Kettlebell Deadlift'] },
  { name: 'Kettlebell Press', muscle: 'shoulders', swaps: ['Kettlebell Side Press'] },
  { name: 'Kettlebell Side Press', muscle: 'shoulders', swaps: ['Kettlebell Press'] },
  { name: 'Kettlebell Bent Press', muscle: 'shoulders', swaps: ['Kettlebell Side Press'] },
  { name: 'Kettlebell Jerk', muscle: 'shoulders', swaps: ['Kettlebell Press'] },
  { name: 'Kettlebell Clean and Jerk', muscle: 'shoulders', swaps: ['Kettlebell Jerk'] },
  { name: 'Kettlebell Jump Shrug', muscle: 'shoulders', swaps: ['Dumbbell Shrug'] },
  { name: 'Kettlebell Floor Pullover and Press', muscle: 'chest', swaps: ['Dumbbell Pullover'] },
  { name: 'Kettlebell Windmill', muscle: 'core', swaps: ['Kettlebell Get-Up'] },
  { name: 'Kettlebell Leg Pass', muscle: 'core', swaps: ['Kettlebell Windmill'] },
  { name: 'Kettlebell Get-Up', muscle: 'core', swaps: ['Kettlebell Windmill'] },

  { name: 'Pistol Squat', muscle: 'legs', swaps: ['Bulgarian Split Squat'],
    progressionPath: ['Full squat', 'Box pistol', 'Assisted pistol', 'Free pistol'] },
]

/** Combined catalog — every movement from both programs is pickable. */
export const EXERCISE_LIBRARY: LibraryExercise[] = buildLibrary([PRONIT_PROGRAM, AISHWARYA_PROGRAM])

/** Catalog entry for an exercise id, for consumers that only persist the id. */
export const LIBRARY_BY_ID: Record<string, LibraryExercise> = Object.fromEntries(
  EXERCISE_LIBRARY.map(ex => [toExerciseId(ex.name), ex])
)

/**
 * The squat/bench/deadlift ids that make up a powerlifting total, derived from
 * the `isCompetitionLift` flag rather than restated. The SBD panels read this,
 * so a profile's charted key lifts and the lifts summed into a "total" can be
 * changed independently without the total quietly becoming something else.
 */
export const COMPETITION_LIFT_IDS: string[] = EXERCISE_LIBRARY
  .filter(ex => ex.isCompetitionLift)
  .map(ex => toExerciseId(ex.name))

/**
 * Catalog entry for a logged exercise id, tolerating ids saved by older builds.
 *
 * `toExerciseId` strips punctuation, but sessions logged before it did still
 * carry ids like `shoulder-press-(bar)`. Those resolve to nothing on an exact
 * lookup, so the movement loses its name, muscle group and tracking mode and
 * shows as a raw slug. Normalising the id the same way `toExerciseId` does
 * recovers them without touching the stored data.
 */
export function libraryFor(exerciseId: string): LibraryExercise | undefined {
  const exact = LIBRARY_BY_ID[exerciseId]
  if (exact) return exact
  // A movement that has been renamed since this set was logged.
  const renamed = LIBRARY_BY_ID[canonicalExerciseId(exerciseId)]
  if (renamed) return renamed
  const normalised = toExerciseId(exerciseId)
  return normalised === exerciseId
    ? undefined
    : LIBRARY_BY_ID[normalised] ?? LIBRARY_BY_ID[canonicalExerciseId(normalised)]
}

/** Display name for a logged exercise id, falling back to the id itself. */
export function exerciseNameFor(exerciseId: string): string {
  return libraryFor(exerciseId)?.name ?? exerciseId
}

/** Tracking mode for a logged exercise id (defaults to `load` for custom adds). */
export function trackingModeFor(exerciseId: string): TrackingMode {
  return libraryFor(exerciseId)?.trackingMode ?? 'load'
}

/** Fraction of bodyweight a logged exercise loads (0 = external load only). */
export function bodyweightFactorFor(exerciseId: string): number {
  return libraryFor(exerciseId)?.bodyweightFactor ?? 0
}

/** Library names grouped by muscle — kept for consumers that filter by group. */
export const SWAP_OPTIONS: Record<MuscleGroup, string[]> = EXERCISE_LIBRARY.reduce(
  (groups, ex) => {
    groups[ex.muscle].push(ex.name)
    return groups
  },
  { legs: [], back: [], shoulders: [], arms: [], chest: [], core: [] } as Record<MuscleGroup, string[]>
)

/** Pull-dominant movements — used to auto-flag pull volume on fatigue days. */
export const PULL_HEAVY_EXERCISES = [
  'Assisted Pull-Up', 'Lat Pulldown', 'Inverted Row', 'Band-Assisted Pull-Up',
  'Seated Cable Row', 'Chest-Supported Row', 'One-Arm DB Row', 'Machine Row',
]

/** Grip/forearm-loading movements — flagged when forearm fatigue is logged. */
export const FOREARM_LOAD_EXERCISES = [
  'Deadlift', 'Romanian Deadlift', 'Dumbbell RDL', 'Assisted Pull-Up',
  'Seated Cable Row', 'One-Arm DB Row', 'Kettlebell Deadlift',
  // Direct wrist and grip work: the first two load the forearm itself rather
  // than merely hanging off it, so a drumming-fatigue day should see them.
  'Barbell Wrist Curl', 'EZ-Bar Reverse Curl', 'T-Bar Row', 'Kettlebell Swing',
]
