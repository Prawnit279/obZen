/**
 * Feature flags for hiding modules without deleting them. They gate navigation
 * and routes only: the page and its data stay, so `true` restores a module.
 */

/**
 * Yoga. Hidden from navigation and routing; the page component, the pose data
 * and the `yogaSessions` table are all untouched, so flipping this back to
 * `true` restores the module with nothing lost.
 */
export const SHOW_YOGA = false

/**
 * Whether programmes that cannot yet prescribe appear in the recommendation.
 *
 * Off. Tactical Barbell and Bigger Leaner Stronger are declared in
 * `data/programs.ts` with every number `null`, waiting on set counts,
 * percentages and how weight moves between blocks. Until those arrive they can
 * only ever show as "not ready yet", which is a standing reminder of work not
 * done rather than something to choose between.
 *
 * Hidden, not deleted — the declarations, their four Tactical Barbell
 * templates and the tests that hold them to inventing nothing all stay. This
 * hides them from the one surface that offers them. `programById` deliberately
 * still resolves them, so a block already running on one keeps working and
 * keeps saying what it is waiting for, rather than silently vanishing from a
 * phone mid-cycle.
 */
export const SHOW_UNSOURCED_PROGRAMS = false

/**
 * The Ayurveda logging page.
 *
 * Zero logs in eight months, while the dosha reading it is built on is in
 * daily use — the Home tips and the Settings dosha are a separate surface and
 * stay. This hides the page that nothing was ever written to.
 */
export const SHOW_AYURVEDA_LOG = false
