/**
 * Exercise ids that have changed since sessions were logged against them.
 *
 * A session stores `exerciseId`, which is the slug of the name at the time it
 * was logged, and nothing rewrites that stored value — the same rule the bar
 * weight follows. So renaming a movement in the catalog strands every set
 * already logged under the old slug: the lift loses its name, its tracking mode
 * and its animation, and the history shows a raw slug instead.
 *
 * Mapping old id to new here keeps that history attached. Entries are permanent
 * once added; a logged session from any past build has to keep resolving.
 *
 * A leaf module on purpose. Everything a logged id reaches resolves through it —
 * `libraryFor` (and so `exerciseNameFor`, `trackingModeFor`, `bodyweightFactorFor`),
 * `motionFor`, `guideFor`, `coreDetailFor`, `barWeightLbFor`, and the picker's
 * already-added check — and none of them should have to import each other to do
 * so. A lookup that skips it fails silently: the set stays in the database and
 * quietly stops matching the catalog.
 */

export const RENAMED_EXERCISE_IDS: Record<string, string> = {
  // The catalog called it by the machine's equipment name. Every gym calls it
  // the rear delt fly machine, and the picker should too.
  'reverse-pec-deck': 'rear-delt-fly-machine',
  // `toExerciseId` strips punctuation now; an earlier build did not, so
  // "Shoulder Press (Bar)" was logged under a slug that kept its brackets.
  // 21 sessions carry the old one, and without this they resolve to nothing:
  // the lift reads as a raw slug and drops out of its own history. It had
  // been reading as two separate movements, which made the one Pronit still
  // trains look like the one he had abandoned.
  'shoulder-press-(bar)': 'shoulder-press-bar',

  // The five below were typed by hand into the "add exercise" field rather than
  // picked from the catalog, so each got a slug of its own and took its sets
  // out of the movement's history. Matched on what was logged, not on the
  // names looking alike:
  //
  //   `barbell-shoulder-press`  0×10, 20×8, 30×5 — set for set the same as
  //                             Shoulder Press (Bar) on 2026-12-26, and the
  //                             same plates-only convention.
  //   `incline-chest-press`     50×10 … 140×3, against the machine's own
  //                             50×10 … 110×5 a month later.
  //   `inner-thighs`            80–110 for 6–10, the machine's own range.
  //   `dips`                    bodyweight 10/10/8/7, which is what Bar Dips
  //                             reads across all 21 of its sessions. Added by
  //                             hand to a day whose template held no dip, and
  //                             nothing in eight months is a ring dip.
  //   `pendulum-squats`         plural of the movement's own name.
  'barbell-shoulder-press': 'shoulder-press-bar',
  'incline-chest-press': 'incline-chest-press-machine',
  'inner-thighs': 'inner-thigh-machine',
  'dips': 'bar-dips',
  'pendulum-squats': 'pendulum-squat',
}

/** The id a movement is known by now, given any id it has ever been logged as. */
export function canonicalExerciseId(exerciseId: string): string {
  return RENAMED_EXERCISE_IDS[exerciseId] ?? exerciseId
}
