/**
 * Guides for the kettlebell drills and the pistol squat.
 *
 * Kettlebell drills are the ones Pavel Tsatsouline teaches in The Russian
 * Kettlebell Challenge (2001), described in our own words. Pistol steps follow
 * the order StrongFirst, BarBend and TrainHeroic agree on; none gives sets.
 */

import type { ExerciseGuide } from './exercise-guides'

export const KETTLEBELL_GUIDES: Record<string, ExerciseGuide> = {
  'pistol-squat': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'abs'],
    steps: [
      'Work up in order: a full two-leg squat, sitting to a box on one leg, holding a strap or post, then free.',
      'Stand on one leg with the other held out in front and the whole foot planted.',
      'Sit back and down slowly, with the knee in line with the toes.',
      'Stand up without bouncing. Stop if the knee caves in or hurts.',
    ],
  },
  'kettlebell-one-arm-swing': {
    primary: ['glutes', 'hamstrings'], secondary: ['lowerBack', 'forearms', 'obliques'],
    steps: [
      'Learn the two-arm swing first.',
      'Hinge with a flat back, weight on the heels, and swing the bell back between the legs.',
      'Snap the hips through and let the arm follow. Do not lift with the shoulder.',
      'Change hands at the bottom of the swing.',
    ],
  },
  'kettlebell-clean': {
    primary: ['glutes', 'hamstrings'], secondary: ['traps', 'biceps', 'forearms'],
    steps: [
      'Start like a one-arm swing, then guide the bell up close to the body.',
      'Dip the knees and get under it as it reaches the shoulder.',
      'Catch it with a straight wrist and the elbow tight to the ribs.',
      'Drop it back between the knees for the next rep. Never lean back.',
    ],
  },
  'kettlebell-snatch': {
    primary: ['glutes', 'hamstrings'], secondary: ['traps', 'sideDelts', 'lowerBack', 'forearms'],
    steps: [
      'Be solid at one-arm swings and cleans first.',
      'Swing the bell back, then drive the hips to send it overhead in one movement.',
      'Dip under it as it turns over the wrist, so it lands softly.',
      'Hold it still overhead for a second, then let it drop close to the body.',
    ],
  },
  'kettlebell-good-morning': {
    primary: ['hamstrings', 'glutes'], secondary: ['lowerBack'],
    steps: [
      'Use a light bell. Hold it in front with both hands and stand tall.',
      'Push the hips back with soft knees and upright shins.',
      'Go only as deep as you can with the chest open and the back flat.',
      'Squeeze the glutes to come up a little, breathe out, and sink slightly deeper.',
    ],
  },
  'kettlebell-press': {
    primary: ['frontDelts', 'sideDelts', 'triceps'], secondary: ['abs', 'glutes'],
    steps: [
      'Clean the bell to the shoulder. Tighten the abs and glutes.',
      'Pull the shoulder down, away from the ear, before you press.',
      'Press with the forearm upright and the wrist straight.',
      'Lock the elbow at the top. Never lean back.',
    ],
  },
  'kettlebell-side-press': {
    primary: ['sideDelts', 'triceps'], secondary: ['lats', 'obliques'],
    steps: [
      'Clean the bell and step slightly forward with the opposite foot.',
      'Lean forward and to that side as you press the bell up.',
      'Stand up straight under it.',
      'Lower it slowly, with the lat tight under the arm.',
    ],
  },
  'kettlebell-bent-press': {
    primary: ['sideDelts', 'lats', 'triceps'], secondary: ['obliques', 'glutes'],
    steps: [
      'Skip this one with a bad back or shoulder. Learn the side press and windmill first.',
      'Hold the bell at the shoulder with the upper arm resting on the lat.',
      'Bend forward and away from the bell, eyes on it, until the arm is straight.',
      'Squeeze the glutes and stand up slowly. If it goes wrong, push the bell away and let it fall.',
    ],
  },
  'kettlebell-jerk': {
    primary: ['quads', 'glutes', 'frontDelts'], secondary: ['triceps', 'abs'],
    steps: [
      'Clean the bell to the shoulder.',
      'Dip the knees a little and drive the bell up with the legs.',
      'Dip again to get under it, with the elbow locked.',
      'Stand up, then lower it to the shoulder and soften the knees as it lands.',
    ],
  },
  'kettlebell-clean-and-jerk': {
    primary: ['glutes', 'quads', 'frontDelts'], secondary: ['hamstrings', 'traps', 'triceps'],
    steps: [
      'Learn the clean and the jerk separately first.',
      'Clean the bell to the shoulder and brace.',
      'Jerk it overhead and hold it still.',
      'Lower it to the shoulder, then between the legs for the next rep.',
    ],
  },
  'kettlebell-jump-shrug': {
    primary: ['traps'], secondary: ['glutes', 'quads', 'calves'],
    steps: [
      'Stand up with a bell in each hand, outside the thighs.',
      'Dip the knees, then drive up as if jumping and shrug hard.',
      'Land softly and roll back onto the heels.',
      'Keep the head back. Do not poke the chin forward.',
    ],
  },
  'kettlebell-floor-pullover-and-press': {
    primary: ['chest', 'triceps'], secondary: ['lats', 'frontDelts'],
    steps: [
      'Lie down and bring the bell from behind the head to over the chest with both arms.',
      'Keep the elbows slightly bent and close together.',
      'Lower it to one side under control, with the chest high.',
      'Press back up before the elbow hits the floor.',
    ],
  },
  'kettlebell-windmill': {
    primary: ['obliques'], secondary: ['glutes', 'hamstrings', 'sideDelts'],
    steps: [
      'Hold the bell overhead and push the hip out on that side.',
      'Keep that knee straight, most of your weight on that leg, and your eyes on the bell.',
      'Fold forward and to the side, never backward.',
      'Squeeze the glutes and come up slowly along the same path.',
    ],
  },
  'kettlebell-leg-pass': {
    primary: ['abs', 'obliques'], secondary: ['glutes', 'forearms'],
    steps: [
      'Stand wide with the hips back, the back flat and the weight on the heels.',
      'Pass the bell from hand to hand around and between the legs.',
      'Go in circles or a figure of eight, with short, sharp breaths.',
    ],
  },
  'kettlebell-get-up': {
    primary: ['abs', 'obliques'], secondary: ['sideDelts', 'glutes', 'quads'],
    steps: [
      'Lie down and press the bell up with one arm. Keep your eyes on it.',
      'Roll onto the other side and prop yourself up on the free arm.',
      'Get to one knee, then stand, with the waist tight.',
      'Do not let the knee cave in. Reverse the steps to come down.',
    ],
  },
}
