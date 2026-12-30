/**
 * The programmes the app can put you on.
 *
 * 5/3/1 and Boring But Big keep their numbers in `lib/strengthTools.ts`, and this
 * file only describes when each one suits. Tactical Barbell's are here, read from
 * the tables in K. Black's book. Bigger Leaner Stronger is declared but not
 * filled in: a programme whose percentages were guessed would look exactly like
 * one that was not. `needs` says what it is waiting for.
 */

export type ProgramId = 'five-three-one' | 'bbb' | 'tactical-barbell' | 'bigger-leaner-stronger'

/** Whether a programme can actually be followed yet. */
export type ProgramStatus = 'available' | 'needs-source'

/**
 * How well a programme suits an answer. Scored rather than filtered, so a
 * questionnaire with gaps still produces a ranking instead of nothing.
 */
export interface ProgramFit {
  /** `primary-goal` values this serves well. */
  goals: string[]
  /** Inclusive range of training days it is written for. */
  daysPerWeek: [number, number]
  /** Below this, the session does not fit in the time available. */
  minSessionMinutes: number
  /** `training-age` values it suits. */
  trainingAge: string[]
  /** `conditioning` values it tolerates. */
  conditioning: string[]
  /** `accessory-appetite` values it matches. */
  accessoryAppetite: string[]
  /** `plan-style` values it matches. */
  planStyle: string[]
}

/** What one lift does in one session of a template. */
export interface TemplateSession {
  sets: number
  /** The most sets, where the source gives a range such as 3–4. */
  maxSets?: number
  reps: number
  percentOfMax: number
  /** Rest until ready, rather than two minutes at least. */
  restAsNeeded?: true
}

/**
 * A named variant of a programme.
 *
 * Tactical Barbell is the reason this exists: it is not one programme but
 * several, differing in how many days and how many lifts, and the choice is
 * the lifter's rather than something to be inferred.
 */
export interface ProgramTemplate {
  id: string
  name: string
  /** What it is and who it is for. */
  blurb: string
  /** Each week's sessions for one lift, in order. Null until supplied. */
  weeks: TemplateSession[][] | null
  daysPerWeek: number | null
  /** Fewest and most main lifts it runs. */
  liftCount: [number, number] | null
  /** What the percentages are of. */
  worksFrom: 'training max' | 'one-rep max' | null
  /** How the weight moves between blocks. */
  progression: string | null
}

const work = (sets: number, reps: number, percentOfMax: number, maxSets?: number): TemplateSession =>
  ({ sets, reps, percentOfMax, ...(maxSets ? { maxSets } : {}) })

/** A week whose sessions are all alike. */
const same = (times: number, session: TemplateSession): TemplateSession[] =>
  Array.from({ length: times }, () => session)

export interface Program {
  id: ProgramId
  name: string
  /** Who wrote it, so the app is never the apparent author. */
  source: string
  status: ProgramStatus
  /** One line on what it is. */
  blurb: string
  /** Weeks in one mesocycle, deload included. */
  cycleWeeks: number
  /** The week within the cycle that is a deload, 1-based. */
  deloadWeek: number
  fit: ProgramFit
  /** For `needs-source`: exactly what is missing before it can be used. */
  needs?: string
  /**
   * Named variants to choose between. Absent when a programme has only one
   * shape, as 5/3/1 and Boring But Big do.
   */
  templates?: ProgramTemplate[]
}

export const PROGRAMS: Program[] = [
  {
    id: 'five-three-one',
    name: '5/3/1',
    source: 'Jim Wendler',
    status: 'available',
    blurb:
      'Three working sets off a training max, the last one taken for as many '
      + 'reps as it is good for. Slow, and it does not stall easily.',
    cycleWeeks: 4,
    deloadWeek: 4,
    fit: {
      goals: ['muscle', 'maintain', 'recomp'],
      daysPerWeek: [2, 4],
      minSessionMinutes: 45,
      trainingAge: ['6-18m', '18m-3y', 'over-3y'],
      conditioning: ['none', 'secondary', 'equal'],
      accessoryAppetite: ['minimal', 'moderate'],
      planStyle: ['fixed', 'either'],
    },
  },
  {
    id: 'bbb',
    name: '5/3/1 · Boring But Big',
    source: 'Jim Wendler',
    status: 'available',
    blurb:
      'The 5/3/1 wave with five sets of ten behind it. The volume is the point, '
      + 'and it is what makes this the long session of the four.',
    cycleWeeks: 4,
    deloadWeek: 4,
    fit: {
      goals: ['muscle', 'recomp'],
      daysPerWeek: [3, 4],
      // Five sets of ten on top of the main work does not fit in an hour.
      minSessionMinutes: 75,
      trainingAge: ['18m-3y', 'over-3y'],
      conditioning: ['none', 'secondary'],
      accessoryAppetite: ['high'],
      planStyle: ['fixed', 'either'],
    },
  },
  {
    id: 'tactical-barbell',
    name: 'Tactical Barbell',
    source: 'K. Black',
    status: 'available',
    blurb:
      'Built for lifting and conditioning at once, rather than lifting with '
      + 'conditioning bolted on. Six templates to choose between.',
    cycleWeeks: 6,
    deloadWeek: 0,
    templates: [
      {
        id: 'operator', name: 'Operator',
        blurb: 'The standard template. Two or three lifts, all of them every session.',
        daysPerWeek: 3, liftCount: [2, 3],
        // The book offers this for Operator and Gladiator, and advises it past beginner level.
        worksFrom: 'training max',
        progression: 'Test again after 6 or 12 weeks, or run it again on the same numbers.',
        weeks: [
          same(3, work(3, 5, 70)), same(3, work(3, 5, 80)), same(3, work(3, 3, 90)),
          same(3, work(3, 5, 75)), same(3, work(3, 5, 85)), same(3, work(3, 2, 95)),
        ],
      },
      {
        id: 'fighter', name: 'Fighter',
        blurb: 'Two sessions, for weeks when conditioning or a sport takes most of the time.',
        daysPerWeek: 2, liftCount: [2, 4], worksFrom: 'one-rep max',
        progression: 'Test again after 6 or 12 weeks, or run it again on the same numbers.',
        weeks: [
          same(2, work(3, 5, 75, 4)), same(2, work(3, 5, 80, 4)), same(2, work(3, 3, 90, 4)),
          same(2, work(3, 5, 75, 4)), same(2, work(3, 5, 80, 4)), same(2, work(3, 3, 90, 4)),
        ],
      },
      {
        id: 'zulu', name: 'Zulu Standard',
        blurb:
          'More lifts, split into two halves: one on days 1 and 4, the other on days 2 and 5. '
          + 'Each lift is done twice a week.',
        daysPerWeek: 4, liftCount: [4, 6], worksFrom: 'one-rep max',
        progression: 'Test again after 6 or 12 weeks, or run it again on the same numbers.',
        // Zulu Standard. Week 5's last session is 80% for one half and 85% for the
        // other in the book's table, alone among its weeks; 80% is used for both.
        weeks: [
          [work(3, 5, 70), work(3, 5, 75)], same(2, work(3, 5, 80)), same(2, work(4, 3, 90)),
          same(2, work(3, 5, 70)), same(2, work(3, 5, 80)), same(2, work(4, 3, 90)),
        ],
      },
      {
        id: 'zulu-ia', name: 'Zulu I/A',
        blurb:
          'Zulu Standard with heavier weeks and three to five sets, as you choose. '
          + 'For intermediate and advanced lifters.',
        daysPerWeek: 4, liftCount: [4, 6], worksFrom: 'one-rep max',
        progression: 'Test again after 6 or 12 weeks, or run it again on the same numbers.',
        weeks: [
          [work(3, 5, 70, 5), work(3, 5, 75, 5)], [work(3, 5, 80, 5), work(3, 5, 85, 5)],
          [work(3, 3, 90, 5), work(3, 2, 95, 5)],
          [work(3, 5, 70, 5), work(3, 5, 75, 5)], [work(3, 5, 80, 5), work(3, 5, 85, 5)],
          [work(3, 3, 90, 5), work(3, 2, 95, 5)],
        ],
      },
      {
        id: 'gladiator', name: 'Gladiator',
        blurb: 'Two lifts and a lot of sets, to push a lift that is lagging. Not for all year round.',
        daysPerWeek: 3, liftCount: [2, 2], worksFrom: 'training max',
        progression: 'Test after 6, 9 or 12 weeks, then move to another template.',
        weeks: [
          same(3, work(5, 5, 70)), same(3, work(5, 5, 80)), same(3, work(5, 3, 90)),
          same(3, work(5, 5, 75)), same(3, work(5, 5, 85)),
          [work(5, 3, 90), work(5, 2, 95), work(5, 1, 95)],
        ],
      },
      {
        id: 'mass', name: 'Mass',
        blurb: 'For size. Three or four lifts, all of them every session, with little energy left for anything else.',
        daysPerWeek: 3, liftCount: [3, 4], worksFrom: 'one-rep max',
        progression: 'Test again after 6 or 12 weeks. Take an easy week or two every 12 to 15.',
        weeks: [[6, 75], [5, 80], [3, 90], [6, 75], [4, 85], [3, 90]]
          .map(([reps, pct]) => same(3, { ...work(4, reps, pct), restAsNeeded: true })),
      },
    ],
    fit: {
      goals: ['maintain', 'recomp', 'muscle'],
      daysPerWeek: [2, 4],
      minSessionMinutes: 45,
      trainingAge: ['6-18m', '18m-3y', 'over-3y'],
      // The one programme here written for conditioning mattering as much.
      conditioning: ['secondary', 'equal'],
      accessoryAppetite: ['minimal'],
      planStyle: ['fixed', 'either'],
    },
  },
  {
    id: 'bigger-leaner-stronger',
    name: 'Bigger Leaner Stronger',
    source: 'Mike Matthews',
    status: 'needs-source',
    blurb:
      'Heavy sets in a low rep range with a simple rule for adding weight, on '
      + 'a body-part split.',
    cycleWeeks: 4,
    deloadWeek: 0,
    needs:
      'The split and its weekly set allocation, the working percentage, and '
      + 'the progression rule as your edition states it — these changed '
      + 'between editions.',
    fit: {
      goals: ['muscle', 'recomp', 'fat-loss'],
      daysPerWeek: [4, 6],
      minSessionMinutes: 60,
      trainingAge: ['under-6m', '6-18m', '18m-3y'],
      conditioning: ['none', 'secondary'],
      accessoryAppetite: ['moderate', 'high'],
      planStyle: ['fixed', 'either'],
    },
  },
]

export function programById(id: string): Program | undefined {
  return PROGRAMS.find(p => p.id === id)
}

export const AVAILABLE_PROGRAMS = PROGRAMS.filter(p => p.status === 'available')

/** Whether a template can actually be followed, or is still awaiting numbers. */
export function isTemplateReady(t: ProgramTemplate): boolean {
  return t.weeks !== null && t.weeks.length > 0
    && t.daysPerWeek !== null && t.worksFrom !== null
}

/** Templates a programme offers, or an empty list when it has only one shape. */
export function templatesFor(programId: string): ProgramTemplate[] {
  return programById(programId)?.templates ?? []
}
