import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Plus, Search, X } from 'lucide-react';
import { db } from '@/db/database';
import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  type Equipment,
  type MuscleGroup,
} from '@/types/workout';
import { ExerciseModal } from '@/components/exercises/ExerciseModal';
import { ExerciseLogo } from '@/components/exercises/ExerciseLogo';

const PICKER_MUSCLES: MuscleGroup[] = [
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

const PICKER_EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as Equipment[];

interface ExercisePickerModalProps {
  mode?: 'multi' | 'single';
  title?: string;
  onSelect: (exerciseIds: string[]) => void;
  onClose: () => void;
}

export function ExercisePickerModal({
  mode = 'multi',
  title,
  onSelect,
  onClose,
}: ExercisePickerModalProps) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray());
  const [query, setQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | 'all'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showCreateCustom, setShowCreateCustom] = useState(false);

  const filtered = useMemo(() => {
    if (!exercises) return [];
    const normalized = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedMuscle !== 'all') {
        if (
          ex.primaryMuscle !== selectedMuscle &&
          !ex.secondaryMuscles.includes(selectedMuscle)
        ) {
          return false;
        }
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
  }, [exercises, query, selectedMuscle, selectedEquipment]);

  const toggleId = (id: string) => {
    if (mode === 'single') {
      onSelect([id]);
      onClose();
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    if (selectedIds.length === 0) return;
    onSelect(selectedIds);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl h-[90vh] sm:h-[82vh] flex flex-col bg-[#101622] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close picker"
              className="p-1.5 -ml-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-white">
              {title ?? (mode === 'single' ? 'Replace Exercise' : 'Add Exercises')}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateCustom(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-400 hover:bg-blue-500/10 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom</span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="px-4 sm:px-5 pt-3 pb-2 space-y-2.5 border-b border-slate-800/70 bg-[#121927]/70">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search exercise..."
                autoFocus
                className="w-full rounded-xl bg-slate-900/90 border border-slate-800 pl-9 pr-8 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter equipment"
              value={selectedEquipment}
              onChange={(e) =>
                setSelectedEquipment(e.target.value as Equipment | 'all')
              }
              className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all" className="bg-slate-900">
                Equipment
              </option>
              {PICKER_EQUIPMENT.map((eq) => (
                <option key={eq} value={eq} className="bg-slate-900">
                  {EQUIPMENT_LABELS[eq]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedMuscle('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap cursor-pointer ${
                selectedMuscle === 'all'
                  ? 'bg-blue-500 border-blue-500 text-white'
                  : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              All
            </button>
            {PICKER_MUSCLES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMuscle(m)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap cursor-pointer ${
                  selectedMuscle === m
                    ? 'bg-blue-500 border-blue-500 text-white'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {MUSCLE_GROUP_LABELS[m]}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
          {filtered.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-400">No matching exercises.</p>
              <button
                type="button"
                onClick={() => setShowCreateCustom(true)}
                className="mt-3 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-500 hover:bg-blue-400 text-white cursor-pointer"
              >
                + Create &ldquo;{query.trim() || 'Custom Exercise'}&rdquo;
              </button>
            </div>
          ) : (
            filtered.map((ex) => {
              const isSelected = selectedIds.includes(ex.id);
              const selectionIndex = selectedIds.indexOf(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => toggleId(ex.id)}
                  className={`w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-500/12'
                      : 'hover:bg-slate-800/40 active:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ExerciseLogo exercise={ex} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-semibold truncate ${
                            isSelected ? 'text-blue-300' : 'text-slate-100'
                          }`}
                        >
                          {ex.name}
                        </span>
                        {ex.isCustom && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-blue-500/15 text-blue-300">
                            Custom
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {MUSCLE_GROUP_LABELS[ex.primaryMuscle]} &bull;{' '}
                        {EQUIPMENT_LABELS[ex.equipment]}
                      </p>
                    </div>
                  </div>

                  {mode === 'multi' && (
                    <div
                      className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 text-xs font-bold transition-colors ${
                        isSelected
                          ? 'bg-blue-500 border-blue-500 text-white'
                          : 'border-slate-700 bg-slate-900/70 text-transparent'
                      }`}
                    >
                      {isSelected ? selectionIndex + 1 : <Check className="w-3.5 h-3.5" />}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer confirm CTA for multi-select */}
        {mode === 'multi' && (
          <div className="p-4 border-t border-slate-800/80 bg-[#101622]">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleConfirm}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-blue-500 hover:bg-blue-400 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer"
            >
              {selectedIds.length === 0
                ? 'Select exercises to add'
                : `Add ${selectedIds.length} Exercise${selectedIds.length > 1 ? 's' : ''}`}
            </button>
          </div>
        )}
      </div>

      {showCreateCustom && (
        <ExerciseModal
          onClose={() => setShowCreateCustom(false)}
          onSaved={(created) => {
            if (mode === 'single') {
              onSelect([created.id]);
              onClose();
            } else {
              setSelectedIds((prev) => [...prev, created.id]);
            }
          }}
        />
      )}
    </div>
  );
}
