/**
 * More Pitta guidance than the one-line profile in `doshas.ts` has room for.
 *
 * Traditional advice, kept to food, habits and rest. No herbs, supplements or
 * remedies for pain: some Ayurvedic products carry heavy metals
 * (nccih.nih.gov/health/ayurvedic-medicine-in-depth), and pain is a doctor's to
 * read. Tastes and foods agree with kripalu.org's Pitta advice; the rest comes
 * from the notes in `ayurveda.ts` and ordinary good sense.
 */

export interface GuideGroup {
  topic: string
  lines: string[]
}

/** Join the daily rotation on Home, and are listed by topic in the guide. */
export const PITTA_TIPS: GuideGroup[] = [
  {
    topic: 'Food and drink',
    lines: [
      'Cooling food need not be cold: rice, cucumber, coconut and leafy greens all count',
      'Sweet, bitter and astringent tastes settle Pitta; sour, salty and spicy ones stir it up',
      'Add something bitter today; leafy greens are the easy one',
      'Eat at regular times; a skipped meal is a quick way to a short temper',
      'Swap chilli for coriander, fennel or mint',
      'Cook onion and garlic rather than eating them raw',
      'Mung beans are the classic Pitta protein: light and easy to digest',
      'Chew a few fennel seeds after a meal',
      'Go easy on coffee and alcohol; both count as heating',
      'Sit down to eat, with the screen off',
    ],
  },
  {
    topic: 'Training',
    lines: [
      'Train against your plan, not against the person beside you',
      'Rest days are part of the plan; Pitta is the type that skips them',
      'Pick the cooler room, or stand near the fan',
      'Sip water through the session instead of catching up afterwards',
      'Pain is a reason to stop, not something to push through',
      'Finish with a few slow breaths before you pack up',
    ],
  },
  {
    topic: 'Mind and evening',
    lines: [
      'Try cooling breath: in through a curled tongue, out through the nose',
      'Before answering something annoying, take a few slow breaths',
      'Good enough today beats perfect and worn out',
      'A walk in the cool of the evening is a classic way to settle Pitta',
      'Leave a gap between finishing work and going to bed',
      'Do one thing today that nobody is keeping score of',
    ],
  },
]

/** What to try first when the usual signs of too much Pitta show up. */
export const PITTA_RUNS_HIGH: GuideGroup[] = [
  {
    topic: 'Overheating in training',
    lines: [
      'Stop, move somewhere cool and drink water',
      'Put a cool towel on your neck',
      'Dizzy, sick or confused? Get medical help',
    ],
  },
  {
    topic: 'Irritable or impatient',
    lines: [
      'Cooling breath, or a few slow breaths through the nose',
      'Eat something if a meal is overdue',
      'Skip anything competitive for the day',
    ],
  },
  {
    topic: 'Heartburn',
    lines: [
      'Leave out spicy, sour and fried food for a few days',
      'Eat dinner earlier, and walk a little afterwards',
      'See a doctor if it keeps coming back',
    ],
  },
  {
    topic: 'Racing mind at night',
    lines: [
      'Put screens away well before bed',
      'Write down what is on your mind',
      'Have warm milk, or rub a little coconut oil into your feet',
    ],
  },
  {
    topic: 'Worn out',
    lines: [
      'Plan rest the way you plan work',
      'Take a day off news and social media',
      'Spend some time outside without a goal',
    ],
  },
]
