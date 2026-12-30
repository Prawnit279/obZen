/**
 * More Pitta guidance than the one-line profile in `doshas.ts` has room for.
 *
 * Traditional advice. Tastes and foods agree with kripalu.org's Pitta advice; the
 * rest comes from the notes in `ayurveda.ts` and ordinary good sense.
 *
 * Herbs are listed by traditional use, never as a treatment and never with a
 * dose. Each caution was read from a source: NCCIH (ashwagandha, licorice,
 * turmeric, aloe, heavy metals in Ayurvedic products), Memorial Sloan Kettering
 * (neem, guggul, boswellia, triphala, amalaki), the Merck Manual (brahmi, holy
 * basil), LiverTox (guduchi) and drugs.com (shatavari). Left out of the notes on
 * purpose: baking soda or vinegar for heartburn, sun gazing, oil in the nose,
 * jatamansi (no safety source read), and any herb for joint pain, which is a
 * doctor's or physio's to look at.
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

export const HERB_WARNING =
  'Traditional uses, not proven treatments. Ask a doctor or pharmacist before taking any of these, '
  + 'above all with other medicine, before surgery, or if pregnant or breastfeeding. Some Ayurvedic '
  + 'products contain lead, mercury or arsenic, so choose ones an independent lab has tested.'

/** Kitchen amounts, in food or tea. */
export const PITTA_HERBS: GuideGroup[] = [
  {
    topic: 'Everyday kitchen herbs',
    lines: [
      'Fennel: chewed after meals, or steeped as tea',
      'Coriander: leaves on food, seeds in tea',
      'Mint: in water, tea or yoghurt',
      'Cardamom: in rice, milk or tea',
      'Turmeric: a pinch in cooking or warm milk',
    ],
  },
]

/** Sold as capsules, powders or extracts, each with what to know before taking it. */
export const PITTA_SUPPLEMENTS: GuideGroup[] = [
  {
    topic: 'For stress and sleep',
    lines: [
      'Ashwagandha: can cause drowsiness and, rarely, liver injury. Not with thyroid or autoimmune conditions. Interacts with medicine for thyroid, diabetes, blood pressure and sleep',
      'Brahmi: can upset the stomach and slow the heart. Not with thyroid medicine',
      'Holy basil (tulsi): can slow blood clotting. Not with blood thinners',
    ],
  },
  {
    topic: 'For digestion',
    lines: [
      'Triphala: can upset the stomach, and can change how some medicines work',
      'Licorice: can disturb the heart rhythm. Not with high blood pressure, or heart or kidney conditions',
      'Shatavari: not with an asparagus allergy, and may interact with lithium',
      'Amalaki (Indian gooseberry): ask first during cancer treatment',
      'Aloe: swallowing it can cause cramps and diarrhoea, and leaf extract has been linked to hepatitis',
    ],
  },
  {
    topic: 'For skin and heat',
    lines: [
      'Neem: never swallow the oil; it has caused serious poisoning. On skin it can cause a rash',
      'Guduchi (giloy): linked to many cases of liver injury, some severe',
    ],
  },
  {
    topic: 'Often sold for joints',
    lines: [
      'Turmeric or curcumin extract: high-absorption kinds have been linked to liver damage',
      'Boswellia: may raise bleeding risk with blood thinners',
      'Guggul: can stop other medicines working as well',
      'Joint or back pain is one for a doctor or physio, not a supplement',
    ],
  },
]

/** What to try first when the usual signs of too much Pitta show up. */
export const PITTA_RUNS_HIGH: GuideGroup[] = [
  {
    topic: 'Overheating in training',
    lines: [
      'Stop, move somewhere cool and drink water',
      'Put a cool towel on your neck, and sip coconut water',
      'Dizzy, sick or confused? Get medical help',
    ],
  },
  {
    topic: 'Irritable or impatient',
    lines: [
      'Cooling breath, or a few slow breaths through the nose',
      'Eat something if a meal is overdue',
      'Spray a little rose water on your face',
      'Skip anything competitive for the day',
    ],
  },
  {
    topic: 'Heartburn',
    lines: [
      'Leave out spicy, sour and fried food for a few days',
      'Eat dinner three hours or more before bed, and walk a little afterwards',
      'Sip cooled ajwain (carom seed) water, or chew fennel seeds',
      'Sleep on your left side',
      'See a doctor if it keeps coming back',
    ],
  },
  {
    topic: 'Upset or heavy stomach',
    lines: [
      'Drink CCF tea: equal parts cumin, coriander and fennel seeds, steeped in hot water',
      'Walk for five to ten minutes after meals',
      'Make lunch the biggest meal and dinner a light one',
    ],
  },
  {
    topic: 'Hot or irritated skin',
    lines: [
      'Take a cool, not cold, bath and wear loose cotton',
      'Smooth on plain coconut oil; stop if it stings or gets worse',
      'See a doctor about a rash that spreads, blisters or comes with a fever',
    ],
  },
  {
    topic: 'Headache',
    lines: [
      'Rest in a cool, dark room with a cool cloth on your forehead',
      'Drink water, and rub a little coconut oil into your temples',
      'Sudden, severe, or after a knock to the head? Get medical help',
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
      'Massage your arms and legs with warm coconut oil before a bath',
      'Take a day off news and social media',
      'Spend some time outside without a goal',
    ],
  },
]
