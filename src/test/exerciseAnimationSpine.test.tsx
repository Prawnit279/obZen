/**
 * The two-segment trunk.
 *
 * The trunk used to be one line from hip to neck. It is now two, so a pose can
 * put the mid-back off that line and draw a spine that bows — the difference
 * between a braced back and a rounded one, which is the coaching point of a
 * deadlift or a row.
 *
 * What is pinned here is the claim the change rests on: a pose that states no
 * mid-back must draw exactly the line it drew before. Every lying movement in
 * the app takes the profile rig today and none of them authors a mid-back, so
 * if the fallback drifted it would quietly bend every one of them.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { ExerciseAnimation } from '@/components/modules/workout/ExerciseAnimation'
import { EXERCISE_MOTIONS } from '@/data/exercise-motions'
import type { ExerciseMotion, Pose } from '@/data/exercise-motions'

afterEach(cleanup)

/** The trunk is drawn at width 13; no other segment is. */
const TRUNK_WIDTH = '13'

const trunkLines = (c: HTMLElement) =>
  [...c.querySelectorAll(`line[stroke-width="${TRUNK_WIDTH}"]`)]

/** A pose laid out flat, which is what sends a motion to the profile rig. */
const lying = (overrides: Partial<Pose> = {}): Pose => ({
  head: [60, 100], neck: [70, 100], hip: [110, 104],
  knee: [130, 110], ankle: [150, 120], elbow: [75, 90], hand: [80, 80],
  ...overrides,
})

const motion = (poses: Pose[]): ExerciseMotion => ({
  poses, durationSec: 3, caption: 'test', equipment: 'bar', view: 'side',
})

describe('a pose that states no mid-back', () => {
  it('draws the trunk as two segments that meet', () => {
    const { container } = render(
      <ExerciseAnimation motion={motion([lying()])} label="test" />
    )
    const [lumbar, thoracic] = trunkLines(container)
    expect(trunkLines(container)).toHaveLength(2)
    // The first ends exactly where the second begins: no gap, no overlap.
    expect(lumbar.getAttribute('x2')).toBe(thoracic.getAttribute('x1'))
    expect(lumbar.getAttribute('y2')).toBe(thoracic.getAttribute('y1'))
  })

  it('puts the join on the hip-to-neck line, so the trunk stays straight', () => {
    const p = lying()
    const { container } = render(<ExerciseAnimation motion={motion([p])} label="test" />)
    const [lumbar, thoracic] = trunkLines(container)

    // Starts at the hip, ends at the neck — the old line's own endpoints.
    expect(Number(lumbar.getAttribute('x1'))).toBeCloseTo(p.hip[0], 1)
    expect(Number(lumbar.getAttribute('y1'))).toBeCloseTo(p.hip[1], 1)
    expect(Number(thoracic.getAttribute('x2'))).toBeCloseTo(p.neck[0], 1)
    expect(Number(thoracic.getAttribute('y2'))).toBeCloseTo(p.neck[1], 1)

    // And the join is the midpoint, so the two halves are collinear.
    expect(Number(lumbar.getAttribute('x2'))).toBeCloseTo((p.hip[0] + p.neck[0]) / 2, 1)
    expect(Number(lumbar.getAttribute('y2'))).toBeCloseTo((p.hip[1] + p.neck[1]) / 2, 1)
  })

  it('keeps the join collinear through every pose of the loop, not just the first', () => {
    // The static attributes above are only the opening frame; the animation
    // drives the rest through SMIL values, which is where a drift would hide.
    const poses = [lying(), lying({ hip: [120, 96], neck: [64, 108] })]
    const { container } = render(<ExerciseAnimation motion={motion(poses)} label="test" />)
    const [lumbar] = trunkLines(container)

    const values = (el: Element, name: string) =>
      [...el.querySelectorAll('animate')]
        .find(a => a.getAttribute('attributeName') === name)!
        .getAttribute('values')!.split(';').map(Number)

    const joinX = values(lumbar, 'x2')
    const joinY = values(lumbar, 'y2')
    // The loop runs forwards then back, so two poses yield three frames.
    const loop = [...poses, ...poses.slice(0, -1).reverse()]
    expect(joinX).toHaveLength(loop.length)
    loop.forEach((p, i) => {
      expect(joinX[i]).toBeCloseTo((p.hip[0] + p.neck[0]) / 2, 1)
      expect(joinY[i]).toBeCloseTo((p.hip[1] + p.neck[1]) / 2, 1)
    })
  })
})

describe('a pose that states a mid-back', () => {
  it('bends the trunk through it', () => {
    // Well off the hip-to-neck line: a rounded back, not a braced one.
    const p = lying({ back: [90, 80] })
    const { container } = render(<ExerciseAnimation motion={motion([p])} label="test" />)
    const [lumbar, thoracic] = trunkLines(container)

    expect(Number(lumbar.getAttribute('x2'))).toBeCloseTo(90, 1)
    expect(Number(lumbar.getAttribute('y2'))).toBeCloseTo(80, 1)
    expect(Number(thoracic.getAttribute('x1'))).toBeCloseTo(90, 1)
    // And it is nowhere near where the straight fallback would have put it.
    expect(Number(lumbar.getAttribute('y2'))).not.toBeCloseTo((p.hip[1] + p.neck[1]) / 2, 1)
  })
})

describe('every shipped motion', () => {
  it('still draws a straight trunk, since none authors a mid-back yet', () => {
    // The spike adds the mechanism; no exercise uses it. Until one does, this
    // is the guarantee that the change is invisible in the app.
    for (const [id, m] of Object.entries(EXERCISE_MOTIONS)) {
      for (const p of m.poses) {
        expect(p.back, `${id} authors a mid-back — update this test`).toBeUndefined()
      }
    }
  })
})
