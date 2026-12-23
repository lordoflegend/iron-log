# IronLog — Workout Tracker

A fast, offline-first strength & hypertrophy workout tracker PWA inspired by Hevy (without the social bloat).

## Tech Stack
- **Vite + React + TypeScript**
- **Tailwind CSS v4** (dark-first, mobile-friendly UI)
- **Dexie.js (IndexedDB)** for offline-first local storage
- **Zustand** for lightweight UI & active workout state
- **vite-plugin-pwa** for installable PWA & offline caching
- **Recharts** for progress analytics & charts

## Development

```bash
npm install
npm run dev
```

## Build & Typecheck

```bash
npm run typecheck
npm run build
```

## Roadmap
- **Phase 1 (Complete):** Project scaffold, IndexedDB schema, 75+ seeded exercises, responsive dark app shell, Exercises Library (search, muscle/equipment filters, detail sheets, custom exercise creator), and persisted Settings.
- **Phase 2 (Complete):** Active Workout Logger (live duration/volume/sets header, previous-set benchmarks with tap-to-fill, set types `N`/`W`/`F`/`D`, automatic rest timer with audio chime & `-15s`/`+15s`/Skip controls, superset linking, minimize-to-bar multitasking, Wake Lock, crash-safe local persistence, and post-workout summary with automatic PR detection).
- **Phase 3 (Complete):** Routine Builder & Folders (unlimited templates & folders, target weights & rep ranges like `8-12`, supersets, per-exercise rest timers & notes, duplicate/move/rename, sample Push/Pull/Legs pack, one-tap launch into active workouts, "Update Routine Template" on finish, and "Save Workout as Routine").
- **Phase 4 (Complete):** Workout History, Monthly Calendar, Workout Detail/Editor (edit past sets, notes, delete, save as routine), Weekly Volume/Sets/Workouts Charts, Muscle Group Distribution, Exercise Progression Charts (Est. 1RM, Max Weight, Session Volume) & Set History, and Body Metrics Tracker with Bodyweight Trend Chart.
- **Phase 5 (Complete):** Visual Barbell Plate Calculator (inside active workouts & Settings), Smart Progressive Warm-up Set Generator, Full JSON Backup/Restore, Hevy-Compatible CSV Export & Import (with automatic custom exercise matching), and Vite bundle code-splitting.
