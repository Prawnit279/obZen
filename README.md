# obZen

> Personal training log. Works offline. Built for one.

[![Deploy](https://github.com/Prawnit279/obZen/actions/workflows/deploy.yml/badge.svg)](https://github.com/Prawnit279/obZen/actions/workflows/deploy.yml)

**[→ Live App](https://prawnit279.github.io/obZen/)**

---

## What It Is

obZen is an offline-first training app: a React + TypeScript PWA with no backend,
no accounts and no cloud sync.

- All data stays in the browser, in IndexedDB and localStorage.
- A JSON backup, made by hand from Settings, is the only way data leaves the device.
- Every push to `main` runs the tests, then deploys to GitHub Pages.

The name comes from the Meshuggah album.

**Install it:** on iOS, Safari → Share → Add to Home Screen. On Android,
Chrome → Install App.

---

## What It Does

**Home.** The day at a glance: a readiness check-in, today's lift with its sets,
coaching tips and Start session.

**Train**
- Set-by-set logging of weight and reps, with drag to reorder, swaps and circuits.
- 141 exercises by style (powerlifting, calisthenics, kettlebell) and by muscle,
  with steps and the muscles worked. Tap the plus to add one to today.
- A training week of 2 to 6 days, session history, and tools: 1-rep max,
  Wilks/DOTS and a 5/3/1 calculator.

**Plan**
- Follow 5/3/1, Boring But Big, or Tactical Barbell (Operator, Fighter, Zulu
  Standard, Zulu I/A, Gladiator, Mass).
- Each lift moves forward from what was logged, with warm-ups and plates worked out.
- A questionnaire recommends a programme and says why.

**Progress**
- Strength: lift trends, records and strength standards.
- Body: weigh-ins, bodyweight ratios and calisthenics ladders.
- Workload: weekly volume, volume history and attendance.
- Prints to PDF from any theme.

**More.** The questionnaire and Settings (profile, themes, backup and restore).

**Nine themes:** Amethyst (default), Carbon, Pumpkin, Posh, Material, Forest,
Astro, Current and Fire.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript (strict), Vite 5, React Router 6 |
| Styling | Tailwind CSS and CSS custom properties |
| State | Zustand, saved to localStorage |
| Database | Dexie 4 (IndexedDB), schema version 4 |
| Drag and drop | dnd-kit |
| PWA | vite-plugin-pwa and Workbox |
| Tests | Vitest, Testing Library, fake-indexeddb |

---

## Running Locally

```bash
git clone https://github.com/Prawnit279/obZen.git
cd obZen
npm install
npm run dev
```

```bash
npm run test    # tests
npm run build   # type-check and production build
```

How the app fits together, and why, is in [`.claude/STATUS.md`](.claude/STATUS.md).

---

## Philosophy

Built for one person, with no compromises for a general audience. The app evolves
from real usage, not hypothetical users.

**No analytics. No tracking. No ads. No subscriptions. Data never leaves the device
unless you export it.**
