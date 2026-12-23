import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Dumbbell, Plus, Search, Sparkles, X } from 'lucide-react';
import { db } from '@/db/database';
import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  type Equipment,
  type Exercise,
  type MuscleGroup,
} from '@/types/workout';
import { ExerciseModal } from './ExerciseModal';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseLogo } from './ExerciseLogo';

const ALL_MUSCLES: MuscleGroup[] = [
  'chest',
  'back',
  'lats',
  'shoulders',
  'biceps',
  'triceps',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'abdominals',
  'traps',
  'lower_back',
  'forearms',
  'cardio',
  'full_body',
];

const ALL_EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as Equipment[];

export function ExercisesView() {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray());

  const [query, setQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | 'all'>('all');
  const [customOnly, setCustomOnly] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  const filteredExercises = useMemo(() => {
    if (!exercises) return [];
    const normalized = query.trim().toLowerCase();

    return exercises.filter((ex) => {
      if (customOnly && !ex.isCustom) return false;
      if (selectedMuscle !== 'all') {
        const matchesPrimary = ex.primaryMuscle === selectedMuscle;
        const matchesSecondary = ex.secondaryMuscles.includes(selectedMuscle);
        if (!matchesPrimary && !matchesSecondary) return false;
      }
      if (selectedEquipment !== 'all' && ex.equipment !== selectedEquipment) {
        return false;
      }
      if (normalized) {
        const hay = `${ex.name} ${MUSCLE_GROUP_LABELS[ex.primaryMuscle]} ${
          EQUIPMENT_LABELS[ex.equipment]
        }`.toLowerCase();
        if (!hay.includes(normalized)) return false;
      }
      return true;
    });
  }, [exercises, query, selectedMuscle, selectedEquipment, customOnly]);

  const hasActiveFilters =
    query.trim() !== '' ||
    selectedMuscle !== 'all' ||
    selectedEquipment !== 'all' ||
    customOnly;

  const clearFilters = () => {
    setQuery('');
    setSelectedMuscle('all');
    setSelectedEquipment('all');
    setCustomOnly(false);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Exercises</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {exercises ? `${filteredExercises.length} of ${exercises.length} exercises` : 'Loading library...'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingExercise(null);
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-blue-500/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New</span>
        </button>
      </header>

      {/* Search + Equipment & Custom Controls */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exercises, muscles, or equipment..."
              className="w-full rounded-xl bg-[#121927] border border-slate-800 pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by equipment"
              value={selectedEquipment}
              onChange={(e) =>
                setSelectedEquipment(e.target.value as Equipment | 'all')
              }
              className="flex-1 sm:flex-none rounded-xl bg-[#121927] border border-slate-800 px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all" className="bg-slate-900">
                All Equipment
              </option>
              {ALL_EQUIPMENT.map((eq) => (
                <option key={eq} value={eq} className="bg-slate-900">
                  {EQUIPMENT_LABELS[eq]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setCustomOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                customOnly
                  ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                  : 'bg-[#121927] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Custom</span>
            </button>
          </div>
        </div>

        {/* Muscle Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => setSelectedMuscle('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
              selectedMuscle === 'all'
                ? 'bg-blue-500 border-blue-500 text-white'
                : 'bg-[#121927] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            All Muscles
          </button>
          {ALL_MUSCLES.map((muscle) => {
            const active = selectedMuscle === muscle;
            return (
              <button
                key={muscle}
                type="button"
                onClick={() => setSelectedMuscle(muscle)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-500 border-blue-500 text-white'
                    : 'bg-[#121927] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {MUSCLE_GROUP_LABELS[muscle]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exercise List */}
      {!exercises ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 rounded-2xl bg-[#121927] border border-slate-800/80 animate-pulse"
            />
          ))}
        </div>
      ) : filteredExercises.length === 0 ? (
        <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-800/80 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Dumbbell className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-white">No exercises found</h3>
          <p className="text-xs text-slate-400 mt-1">
            Try adjusting your search or create a custom exercise.
          </p>
          <div className="flex items-center justify-center gap-2.5 mt-4">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingExercise(null);
                setShowCreateModal(true);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-500 hover:bg-blue-400 text-white transition-colors cursor-pointer"
            >
              + Create Custom
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#121927] border border-slate-800/90 rounded-2xl divide-y divide-slate-800/70 overflow-hidden">
          {filteredExercises.map((exercise) => (
            <button
              key={exercise.id}
              type="button"
              onClick={() => setSelectedExercise(exercise)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-800/40 active:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <ExerciseLogo exercise={exercise} size="md" />

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-100 truncate">
                      {exercise.name}
                    </span>
                    {exercise.isCustom && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-blue-500/15 text-blue-300 border border-blue-500/25">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5 truncate">
                    <span>{MUSCLE_GROUP_LABELS[exercise.primaryMuscle]}</span>
                    <span className="text-slate-600">&bull;</span>
                    <span>{EQUIPMENT_LABELS[exercise.equipment]}</span>
                  </div>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showCreateModal && (
        <ExerciseModal
          existing={editingExercise}
          onClose={() => {
            setShowCreateModal(false);
            setEditingExercise(null);
          }}
          onSaved={(saved) => {
            if (selectedExercise && selectedExercise.id === saved.id) {
              setSelectedExercise(saved);
            }
          }}
        />
      )}

      {/* Detail Sheet */}
      {selectedExercise && !showCreateModal && (
        <ExerciseDetailModal
          exercise={selectedExercise}
          onClose={() => setSelectedExercise(null)}
          onEdit={(ex) => {
            setEditingExercise(ex);
            setShowCreateModal(true);
          }}
        />
      )}
    </div>
  );
}
