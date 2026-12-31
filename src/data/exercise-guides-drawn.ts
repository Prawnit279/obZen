/**
 * Guides for the rest of the library: the lifts with a drawing in `public/figures`
 * that had no steps of their own.
 */

import type { ExerciseGuide } from './exercise-guides'

export const DRAWN_GUIDES: Record<string, ExerciseGuide> = {
  'shoulder-press-bar': {
    primary: ['frontDelts', 'sideDelts'], secondary: ['triceps'],
    steps: [
      'Hold the bar at the collarbone, hands just outside the shoulders.',
      'Squeeze the glutes and pull the ribs down.',
      'Press straight up, moving the head back to let the bar past.',
      'Finish with the bar over the middle of the feet, then lower slowly.',
    ],
  },
  'close-grip-bench-press': {
    primary: ['triceps'], secondary: ['chest', 'frontDelts'],
    steps: [
      'Lie down with the hands about shoulder width on the bar, not touching each other.',
      'Pull the shoulder blades back and take the bar over the shoulders.',
      'Lower to the lower chest with the elbows close to the sides.',
      'Press up until the arms are straight.',
    ],
  },
  'landmine-press': {
    primary: ['frontDelts'], secondary: ['chest', 'triceps'],
    steps: [
      'Hold the end of the bar at the chest with both hands.',
      'Lean in slightly, feet planted, and brace.',
      'Press up and forward until the arms are straight.',
      'Lower slowly back to the chest without arching the back.',
    ],
  },
  'zercher-squat': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'abs'],
    steps: [
      'Rest the bar in the crooks of the elbows, padded if it digs in.',
      'Hold it close to the body, chest up, and brace.',
      'Sit down between the hips, knees in line with the toes.',
      'Drive up through the whole foot without letting the chest drop.',
    ],
  },
  'sumo-deadlift': {
    primary: ['glutes', 'quads', 'adductors'], secondary: ['hamstrings', 'lowerBack', 'traps', 'forearms'],
    steps: [
      'Stand wide, toes turned out, with the bar over the middle of the feet.',
      'Grip inside the knees, arms hanging straight down.',
      'Push the knees out over the toes and lift the chest.',
      'Drive the floor apart, then bring the hips through to stand tall.',
    ],
  },
  'trap-bar-deadlift': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lowerBack', 'traps', 'forearms'],
    steps: [
      'Stand in the middle of the frame and grip the handles at their centre.',
      'Drop the hips, lift the chest and pull the slack out of the bar.',
      'Push the floor away, hips and shoulders rising together.',
      'Stand tall, then lower it under control.',
    ],
  },
  'rack-pull': {
    primary: ['glutes', 'hamstrings', 'lowerBack'], secondary: ['traps', 'lats', 'forearms'],
    steps: [
      'Set the bar on the supports at about knee height.',
      'Hinge at the hips with a flat back and grip just outside the legs.',
      'Brace, then drive the hips forward to stand tall, bar against the thighs.',
      'Hinge back and set it down quietly on the supports.',
    ],
  },
  'good-morning': {
    primary: ['hamstrings', 'glutes'], secondary: ['lowerBack'],
    steps: [
      'Rest a light bar across the upper back, as for a squat.',
      'Stand with the knees softly bent, and brace.',
      'Push the hips back and lower the chest with a flat back until the hamstrings are stretched.',
      'Drive the hips forward to stand tall.',
    ],
  },
  'barbell-hip-thrust': {
    primary: ['glutes'], secondary: ['hamstrings', 'quads'],
    steps: [
      'Sit with the upper back against the bench and the bar, padded, across the hips.',
      'Plant the feet flat and brace.',
      'Drive the hips up until the torso and thighs make one line.',
      'Squeeze the glutes at the top, then lower under control.',
    ],
  },
  'cable-bicep-curls': {
    primary: ['biceps'], secondary: ['forearms'],
    steps: [
      'Set the pulley low, hold the bar palms up and stand tall.',
      'Pin the elbows to the sides.',
      'Curl the bar toward the shoulders without swinging.',
      'Lower slowly until the arms are straight.',
    ],
  },
  'cable-triceps': {
    primary: ['triceps'],
    steps: [
      'Set the pulley high and hold the bar palms down.',
      'Pin the elbows to the sides and lean forward slightly.',
      'Push the bar down until the arms are straight.',
      'Let it rise slowly until the forearms pass level, elbows still.',
    ],
  },
  'arnold-press': {
    primary: ['frontDelts'], secondary: ['sideDelts', 'triceps'],
    steps: [
      'Hold the dumbbells in front of the shoulders, palms facing you.',
      'Press up while opening the elbows and turning the palms forward.',
      'Finish with straight arms over the shoulders.',
      'Turn the palms back toward you on the way down.',
    ],
  },
  'dumbbell-bench-press': {
    primary: ['chest'], secondary: ['frontDelts', 'triceps'],
    steps: [
      'Sit with a dumbbell on each thigh, then lie back and bring them over the chest.',
      'Pull the shoulder blades back and down, feet flat on the floor.',
      'Lower until the dumbbells are level with the chest, forearms upright.',
      'Press up over the shoulders without banging them together.',
    ],
  },
  'hammer-curls': {
    primary: ['biceps', 'forearms'],
    steps: [
      'Stand tall with the dumbbells at your sides, palms facing in.',
      'Pin the elbows to the sides.',
      'Curl up with the thumbs on top the whole way.',
      'Lower slowly until the arms are straight.',
    ],
  },
  'dumbbell-rdl': {
    primary: ['hamstrings', 'glutes'], secondary: ['lowerBack', 'forearms'],
    steps: [
      'Stand tall with a dumbbell in each hand, knees softly bent.',
      'Push the hips back and let the dumbbells slide down close to the legs.',
      'Stop when the hamstrings are stretched and the back is still flat.',
      'Drive the hips forward to stand up.',
    ],
  },
  'rear-delt-fly': {
    primary: ['rearDelts'], secondary: ['traps'],
    steps: [
      'Hinge forward with a flat back, dumbbells hanging under the chest.',
      'Keep a small bend in the elbows.',
      'Raise the arms out to the sides, leading with the elbows.',
      'Lower slowly without the torso moving.',
    ],
  },
  'goblet-squat': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'abs'],
    steps: [
      'Hold one dumbbell upright against the chest, both hands under the top plate.',
      'Feet about shoulder width, toes turned out a little.',
      'Sit down between the hips, elbows passing inside the knees.',
      'Stand up tall, keeping the dumbbell close to the chest.',
    ],
  },
  'reverse-lunge': {
    primary: ['glutes', 'quads'], secondary: ['hamstrings', 'adductors'],
    steps: [
      'Stand tall with a dumbbell in each hand.',
      'Step one foot straight back and land on the toes.',
      'Lower until the back knee is close to the floor, front foot flat.',
      'Push through the front foot to stand. Finish one side, then change.',
    ],
  },
  'curtsy-lunge': {
    primary: ['glutes'], secondary: ['quads', 'adductors'],
    steps: [
      'Stand tall with a dumbbell in each hand.',
      'Step one foot back and across behind the other.',
      'Bend both knees and lower, hips facing forward, front knee over the toes.',
      'Push through the front foot to stand. Finish one side, then change.',
    ],
  },
  'front-foot-elevated-split-squat': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'adductors'],
    steps: [
      'Stand with the front foot on a low step and the back foot behind you on its toes.',
      'Hold a dumbbell in each hand, torso tall.',
      'Lower straight down until the back knee is close to the floor.',
      'Push through the whole front foot to rise. Finish one side, then change.',
    ],
  },
  'step-up': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings'],
    steps: [
      'Stand facing the box with a dumbbell in each hand.',
      'Put one whole foot on the box, knee in line with the toes.',
      'Push through that foot to stand up. Do not jump off the back leg.',
      'Step down slowly. Finish one side, then change.',
    ],
  },
  'russian-twists': {
    primary: ['obliques'], secondary: ['abs'],
    steps: [
      'Sit with the knees bent and lean back until the abs switch on.',
      'Hold the dumbbell in front of the chest with both hands.',
      'Turn the ribs to one side, then the other. The arms follow.',
      'Keep the back long and the hips still. Heels stay down to make it easier.',
    ],
  },
  'single-leg-rdl': {
    primary: ['hamstrings', 'glutes'], secondary: ['lowerBack', 'forearms'],
    steps: [
      'Stand on one leg, that knee softly bent, a dumbbell in each hand.',
      'Hinge at the hip as the other leg reaches straight behind you.',
      'Keep both hips facing the floor and the back flat.',
      'Press through the standing foot to come back up. Finish one side, then change.',
    ],
  },
  'one-arm-db-row': {
    primary: ['lats'], secondary: ['traps', 'biceps', 'rearDelts'],
    steps: [
      'Rest one hand on the bench, hinge forward and set the back flat.',
      'Let the dumbbell hang straight down from the other shoulder.',
      'Pull the elbow back toward the hip, close to the body.',
      'Lower to a full stretch without turning the torso. Finish one side, then change.',
    ],
  },
  'suitcase-carry': {
    primary: ['abs', 'obliques'], secondary: ['forearms', 'traps'],
    steps: [
      'Pick up one dumbbell and stand tall, shoulders level.',
      'Brace so the weight does not pull you to that side.',
      'Walk with short, steady steps.',
      'Put it down with a flat back and change hands.',
    ],
  },
  'rear-delt-raises': {
    primary: ['rearDelts'], secondary: ['traps'],
    steps: [
      'Hinge forward with a flat back, dumbbells hanging under the chest.',
      'Keep a small bend in the elbows.',
      'Raise the arms out to the sides, leading with the elbows.',
      'Lower slowly without the torso moving.',
    ],
  },
  'chest-press-machine': {
    primary: ['chest'], secondary: ['frontDelts', 'triceps'],
    steps: [
      'Set the seat so the handles are level with the middle of the chest.',
      'Pull the shoulder blades back against the pad.',
      'Press forward until the arms are almost straight.',
      'Return slowly until the chest feels a stretch.',
    ],
  },
  'machine-shoulder-press': {
    primary: ['frontDelts'], secondary: ['sideDelts', 'triceps'],
    steps: [
      'Set the seat so the handles start about level with the shoulders.',
      'Sit with the back against the pad and brace.',
      'Press up until the arms are almost straight, shoulders away from the ears.',
      'Lower slowly to shoulder height.',
    ],
  },
  'rear-delt-fly-machine': {
    primary: ['rearDelts'], secondary: ['traps'],
    steps: [
      'Sit facing the pad with the handles at shoulder height.',
      'Keep the chest on the pad and the shoulders down.',
      'Open the arms out and back, elbows slightly bent.',
      'Return slowly without the weight dropping.',
    ],
  },
  'machine-row': {
    primary: ['lats', 'traps'], secondary: ['biceps', 'rearDelts'],
    steps: [
      'Set the seat so the handles are about level with the lower chest.',
      'Sit tall with the chest against the pad and take the handles.',
      'Pull the elbows back past the ribs, shoulder blades together.',
      'Let the arms straighten slowly without the weight dropping.',
    ],
  },
  'lat-pulldown': {
    primary: ['lats'], secondary: ['biceps', 'traps', 'rearDelts'],
    steps: [
      'Set the thigh pad snug and take the bar wider than the shoulders.',
      'Sit tall, lean back slightly and pull the shoulders down.',
      'Pull the bar to the upper chest, elbows driving down.',
      'Let it rise slowly until the arms are straight.',
    ],
  },
  'leg-extension': {
    primary: ['quads'],
    steps: [
      'Line the knees up with the pivot of the machine, pad just above the feet.',
      'Sit back against the pad and hold the handles.',
      'Straighten the legs without kicking.',
      'Squeeze the quads at the top, then lower slowly.',
    ],
  },
  'lying-leg-curl': {
    primary: ['hamstrings'], secondary: ['calves'],
    steps: [
      'Lie face down with the knees just off the edge and in line with the pivot.',
      'Rest the pad just above the heels and press the hips into the bench.',
      'Curl the heels toward the glutes.',
      'Lower slowly until the legs are almost straight.',
    ],
  },
  'hack-squat': {
    primary: ['quads'], secondary: ['glutes', 'hamstrings'],
    steps: [
      'Set the back flat on the pad with the shoulders under the supports.',
      'Place the feet about shoulder width on the platform and release the catches.',
      'Lower under control, knees in line with the toes and hips on the pad.',
      'Push through the whole foot, stopping just short of locking the knees.',
    ],
  },
  'pendulum-squat': {
    primary: ['quads'], secondary: ['glutes', 'hamstrings'],
    steps: [
      'Set the back flat on the pad with the shoulders under the supports.',
      'Place the feet about shoulder width on the platform and release the catch.',
      'Lower under control, knees in line with the toes and heels down.',
      'Push through the whole foot, stopping just short of locking the knees.',
    ],
  },
  'smith-machine-squat': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings'],
    steps: [
      'Set the bar across the upper back and turn it to unhook it.',
      'Place the feet where you can sit straight down without the heels lifting.',
      'Brace, then lower until the thighs are about parallel.',
      'Drive up through the whole foot, and hook the bar back in when the set is done.',
    ],
  },
  'chest-supported-row': {
    primary: ['lats', 'traps'], secondary: ['biceps', 'rearDelts'],
    steps: [
      'Lie chest down on the inclined pad, feet planted behind you.',
      'Let the dumbbells hang with straight arms.',
      'Pull the elbows back and squeeze the shoulder blades together.',
      'Lower until the arms are straight, chest still on the pad.',
    ],
  },
  'machine-kickback': {
    primary: ['glutes'], secondary: ['hamstrings'],
    steps: [
      'Put one foot on the lever and hold the handles.',
      'Lean forward slightly with a flat back, and brace.',
      'Push the foot back from the hip, squeezing the glute.',
      'Return slowly without arching the back. Finish one side, then change.',
    ],
  },
  'band-pull-apart': {
    primary: ['rearDelts'], secondary: ['traps'],
    steps: [
      'Hold the band in front of the chest, arms straight, hands about shoulder width.',
      'Keep the shoulders down and the ribs still.',
      'Pull the hands apart until the band is close to the chest.',
      'Bring them back slowly without letting the band snap.',
    ],
  },
  'banded-kickback': {
    primary: ['glutes'], secondary: ['hamstrings'],
    steps: [
      'Put the band round both ankles and hold on to something steady.',
      'Stand on one leg with that knee soft, and brace.',
      'Push the other leg straight back from the hip, squeezing the glute.',
      'Return slowly, keeping the band tight. Finish one side, then change.',
    ],
  },
  'cable-pull-through': {
    primary: ['glutes', 'hamstrings'], secondary: ['lowerBack'],
    steps: [
      'Set the pulley low, face away and hold the rope between the legs.',
      'Step forward until the cable is tight, knees softly bent.',
      'Push the hips back and let the hands travel between the legs, back flat.',
      'Drive the hips forward to stand tall. The arms only hold on.',
    ],
  },
  'cable-lateral-raises': {
    primary: ['sideDelts'],
    steps: [
      'Set the pulley low and stand side on to it.',
      'Hold the handle in the far hand, so the cable crosses the body.',
      'Raise the arm out to the side to shoulder height, elbow slightly bent.',
      'Lower slowly against the pull. Finish one side, then change.',
    ],
  },
  'half-kneeling-chop': {
    primary: ['obliques'], secondary: ['abs'],
    steps: [
      'Set the pulley high and kneel side on to it, one foot in front.',
      'Hold the handle with both hands and brace.',
      'Pull down and across the body to the far hip, turning the ribs.',
      'Return slowly without the hips moving. Finish one side, then change.',
    ],
  },
  'trap-raises': {
    primary: ['traps'], secondary: ['rearDelts'],
    steps: [
      'Hinge forward with a flat back, dumbbells hanging, thumbs forward.',
      'Pull the shoulders down away from the ears.',
      'Raise straight arms forward and out into a Y, level with the body.',
      'Lower slowly. Use a light weight.',
    ],
  },
  'band-assisted-pull-up': {
    primary: ['lats'], secondary: ['biceps', 'rearDelts', 'forearms'],
    steps: [
      'Loop the band over the bar and stand one foot in it. A thicker band helps more.',
      'Take an overhand grip just outside the shoulders and hang with straight arms.',
      'Pull the elbows down and back until the chin clears the bar.',
      'Lower slowly. Step out carefully, because the band will spring up.',
    ],
  },
  'hanging-knee-raise': {
    primary: ['abs'], secondary: ['obliques', 'forearms'],
    steps: [
      'Hang with straight arms, shoulders pulled down away from the ears.',
      'Bring the knees up toward the chest.',
      'Curl the pelvis up at the top.',
      'Lower slowly until you are still again.',
    ],
  },
  'bench-dip': {
    primary: ['triceps'], secondary: ['chest', 'frontDelts'],
    steps: [
      'Put the hands on the edge of the bench beside the hips, fingers forward.',
      'Walk the feet out and slide the hips just clear of the bench.',
      'Bend the elbows straight back and lower only as far as the shoulders stay comfortable.',
      'Press down through the palms until the arms are straight.',
    ],
  },
  'inverted-row': {
    primary: ['lats', 'traps'], secondary: ['biceps', 'rearDelts'],
    steps: [
      'Set a bar at about waist height and hang under it, heels on the floor.',
      'Make one straight line from head to heels.',
      'Pull the chest to the bar, shoulder blades together.',
      'Lower until the arms are straight. Walk the feet in to make it easier.',
    ],
  },
  'push-up': {
    primary: ['chest'], secondary: ['frontDelts', 'triceps', 'abs'],
    steps: [
      'Lower the body in one piece, elbows angled back.',
      'Touch the chest lightly to the floor.',
      'Press the floor away until the arms are straight.',
      'Put the hands on a bench to make it easier.',
    ],
  },
  'plank': {
    primary: ['abs'], secondary: ['obliques', 'frontDelts'],
    steps: [
      'Rest on the forearms with the elbows under the shoulders.',
      'Step back onto the toes and make one line from head to heels.',
      'Squeeze the glutes and pull the ribs down.',
      'Keep breathing. Stop when the hips start to sag.',
    ],
  },
  'ab-wheel-from-knees': {
    primary: ['abs'], secondary: ['obliques', 'lats'],
    steps: [
      'Kneel on something soft with the wheel under the shoulders.',
      'Tuck the pelvis under and brace the abs.',
      'Roll forward slowly, only as far as the lower back stays flat.',
      'Pull back with the abs until the wheel is under the shoulders again.',
    ],
  },
  'ab-wheel': {
    primary: ['abs'], secondary: ['obliques', 'lats'],
    steps: [
      'Stand with the feet about hip width, hinge down and hold the wheel under the shoulders.',
      'Tuck the pelvis under and brace the abs.',
      'Roll out slowly, only as far as the lower back stays flat.',
      'Pull back with the abs, not by bending the arms. Learn it from the knees first.',
    ],
  },
  'side-plank': {
    primary: ['obliques'], secondary: ['abs'],
    steps: [
      'Lie on one side with the elbow under the shoulder.',
      'Stack the feet and lift the hips.',
      'Make one line from head to feet, hips facing forward.',
      'Keep breathing, and stop when the hips drop. Then change sides.',
    ],
  },
  'bird-dog': {
    primary: ['abs', 'lowerBack'], secondary: ['glutes'],
    steps: [
      'Start on all fours, hands under the shoulders and knees under the hips.',
      'Brace, then reach one arm forward and the opposite leg back.',
      'Hold for a moment with the hips level and the back still.',
      'Return with control and change sides.',
    ],
  },
  'leg-lowers': {
    primary: ['abs'], secondary: ['obliques'],
    steps: [
      'Lie on your back with the legs straight up and the hands beside the hips.',
      'Press the lower back into the floor.',
      'Lower both legs slowly, only as far as the back stays down.',
      'Bring them back up without swinging.',
    ],
  },
  'reverse-crunch': {
    primary: ['abs'], secondary: ['obliques'],
    steps: [
      'Lie on your back, hands beside the hips, knees over the hips.',
      'Press the lower back into the floor.',
      'Curl the hips off the floor, bringing the knees toward the chest.',
      'Lower slowly without swinging the legs.',
    ],
  },
  'glute-bridge': {
    primary: ['glutes'], secondary: ['hamstrings'],
    steps: [
      'Lie on your back, knees bent, feet flat and close enough to brush with the fingertips.',
      'Brace and press the lower back gently toward the floor.',
      'Push through the heels to lift the hips until shoulders, hips and knees line up.',
      'Squeeze the glutes, then lower under control.',
    ],
  },
  'frog-pump': {
    primary: ['glutes'], secondary: ['adductors'],
    steps: [
      'Lie on your back, soles of the feet together and knees dropped open.',
      'Bring the heels close to the hips and brace.',
      'Push through the outer edges of the feet to lift the hips.',
      'Squeeze the glutes at the top, then lower under control.',
    ],
  },
  'single-leg-hip-thrust': {
    primary: ['glutes'], secondary: ['hamstrings'],
    steps: [
      'Rest the upper back on the bench, one foot flat on the floor.',
      'Lift the other leg and keep it there.',
      'Drive through the planted foot until the hips are level with the knee.',
      'Lower slowly without letting the hips tip. Finish one side, then change.',
    ],
  },
  'stability-ball-curl': {
    primary: ['hamstrings'], secondary: ['glutes'],
    steps: [
      'Lie on your back with the heels on the ball.',
      'Lift the hips until the body is in one line.',
      'Bend the knees to roll the ball toward you, hips staying up.',
      'Straighten the legs slowly.',
    ],
  },
  'nordic-negative': {
    primary: ['hamstrings'], secondary: ['glutes', 'calves'],
    steps: [
      'Kneel on something soft with the ankles held down firmly.',
      'Make one line from knees to head and brace.',
      'Lean forward as slowly as you can, hips straight.',
      'Catch yourself with the hands and push back up to the start.',
    ],
  },
  'kettlebell-deadlift': {
    primary: ['glutes', 'hamstrings'], secondary: ['lowerBack', 'quads', 'forearms'],
    steps: [
      'Stand over the bell with the handle between the ankles.',
      'Push the hips back, bend the knees a little and take the handle in both hands.',
      'Brace with a flat back, then push the floor away to stand tall.',
      'Send the hips back again to set it down between the feet.',
    ],
  },
  'bar-knee-raises': {
    primary: ['abs'], secondary: ['obliques', 'forearms'],
    steps: [
      'Hang with straight arms, shoulders pulled down away from the ears.',
      'Bring the knees up toward the chest.',
      'Curl the pelvis up at the top.',
      'Lower slowly until you are still again.',
    ],
  },
}
