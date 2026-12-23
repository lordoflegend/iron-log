import { db } from '@/db/database';
import type {
  BodyMetric,
  Exercise,
  Routine,
  RoutineFolder,
  SetType,
  UserSettings,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@/types/workout';
import { calculateWorkoutTotals } from './workoutMetrics';
import { toLocalDateKey } from './analyticsHelpers';

export interface IronLogBackupPayload {
  app: 'IronLog';
  version: 1;
  exportedAt: string;
  data: {
    exercises: Exercise[];
    routineFolders: RoutineFolder[];
    routines: Routine[];
    workouts: Workout[];
    bodyMetrics: BodyMetric[];
    settings?: UserSettings;
  };
}

export interface ImportResultSummary {
  workouts: number;
  routines: number;
  exercises: number;
  bodyMetrics: number;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Export complete local IndexedDB state as a portable JSON backup. */
export async function exportJsonBackup(): Promise<void> {
  const [exercises, routineFolders, routines, workouts, bodyMetrics, settings] =
    await Promise.all([
      db.exercises.toArray(),
      db.routineFolders.toArray(),
      db.routines.toArray(),
      db.workouts.toArray(),
      db.bodyMetrics.toArray(),
      db.settings.get('default'),
    ]);

  const payload: IronLogBackupPayload = {
    app: 'IronLog',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      exercises,
      routineFolders,
      routines,
      workouts,
      bodyMetrics,
      settings,
    },
  };

  const dateTag = toLocalDateKey(new Date());
  triggerFileDownload(
    `ironlog-backup-${dateTag}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

/** Merge/restore an IronLog JSON backup into IndexedDB. */
export async function importJsonBackup(
  jsonText: string
): Promise<ImportResultSummary> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON file.');
  }

  const obj = parsed as Partial<IronLogBackupPayload>;
  if (!obj || obj.app !== 'IronLog' || !obj.data) {
    throw new Error('This file is not a valid IronLog JSON backup.');
  }

  const {
    exercises = [],
    routineFolders = [],
    routines = [],
    workouts = [],
    bodyMetrics = [],
    settings,
  } = obj.data;

  await db.transaction(
    'rw',
    [
      db.exercises,
      db.routineFolders,
      db.routines,
      db.workouts,
      db.bodyMetrics,
      db.settings,
    ],
    async () => {
      if (exercises.length > 0) await db.exercises.bulkPut(exercises);
      if (routineFolders.length > 0) await db.routineFolders.bulkPut(routineFolders);
      if (routines.length > 0) await db.routines.bulkPut(routines);
      if (workouts.length > 0) await db.workouts.bulkPut(workouts);
      if (bodyMetrics.length > 0) await db.bodyMetrics.bulkPut(bodyMetrics);
      if (settings) await db.settings.put(settings);
    }
  );

  return {
    workouts: workouts.length,
    routines: routines.length,
    exercises: exercises.filter((e) => e.isCustom).length,
    bodyMetrics: bodyMetrics.length,
  };
}

function csvEscape(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatHevyTimestamp(ts: number): string {
  const d = new Date(ts);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const day = d.getDate();
  const mon = months[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${mon} ${year}, ${hh}:${mm}`;
}

/**
 * Export all logged workouts in Hevy-compatible CSV format.
 */
export async function exportHevyCsv(): Promise<number> {
  const [workouts, exercises, settings] = await Promise.all([
    db.workouts.orderBy('endedAt').reverse().toArray(),
    db.exercises.toArray(),
    db.settings.get('default'),
  ]);

  const exerciseNameById = new Map(exercises.map((e) => [e.id, e.name]));
  const weightCol = settings?.weightUnit === 'lb' ? 'weight_lbs' : 'weight_kg';

  const header = [
    'title',
    'start_time',
    'end_time',
    'description',
    'exercise_title',
    'superset_id',
    'exercise_notes',
    'set_index',
    'set_type',
    weightCol,
    'reps',
    'distance_km',
    'duration_seconds',
    'rpe',
  ];

  const rows: string[] = [header.join(',')];

  for (const w of workouts) {
    // Map UUID supersetIds to short numeric indices per workout (Hevy style: 0, 1, ...)
    const supersetIndexMap = new Map<string, number>();
    let ssCounter = 0;

    for (const ex of w.exercises) {
      let ssId = '';
      if (ex.supersetId) {
        if (!supersetIndexMap.has(ex.supersetId)) {
          supersetIndexMap.set(ex.supersetId, ssCounter++);
        }
        ssId = String(supersetIndexMap.get(ex.supersetId));
      }

      const exTitle = exerciseNameById.get(ex.exerciseId) ?? 'Exercise';
      ex.sets.forEach((s, setIdx) => {
        const distKm =
          s.distanceMeters !== undefined
            ? Math.round((s.distanceMeters / 1000) * 1000) / 1000
            : '';

        rows.push(
          [
            csvEscape(w.title),
            csvEscape(formatHevyTimestamp(w.startedAt)),
            csvEscape(formatHevyTimestamp(w.endedAt)),
            csvEscape(w.notes ?? ''),
            csvEscape(exTitle),
            csvEscape(ssId),
            csvEscape(ex.notes ?? ''),
            csvEscape(setIdx),
            csvEscape(s.type === 'drop' ? 'dropset' : s.type),
            csvEscape(s.weight ?? ''),
            csvEscape(s.reps ?? ''),
            csvEscape(distKm),
            csvEscape(s.durationSec ?? ''),
            csvEscape(s.rpe ?? ''),
          ].join(',')
        );
      });
    }
  }

  const dateTag = toLocalDateKey(new Date());
  triggerFileDownload(
    `ironlog-workouts-hevy-${dateTag}.csv`,
    rows.join('\n'),
    'text/csv;charset=utf-8;'
  );

  return workouts.length;
}

/** RFC-4180 compliant CSV parser handling quoted commas and embedded newlines. */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 1;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function parseHevyDate(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Date.now();
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) return parsed;
  // Fallback for "23 Dec 2026, 09:30" without comma issues
  const normalized = trimmed.replace(',', '');
  const retry = Date.parse(normalized);
  return Number.isNaN(retry) ? Date.now() : retry;
}

function normalizeSetType(raw: string): SetType {
  const lower = raw.trim().toLowerCase();
  if (lower === 'warmup' || lower === 'warm-up' || lower === 'w') return 'warmup';
  if (lower === 'failure' || lower === 'f') return 'failure';
  if (lower === 'drop' || lower === 'dropset' || lower === 'drop_set' || lower === 'd') {
    return 'drop';
  }
  return 'normal';
}

function parseOptionalNumber(raw: string | undefined): number | undefined {
  if (!raw || !raw.trim()) return undefined;
  const n = Number(raw.trim());
  return Number.isNaN(n) ? undefined : n;
}

/**
 * Import workouts from a Hevy CSV export (or IronLog CSV export).
 * Automatically creates custom exercises for any exercise names not in the library.
 */
export async function importHevyCsv(
  csvText: string
): Promise<ImportResultSummary> {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error('CSV file has no workout rows.');
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => headers.indexOf(name);

  const titleIdx = col('title');
  const startIdx = col('start_time');
  const endIdx = col('end_time');
  const descIdx = col('description');
  const exTitleIdx = col('exercise_title');
  const ssIdx = col('superset_id');
  const exNotesIdx = col('exercise_notes');
  const setTypeIdx = col('set_type');
  const weightKgIdx = col('weight_kg');
  const weightLbsIdx = col('weight_lbs');
  const repsIdx = col('reps');
  const distKmIdx = col('distance_km');
  const distMilesIdx = col('distance_miles');
  const durIdx = col('duration_seconds');
  const rpeIdx = col('rpe');

  if (exTitleIdx === -1 || startIdx === -1) {
    throw new Error(
      'CSV columns do not match Hevy format (expected start_time and exercise_title).'
    );
  }

  const [existingExercises, settings] = await Promise.all([
    db.exercises.toArray(),
    db.settings.get('default'),
  ]);
  const preferredUnit = settings?.weightUnit ?? 'kg';

  const exerciseByLowerName = new Map<string, Exercise>();
  for (const ex of existingExercises) {
    exerciseByLowerName.set(ex.name.trim().toLowerCase(), ex);
  }

  const newCustomExercises: Exercise[] = [];

  type DraftWorkoutGroup = {
    title: string;
    startedAt: number;
    endedAt: number;
    notes?: string;
    exercises: WorkoutExercise[];
    supersetUuidMap: Map<string, string>;
  };

  const workoutGroups = new Map<string, DraftWorkoutGroup>();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const exName = (r[exTitleIdx] ?? '').trim();
    if (!exName) continue;

    const rawStart = r[startIdx] ?? '';
    const rawEnd = endIdx !== -1 ? (r[endIdx] ?? '') : '';
    const title = (titleIdx !== -1 ? r[titleIdx] : '')?.trim() || 'Imported Workout';
    const workoutKey = `${title}__${rawStart.trim()}`;

    let group = workoutGroups.get(workoutKey);
    if (!group) {
      const startedAt = parseHevyDate(rawStart);
      const endedAt = rawEnd.trim() ? parseHevyDate(rawEnd) : startedAt + 45 * 60 * 1000;
      group = {
        title,
        startedAt,
        endedAt: Math.max(startedAt + 60_000, endedAt),
        notes: descIdx !== -1 ? r[descIdx]?.trim() || undefined : undefined,
        exercises: [],
        supersetUuidMap: new Map(),
      };
      workoutGroups.set(workoutKey, group);
    }

    // Match or create exercise
    const lowerName = exName.toLowerCase();
    let exMeta = exerciseByLowerName.get(lowerName);
    if (!exMeta) {
      const now = Date.now();
      exMeta = {
        id: `custom-${crypto.randomUUID()}`,
        name: exName,
        primaryMuscle: 'full_body',
        secondaryMuscles: [],
        equipment: 'other',
        type: 'weight_reps',
        isCustom: true,
        createdAt: now,
        updatedAt: now,
      };
      exerciseByLowerName.set(lowerName, exMeta);
      newCustomExercises.push(exMeta);
    }

    // Resolve superset group ID if present
    const rawSs = ssIdx !== -1 ? (r[ssIdx] ?? '').trim() : '';
    let supersetId: string | undefined;
    if (rawSs) {
      if (!group.supersetUuidMap.has(rawSs)) {
        group.supersetUuidMap.set(rawSs, crypto.randomUUID());
      }
      supersetId = group.supersetUuidMap.get(rawSs);
    }

    // Append set to the last exercise if same exerciseId, otherwise start a new WorkoutExercise block
    let currentEx = group.exercises[group.exercises.length - 1];
    if (!currentEx || currentEx.exerciseId !== exMeta.id) {
      currentEx = {
        id: crypto.randomUUID(),
        exerciseId: exMeta.id,
        order: group.exercises.length,
        restTimerSec: settings?.defaultRestTimerSec ?? 90,
        notes: exNotesIdx !== -1 ? r[exNotesIdx]?.trim() || undefined : undefined,
        supersetId,
        sets: [],
      };
      group.exercises.push(currentEx);
    }

    // Parse weight (convert if file unit differs from preferredUnit)
    let weight: number | undefined;
    const wKg = weightKgIdx !== -1 ? parseOptionalNumber(r[weightKgIdx]) : undefined;
    const wLbs = weightLbsIdx !== -1 ? parseOptionalNumber(r[weightLbsIdx]) : undefined;

    if (preferredUnit === 'kg') {
      if (wKg !== undefined) weight = wKg;
      else if (wLbs !== undefined) weight = Math.round((wLbs / 2.20462) * 10) / 10;
    } else {
      if (wLbs !== undefined) weight = wLbs;
      else if (wKg !== undefined) weight = Math.round(wKg * 2.20462 * 10) / 10;
    }

    const reps = repsIdx !== -1 ? parseOptionalNumber(r[repsIdx]) : undefined;
    const distKm = distKmIdx !== -1 ? parseOptionalNumber(r[distKmIdx]) : undefined;
    const distMi =
      distMilesIdx !== -1 ? parseOptionalNumber(r[distMilesIdx]) : undefined;
    const distanceMeters =
      distKm !== undefined
        ? Math.round(distKm * 1000)
        : distMi !== undefined
          ? Math.round(distMi * 1609.34)
          : undefined;
    const durationSec = durIdx !== -1 ? parseOptionalNumber(r[durIdx]) : undefined;
    const rpe = rpeIdx !== -1 ? parseOptionalNumber(r[rpeIdx]) : undefined;

    const workoutSet: WorkoutSet = {
      id: crypto.randomUUID(),
      type: setTypeIdx !== -1 ? normalizeSetType(r[setTypeIdx] ?? '') : 'normal',
      weight,
      reps,
      distanceMeters,
      durationSec,
      rpe,
      completed: true,
      completedAt: group.endedAt,
    };
    currentEx.sets.push(workoutSet);
  }

  const importedWorkouts: Workout[] = [];
  const now = Date.now();
  for (const group of workoutGroups.values()) {
    if (group.exercises.length === 0) continue;
    const totals = calculateWorkoutTotals(group.exercises);
    importedWorkouts.push({
      id: crypto.randomUUID(),
      title: group.title,
      routineId: null,
      notes: group.notes,
      startedAt: group.startedAt,
      endedAt: group.endedAt,
      durationSec: Math.max(60, Math.round((group.endedAt - group.startedAt) / 1000)),
      exercises: group.exercises,
      totalVolume: totals.totalVolume,
      totalSets: totals.totalSets,
      createdAt: now,
      updatedAt: now,
    });
  }

  await db.transaction('rw', [db.exercises, db.workouts], async () => {
    if (newCustomExercises.length > 0) {
      await db.exercises.bulkPut(newCustomExercises);
    }
    if (importedWorkouts.length > 0) {
      await db.workouts.bulkPut(importedWorkouts);
    }
  });

  return {
    workouts: importedWorkouts.length,
    routines: 0,
    exercises: newCustomExercises.length,
    bodyMetrics: 0,
  };
}
