import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { db } from '@/db/database';
import {
  EQUIPMENT_LABELS,
  EXERCISE_TYPE_LABELS,
  MUSCLE_GROUP_LABELS,
  type Equipment,
  type Exercise,
  type ExerciseType,
  type MuscleGroup,
} from '@/types/workout';
import { MuscleBodyMap } from './MuscleBodyMap';

interface ExerciseModalProps {
  existing?: Exercise | null;
  onClose: () => void;
  onSaved?: (exercise: Exercise) => void;
}

const MUSCLE_OPTIONS = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];
const EQUIPMENT_OPTIONS = Object.keys(EQUIPMENT_LABELS) as Equipment[];
const TYPE_OPTIONS = Object.keys(EXERCISE_TYPE_LABELS) as ExerciseType[];

export function ExerciseModal({ existing, onClose, onSaved }: ExerciseModalProps) {
  const [name, setName] = useState(existing?.name ?? '');
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleGroup>(
    existing?.primaryMuscle ?? 'chest'
  );
  const [secondaryMuscles, setSecondaryMuscles] = useState<MuscleGroup[]>(
    existing?.secondaryMuscles ?? []
  );
  const [equipment, setEquipment] = useState<Equipment>(existing?.equipment ?? 'barbell');
  const [type, setType] = useState<ExerciseType>(existing?.type ?? 'weight_reps');
  const [instructions, setInstructions] = useState(existing?.instructions ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleSecondary = (muscle: MuscleGroup) => {
    if (muscle === primaryMuscle) return;
    setSecondaryMuscles((prev) =>
      prev.includes(muscle) ? prev.filter((m) => m !== muscle) : [...prev, muscle]
    );
  };

  const handlePrimaryChange = (next: MuscleGroup) => {
    setPrimaryMuscle(next);
    setSecondaryMuscles((prev) => prev.filter((m) => m !== next));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter an exercise name.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = Date.now();
      const exercise: Exercise = existing
        ? {
            ...existing,
            name: trimmed,
            primaryMuscle,
            secondaryMuscles,
            equipment,
            type,
            instructions: instructions.trim() || undefined,
            updatedAt: now,
          }
        : {
            id: `custom-${crypto.randomUUID()}`,
            name: trimmed,
            primaryMuscle,
            secondaryMuscles,
            equipment,
            type,
            instructions: instructions.trim() || undefined,
            isCustom: true,
            createdAt: now,
            updatedAt: now,
          };

      await db.exercises.put(exercise);
      onSaved?.(exercise);
      onClose();
    } catch {
      setError('Failed to save exercise. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#121927] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-[#121927]/95 backdrop-blur-sm border-b border-slate-800/80 px-5 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-white">
            {existing ? 'Edit Exercise' : 'Create Custom Exercise'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Exercise Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Pendulum Squat, Bayesian Cable Curl"
              autoFocus
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Primary Muscle
              </label>
              <select
                value={primaryMuscle}
                onChange={(e) => handlePrimaryChange(e.target.value as MuscleGroup)}
                className="w-full rounded-xl bg-slate-900/90 border border-slate-700/80 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                {MUSCLE_OPTIONS.map((m) => (
                  <option key={m} value={m} className="bg-slate-900">
                    {MUSCLE_GROUP_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Equipment
              </label>
              <select
                value={equipment}
                onChange={(e) => setEquipment(e.target.value as Equipment)}
                className="w-full rounded-xl bg-slate-900/90 border border-slate-700/80 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                {EQUIPMENT_OPTIONS.map((eq) => (
                  <option key={eq} value={eq} className="bg-slate-900">
                    {EQUIPMENT_LABELS[eq]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Tracking Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ExerciseType)}
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700/80 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t} value={t} className="bg-slate-900">
                  {EXERCISE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Target Muscle Preview{' '}
              <span className="text-slate-500 normal-case">
                (tap muscles to toggle secondary)
              </span>
            </label>
            <MuscleBodyMap
              primaryMuscle={primaryMuscle}
              secondaryMuscles={secondaryMuscles}
              onMuscleClick={toggleSecondary}
              compact
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Secondary Muscles <span className="text-slate-500 normal-case">(optional)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_OPTIONS.filter((m) => m !== primaryMuscle).map((muscle) => {
                const selected = secondaryMuscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    onClick={() => toggleSecondary(muscle)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {MUSCLE_GROUP_LABELS[muscle]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Form Cues / Notes <span className="text-slate-500 normal-case">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Setup cues, seat height, grip width, tempo..."
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>

          {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : existing ? 'Save Changes' : 'Create Exercise'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
