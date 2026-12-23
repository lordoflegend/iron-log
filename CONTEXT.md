# IronLog — Project Context

> **Repository:** `lordoflegend/workout-tracker` (Private)  
> **App Name:** IronLog (Hevy-inspired offline-first workout tracker PWA, minus social features)  
> **Last Updated:** 2026-12-23

---

## 1. Key Product & Technical Decisions

- **Product Scope:** Build a fast, gym-ready strength & hypertrophy tracker inspired by Hevy, focusing on logging speed, progressive overload, routines, analytics, and practical lifting tools—deferring social features for later. No artificial limits (unlimited routines, folders, and custom exercises).
- **Platform:** **Web App / PWA** (installable on phone & desktop via `vite-plugin-pwa`), chosen for instant cross-device testing and offline reliability.
- **Data Architecture (Local-First):** All data lives locally in the browser using **Dexie.js (IndexedDB)** with UUIDs and timestamps so optional cloud sync can be layered on later without schema rewrites. Active workout state and rest-timer deadlines persist in `localStorage` via **Zustand `persist`** so closing or refreshing the tab mid-workout never loses a set.
- **Tech Stack:**
  - **Frontend:** Vite 6 + React 19 + TypeScript (strict) + Tailwind CSS v4 + Lucide Icons
  - **Storage & State:** Dexie 4 + `dexie-react-hooks` + Zustand 5
  - **Charts & Visuals:** Recharts + custom offline SVG anatomy & movement logos
  - **Build & Caching:** `vite-plugin-pwa` (Workbox service worker precache) with clean Rollup vendor chunking (`vendor-db`, `vendor-charts`, `vendor-icons`).

---

## 2. Current State

All **5 core build phases** plus visual anatomy & exercise logos are complete, verified with `npm run typecheck` and `npm run build` (zero TypeScript errors, zero Vite bundle warnings):

- **Phase 1 — Foundation & Exercise Library:**
  - IndexedDB schema (`exercises`, `routineFolders`, `routines`, `workouts`, `bodyMetrics`, `settings`) pre-seeded with **75 exercises**.
  - Dark-first responsive shell (mobile bottom tab bar + desktop sidebar).
  - Live search, muscle-group & equipment filters, custom-only toggle, custom exercise creator/editor/delete, and persisted Settings (`kg`/`lb`, default rest timer, RPE toggle, screen wake lock).
- **Phase 2 — Active Workout Logger:**
  - Full-screen workout logger with live duration, volume, and completed sets header.
  - Inline **Previous** performance lookup (tap to fill, or auto-fill on check-off), set types (`N` / `W` / `F` / `D`), optional RPE column, per-exercise rest timers & notes, exercise reorder/replace, and color-coded **Superset** linking.
  - Automatic **Rest Timer Banner** (`-15s` / `+15s` / `Skip`, Web Audio chime), **Minimized Workout Bar** for multitasking, Wake Lock support, and post-workout summary modal with automatic **PR detection** (best weight, estimated 1RM, best set volume).
- **Phase 3 — Routine Builder & Folders:**
  - Unlimited routines & collapsible folders, duplicate/move/rename/delete, and a one-tap **Sample Push / Pull / Legs Pack**.
  - Full-screen Routine Editor supporting target weights, single reps or rep ranges (`8-12`), set types, rest timers, notes, and supersets.
  - One-tap launch from Workout or Routines tabs (with active-session conflict guard), automatic **"Update Routine Template"** prompt when a finished routine workout changes, and **"Save Workout as Routine"** for empty sessions.
- **Phase 4 — History, Calendar & Analytics:**
  - Monthly interactive calendar with workout-day highlights and date filtering, weekly streak & volume KPIs, and inline **Workout Detail & Editor** (edit past sets/notes, recalculate totals, delete, or save as routine).
  - **Analytics** sub-tab (`30D` / `90D` / `All`): weekly Volume/Sets/Workouts Recharts bar chart, Muscle Group Breakdown, and Top Exercises PR leaderboard.
  - **Exercise Progression Charts** (Est. 1RM, Max Weight, Session Volume) + chronological set history inside the Exercise Detail sheet.
  - **Body Metrics** tracker (bodyweight & body fat % log + Recharts trend line).
- **Phase 5 — "Better Than Hevy" Upgrades:**
  - **Visual Barbell Plate Calculator** (`kg`/`lb` color-coded per-side plate diagram, Olympic/Light/EZ/No-Bar presets) accessible in active workouts & Settings.
  - **Smart Warm-up Set Generator** (progressive ramp rounded to loadable plate increments, one-tap prepend as `W` sets).
  - **Data Portability:** Full JSON backup/restore + Hevy-compatible CSV export & **Hevy CSV import** (auto-matching/creating custom exercises, preserving set types, supersets, RPE, and unit conversion).
- **Visual Upgrades:**
  - **Interactive Front & Back SVG Muscle Body Map** (`src/components/exercises/MuscleBodyMap.tsx`) highlighting primary/secondary muscles in Exercise Details, click-to-toggle in the Custom Exercise editor, and volume-shaded **Muscle Heatmap** in Analytics.
  - **Custom SVG Exercise Logos** (`src/components/exercises/ExerciseLogo.tsx`) with 18 movement/equipment glyphs color-coded by primary muscle across all views.

### Key Source Layout
- `src/db/database.ts` — Dexie IndexedDB schema & idempotent seeding
- `src/store/activeWorkoutStore.ts` — Crash-safe persisted workout & rest-timer state
- `src/components/workout/` — Workout hub, active logger, exercise cards, picker, rest banner, minimized bar, summary modal
- `src/components/routines/` — Routines tab, folder management, routine cards, routine editor
- `src/components/exercises/` — Exercise library, detail sheet, custom modal, `MuscleBodyMap`, `ExerciseLogo`
- `src/components/history/` — Calendar/history log, analytics charts, workout detail/editor, body metrics
- `src/components/tools/` — Plate Calculator & Warm-up Generator modals
- `src/utils/` — Metrics/PRs, analytics, routine helpers, plate calculator, warm-up generator, JSON/Hevy CSV portability

---

## 3. Next 3 Steps

1. **Deploy as a Live HTTPS PWA for Real Gym Testing:**
   - Host the production build on Vercel or Cloudflare Pages (HTTPS is required for iOS/Android "Add to Home Screen", offline service worker caching, and Screen Wake Lock in the gym).
   - Verify mobile touch targets, numeric keypad flow, and offline cold-start behavior on a real phone.
2. **Add Automated Unit & End-to-End Tests:**
   - Set up **Vitest** for pure domain logic (`workoutMetrics`, PR detection, `plateCalculator`, `warmupGenerator`, `analyticsHelpers`, and `dataPortability` JSON/Hevy CSV round-trip parsing).
   - Add a smoke E2E flow (**Playwright**) covering starting a routine, logging sets, finishing a workout, and verifying history + PR updates.
3. **Cloud Sync & Power-Lifter Refinements (Optional Next Milestone):**
   - Add optional authentication & multi-device cloud sync (e.g., Supabase Postgres with offline queue/sync on top of Dexie) while preserving offline-first speed.
   - Add customizable gym plate inventory (e.g., micro-plates / missing 15 kg plates) and browser notifications/haptic vibration when the rest timer ends.
