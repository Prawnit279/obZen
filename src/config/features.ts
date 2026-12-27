/**
 * Feature flags for reversibly hiding modules from the UI.
 *
 * These only gate navigation, routes, and dashboard/settings surfaces — the
 * underlying page components and all Dexie tables/data (nutritionLogs,
 * savedMeals, vedicLogs) are left fully intact. Flip a flag to `true` to
 * restore the module with no data loss.
 */
export const SHOW_NUTRITION = false
export const SHOW_VEDIC = false

/**
 * Yoga. Hidden from navigation and routing; the page component, the pose data
 * and the `yogaSessions` table are all untouched, so flipping this back to
 * `true` restores the module with nothing lost.
 */
export const SHOW_YOGA = false

/**
 * Astrology surfaces outside the Vedic module — the planetary day, moon phase
 * and Saturn-day prompt on Home, and the moon/Saturn line on the Calendar.
 * Ayurveda (dosha, Pitta season) is a separate system and stays visible.
 */
export const SHOW_ASTROLOGY = false

/**
 * Drums. Hidden from navigation, routing and the Home summary; the DrumStudio
 * page, `lib/metronome.ts`, the rudiment and notation data and all seven drum
 * Dexie tables (drumSessions, rudimentLogs, songs, jamSessions, drumBooks,
 * drumNotations, drumPDFs) are untouched, so flipping this back to `true`
 * restores the module with nothing lost.
 */
export const SHOW_DRUMS = false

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
 * Projects and Meetings.
 *
 * Eight months of use carried no board, no task, no meeting and no action
 * item — not a judgement about the modules, simply what the log says. Hidden
 * on the same terms as the rest: the pages, the `boards`, `tasks`, `meetings`
 * and `actionItems` tables and everything in them are untouched.
 */
export const SHOW_PROJECTS = false
export const SHOW_MEETINGS = false

/**
 * The Ayurveda logging page.
 *
 * Zero logs in eight months, while the dosha reading it is built on is in
 * daily use — the Home tips and the Settings dosha are a separate surface and
 * stay. This hides the page that nothing was ever written to.
 */
export const SHOW_AYURVEDA_LOG = false

/**
 * The Calendar.
 *
 * Six events in eight months, against a 650-line page. The `calendarEvents`
 * table and the six events stay where they are.
 */
export const SHOW_CALENDAR = false
