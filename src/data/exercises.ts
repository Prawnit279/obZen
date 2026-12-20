import type { MuscleGroup } from './obzen-program'
import type { Muscle } from './muscles'

export type ExerciseCategory = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight' | 'kettlebell'

export interface Exercise {
  id: string
  name: string
  muscleGroup: MuscleGroup
  secondaryMuscles?: MuscleGroup[]
  /** Muscles the figure highlights. The movement's reason for existing. */
  primaryMuscles: Muscle[]
  /** Muscles that work but are not the point, shown in a lesser tint. */
  assistingMuscles?: Muscle[]
  category: ExerciseCategory
  drummerNote?: string
  pittaNote?: string
}

export const EXERCISES: Exercise[] = [
  // LEGS
  { id: 'barbell-squat', name: 'Barbell Squat', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['hamstrings', 'erectors', 'abs'], category: 'barbell' },
  { id: 'zercher-squat', name: 'Zercher Squat', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['erectors', 'abs', 'biceps'], category: 'barbell' },
  { id: 'front-squat', name: 'Front Squat', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['erectors', 'abs'], category: 'barbell' },
  { id: 'goblet-squat', name: 'Goblet Squat', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['abs'], category: 'dumbbell' },
  { id: 'bulgarian-split-squat', name: 'Bulgarian Split Squat', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['hamstrings', 'adductors'], category: 'dumbbell' },
  { id: 'leg-press', name: 'Leg Press', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['hamstrings'], category: 'machine' },
  { id: 'leg-extension', name: 'Leg Extension', muscleGroup: 'legs', primaryMuscles: ['quads'], category: 'machine' },
  { id: 'leg-curl', name: 'Leg Curl Machine', muscleGroup: 'legs', primaryMuscles: ['hamstrings'], assistingMuscles: ['calves'], category: 'machine' },
  { id: 'romanian-deadlift', name: 'Romanian Deadlift', muscleGroup: 'legs', primaryMuscles: ['hamstrings', 'glutes'], assistingMuscles: ['erectors', 'traps', 'forearms'], category: 'barbell' },
  { id: 'deadlift', name: 'Deadlift', muscleGroup: 'legs', secondaryMuscles: ['back'], primaryMuscles: ['glutes', 'hamstrings', 'quads'], assistingMuscles: ['erectors', 'traps', 'lats', 'forearms'], category: 'barbell' },
  { id: 'sumo-deadlift', name: 'Sumo Deadlift', muscleGroup: 'legs', primaryMuscles: ['glutes', 'quads', 'adductors'], assistingMuscles: ['hamstrings', 'erectors', 'traps', 'forearms'], category: 'barbell' },
  { id: 'walking-lunges', name: 'Walking Lunges', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['hamstrings', 'adductors'], category: 'dumbbell' },
  { id: 'reverse-lunge', name: 'Reverse Lunge', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['hamstrings'], category: 'dumbbell' },
  { id: 'box-step-ups', name: 'Box Step-ups', muscleGroup: 'legs', primaryMuscles: ['quads', 'glutes'], assistingMuscles: ['hamstrings', 'calves'], category: 'dumbbell' },
  { id: 'calf-raises-standing', name: 'Standing Calf Raises', muscleGroup: 'legs', primaryMuscles: ['calves'], category: 'machine' },
  { id: 'calf-raises-seated', name: 'Seated Calf Raises', muscleGroup: 'legs', primaryMuscles: ['calves'], category: 'machine' },
  { id: 'hip-thrust', name: 'Hip Thrust', muscleGroup: 'legs', primaryMuscles: ['glutes'], assistingMuscles: ['hamstrings', 'quads'], category: 'barbell' },
  { id: 'glute-bridge', name: 'Glute Bridge', muscleGroup: 'legs', primaryMuscles: ['glutes'], assistingMuscles: ['hamstrings'], category: 'bodyweight' },

  // BACK
  { id: 'weighted-pullups', name: 'Weighted Pull-ups', muscleGroup: 'back', secondaryMuscles: ['arms'], primaryMuscles: ['lats'], assistingMuscles: ['biceps', 'rhomboids', 'traps', 'forearms'], category: 'bodyweight', drummerNote: 'High forearm load — reduce if wrist fatigue flagged' },
  { id: 'bw-pullups', name: 'BW Pull-ups', muscleGroup: 'back', secondaryMuscles: ['arms'], primaryMuscles: ['lats'], assistingMuscles: ['biceps', 'rhomboids', 'traps', 'forearms'], category: 'bodyweight', drummerNote: 'Moderate forearm load — monitor grip endurance' },
  { id: 'lat-pulldown', name: 'Lat Pulldown', muscleGroup: 'back', primaryMuscles: ['lats'], assistingMuscles: ['biceps', 'rhomboids'], category: 'cable' },
  { id: 'barbell-row', name: 'Barbell Row', muscleGroup: 'back', secondaryMuscles: ['arms'], primaryMuscles: ['lats', 'rhomboids'], assistingMuscles: ['traps', 'biceps', 'erectors', 'rear-delts'], category: 'barbell' },
  { id: 'db-row', name: 'DB Row', muscleGroup: 'back', primaryMuscles: ['lats', 'rhomboids'], assistingMuscles: ['biceps', 'traps'], category: 'dumbbell' },
  { id: 'cable-row', name: 'Cable Row', muscleGroup: 'back', primaryMuscles: ['lats', 'rhomboids'], assistingMuscles: ['biceps', 'traps'], category: 'cable' },
  { id: 't-bar-row', name: 'T-Bar Row', muscleGroup: 'back', primaryMuscles: ['lats', 'rhomboids'], assistingMuscles: ['traps', 'biceps', 'erectors'], category: 'barbell' },
  { id: 'chest-supported-row', name: 'Chest-Supported Row', muscleGroup: 'back', primaryMuscles: ['lats', 'rhomboids'], assistingMuscles: ['traps', 'biceps'], category: 'machine' },
  { id: 'meadows-row', name: 'Meadows Row', muscleGroup: 'back', primaryMuscles: ['lats', 'rhomboids'], assistingMuscles: ['traps', 'biceps'], category: 'barbell' },
  { id: 'trap-raises', name: 'Trap Raises', muscleGroup: 'back', secondaryMuscles: ['shoulders'], primaryMuscles: ['traps'], assistingMuscles: ['rear-delts'], category: 'dumbbell' },
  { id: 'face-pulls', name: 'Face Pulls', muscleGroup: 'back', secondaryMuscles: ['shoulders'], primaryMuscles: ['rear-delts', 'rhomboids'], assistingMuscles: ['traps'], category: 'cable' },

  // SHOULDERS
  { id: 'barbell-ohp', name: 'Shoulder Press (Bar)', muscleGroup: 'shoulders', secondaryMuscles: ['arms'], primaryMuscles: ['front-delts', 'side-delts'], assistingMuscles: ['triceps', 'traps', 'abs'], category: 'barbell' },
  { id: 'db-shoulder-press', name: 'DB Shoulder Press', muscleGroup: 'shoulders', primaryMuscles: ['front-delts', 'side-delts'], assistingMuscles: ['triceps', 'traps'], category: 'dumbbell' },
  { id: 'arnold-press', name: 'Arnold Press', muscleGroup: 'shoulders', primaryMuscles: ['front-delts', 'side-delts'], assistingMuscles: ['triceps'], category: 'dumbbell' },
  { id: 'machine-shoulder-press', name: 'Machine Shoulder Press', muscleGroup: 'shoulders', primaryMuscles: ['front-delts', 'side-delts'], assistingMuscles: ['triceps'], category: 'machine' },
  { id: 'db-lateral-raises', name: 'DB Lateral Raises', muscleGroup: 'shoulders', primaryMuscles: ['side-delts'], assistingMuscles: ['traps'], category: 'dumbbell' },
  { id: 'cable-lateral-raises', name: 'Cable Lateral Raises', muscleGroup: 'shoulders', primaryMuscles: ['side-delts'], assistingMuscles: ['traps'], category: 'cable' },
  { id: 'rear-delt-raises', name: 'Rear Delt Raises', muscleGroup: 'shoulders', primaryMuscles: ['rear-delts'], assistingMuscles: ['rhomboids', 'traps'], category: 'dumbbell' },
  { id: 'upright-row', name: 'Upright Row', muscleGroup: 'shoulders', primaryMuscles: ['side-delts', 'traps'], assistingMuscles: ['biceps', 'forearms'], category: 'barbell' },
  { id: 'db-shrugs', name: 'DB Shrugs', muscleGroup: 'shoulders', primaryMuscles: ['traps'], assistingMuscles: ['forearms'], category: 'dumbbell' },
  { id: 'cable-upright-row', name: 'Cable Upright Row', muscleGroup: 'shoulders', primaryMuscles: ['side-delts', 'traps'], assistingMuscles: ['biceps', 'forearms'], category: 'cable' },

  // CHEST
  { id: 'bench-press', name: 'Barbell Bench Press', muscleGroup: 'chest', secondaryMuscles: ['shoulders', 'arms'], primaryMuscles: ['pecs'], assistingMuscles: ['front-delts', 'triceps'], category: 'barbell' },
  { id: 'incline-bench', name: 'Incline Bench Press', muscleGroup: 'chest', primaryMuscles: ['pecs'], assistingMuscles: ['front-delts', 'triceps'], category: 'barbell' },
  { id: 'db-chest-press', name: 'DB Chest Press', muscleGroup: 'chest', primaryMuscles: ['pecs'], assistingMuscles: ['front-delts', 'triceps'], category: 'dumbbell' },
  { id: 'incline-db-press', name: 'Incline DB Press', muscleGroup: 'chest', primaryMuscles: ['pecs'], assistingMuscles: ['front-delts', 'triceps'], category: 'dumbbell' },
  { id: 'cable-fly', name: 'Cable Fly', muscleGroup: 'chest', primaryMuscles: ['pecs'], assistingMuscles: ['front-delts'], category: 'cable' },
  { id: 'pec-deck', name: 'Pec Deck', muscleGroup: 'chest', primaryMuscles: ['pecs'], assistingMuscles: ['front-delts'], category: 'machine' },
  { id: 'weighted-pushups', name: 'Weighted Push-ups', muscleGroup: 'chest', secondaryMuscles: ['shoulders', 'arms'], primaryMuscles: ['pecs'], assistingMuscles: ['front-delts', 'triceps', 'abs'], category: 'bodyweight' },
  { id: 'bw-pushups', name: 'BW Push-ups', muscleGroup: 'chest', primaryMuscles: ['pecs'], assistingMuscles: ['front-delts', 'triceps', 'abs'], category: 'bodyweight' },
  { id: 'cable-crossover', name: 'Cable Crossover', muscleGroup: 'chest', primaryMuscles: ['pecs'], assistingMuscles: ['front-delts'], category: 'cable' },
  { id: 'dips', name: 'Dips', muscleGroup: 'chest', secondaryMuscles: ['arms'], primaryMuscles: ['pecs', 'triceps'], assistingMuscles: ['front-delts'], category: 'bodyweight' },

  // ARMS
  { id: 'barbell-curls', name: 'Barbell Curls', muscleGroup: 'arms', primaryMuscles: ['biceps'], assistingMuscles: ['forearms'], category: 'barbell', drummerNote: 'Bicep load — monitor if wrist/forearm fatigue present' },
  { id: 'hammer-curls', name: 'Hammer Curls', muscleGroup: 'arms', primaryMuscles: ['biceps', 'forearms'], category: 'dumbbell', drummerNote: 'Forearm/brachialis load — skip if forearm fatigue flagged' },
  { id: 'cable-bicep-curls', name: 'Cable Bicep Curls', muscleGroup: 'arms', primaryMuscles: ['biceps'], assistingMuscles: ['forearms'], category: 'cable', drummerNote: 'Moderate forearm engagement' },
  { id: 'preacher-curls', name: 'Preacher Curls', muscleGroup: 'arms', primaryMuscles: ['biceps'], assistingMuscles: ['forearms'], category: 'machine' },
  { id: 'concentration-curls', name: 'Concentration Curls', muscleGroup: 'arms', primaryMuscles: ['biceps'], category: 'dumbbell' },
  { id: 'cable-triceps', name: 'Cable Triceps Pushdown', muscleGroup: 'arms', primaryMuscles: ['triceps'], category: 'cable' },
  { id: 'overhead-tricep-ext', name: 'Overhead Tricep Extension', muscleGroup: 'arms', primaryMuscles: ['triceps'], category: 'dumbbell' },
  { id: 'skull-crushers', name: 'Skull Crushers', muscleGroup: 'arms', primaryMuscles: ['triceps'], category: 'barbell' },
  { id: 'close-grip-bench', name: 'Close-Grip Bench', muscleGroup: 'arms', secondaryMuscles: ['chest'], primaryMuscles: ['triceps'], assistingMuscles: ['pecs', 'front-delts'], category: 'barbell' },
  { id: 'tricep-dips', name: 'Tricep Dips', muscleGroup: 'arms', primaryMuscles: ['triceps'], assistingMuscles: ['pecs', 'front-delts'], category: 'bodyweight' },
  { id: 'reverse-curls', name: 'Reverse Curls', muscleGroup: 'arms', primaryMuscles: ['forearms', 'biceps'], category: 'barbell', drummerNote: 'High forearm engagement — skip if wrist fatigue flagged' },
  { id: 'wrist-curls', name: 'Wrist Curls', muscleGroup: 'arms', primaryMuscles: ['forearms'], category: 'dumbbell', drummerNote: 'Direct wrist load — avoid when drumming fatigue present' },

  // CORE
  { id: 'hanging-leg-raises', name: 'Hanging Leg Raises', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['hip-flexors', 'forearms'], category: 'bodyweight' },
  { id: 'bar-knee-raises', name: 'Bar Knee Raises', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['hip-flexors', 'forearms'], category: 'bodyweight' },
  { id: 'russian-twists', name: 'Russian Twists', muscleGroup: 'core', primaryMuscles: ['obliques', 'abs'], category: 'dumbbell' },
  { id: 'plank', name: 'Plank', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['obliques'], category: 'bodyweight' },
  { id: 'dead-bug', name: 'Dead Bug', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['hip-flexors'], category: 'bodyweight' },
  { id: 'ab-wheel', name: 'Ab Wheel', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['lats', 'obliques'], category: 'bodyweight' },
  { id: 'cable-crunch', name: 'Cable Crunch', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['obliques'], category: 'cable' },
  { id: 'bicycle-crunches', name: 'Bicycle Crunches', muscleGroup: 'core', primaryMuscles: ['abs', 'obliques'], assistingMuscles: ['hip-flexors'], category: 'bodyweight' },
  { id: 'dragon-flag', name: 'Dragon Flag', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['obliques', 'hip-flexors'], category: 'bodyweight' },
  { id: 'pallof-press', name: 'Pallof Press', muscleGroup: 'core', primaryMuscles: ['obliques', 'abs'], category: 'cable' },
  { id: 'side-plank', name: 'Side Plank', muscleGroup: 'core', primaryMuscles: ['obliques'], assistingMuscles: ['abs'], category: 'bodyweight' },
  { id: 'v-ups', name: 'V-Ups', muscleGroup: 'core', primaryMuscles: ['abs'], assistingMuscles: ['hip-flexors'], category: 'bodyweight' },
]

export function getExercisesByMuscle(muscleGroup: MuscleGroup): Exercise[] {
  return EXERCISES.filter(e => e.muscleGroup === muscleGroup)
}

export function searchExercises(query: string): Exercise[] {
  const q = query.toLowerCase()
  return EXERCISES.filter(e => e.name.toLowerCase().includes(q))
}
