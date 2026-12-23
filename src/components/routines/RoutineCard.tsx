import { useState } from 'react';
import {
  Copy,
  FolderInput,
  MoreHorizontal,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import type { Routine, RoutineFolder } from '@/types/workout';
import { formatRelativeDate } from '@/utils/routineHelpers';

interface RoutineCardProps {
  routine: Routine;
  exerciseNameById: Map<string, string>;
  folders: RoutineFolder[];
  onOpen?: (routine: Routine) => void;
  onStart: (routine: Routine) => void;
  onEdit: (routine: Routine) => void;
  onDuplicate: (routine: Routine) => void;
  onMoveToFolder: (routine: Routine, folderId: string | null) => void;
  onDelete: (routine: Routine) => void;
}

export function RoutineCard({
  routine,
  exerciseNameById,
  folders,
  onOpen,
  onStart,
  onEdit,
  onDuplicate,
  onMoveToFolder,
  onDelete,
}: RoutineCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showMoveSubmenu, setShowMoveSubmenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const totalSets = routine.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const previewNames = routine.exercises
    .slice(0, 4)
    .map((ex) => exerciseNameById.get(ex.exerciseId) ?? 'Exercise');
  const overflowCount = Math.max(0, routine.exercises.length - previewNames.length);

  return (
    <article
      onClick={() => onOpen?.(routine)}
      className={`bg-[#121927] border border-slate-800/90 rounded-2xl p-4 space-y-3 hover:border-slate-700/80 transition-colors ${
        onOpen ? 'cursor-pointer hover:bg-[#151e30]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-[15px] font-bold text-white leading-snug truncate">
            {routine.name}
          </h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {routine.exercises.length} exercise{routine.exercises.length === 1 ? '' : 's'}{' '}
            &middot; {totalSets} set{totalSets === 1 ? '' : 's'} &middot;{' '}
            {formatRelativeDate(routine.lastPerformedAt)}
          </p>
        </div>

        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((v) => !v);
              setShowMoveSubmenu(false);
              setConfirmDelete(false);
            }}
            aria-label="Routine options"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <MoreHorizontal className="w-4.5 h-4.5" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => {
                  setMenuOpen(false);
                  setShowMoveSubmenu(false);
                  setConfirmDelete(false);
                }}
              />
              <div className="absolute right-0 mt-1 w-52 z-30 rounded-xl bg-[#182235] border border-slate-700/80 shadow-xl py-1.5 text-xs">
                {showMoveSubmenu ? (
                  <div>
                    <p className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Move to Folder
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onMoveToFolder(routine, null);
                        setMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left hover:bg-slate-800 cursor-pointer ${
                        !routine.folderId ? 'text-blue-300 font-semibold' : 'text-slate-200'
                      }`}
                    >
                      My Routines (No Folder)
                    </button>
                    {folders.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          onMoveToFolder(routine, f.id);
                          setMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left hover:bg-slate-800 truncate cursor-pointer ${
                          routine.folderId === f.id
                            ? 'text-blue-300 font-semibold'
                            : 'text-slate-200'
                        }`}
                      >
                        {f.name}
                      </button>
                    ))}
                  </div>
                ) : confirmDelete ? (
                  <div className="px-3.5 py-2 space-y-2">
                    <p className="text-rose-300 font-medium">Delete this routine?</p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="flex-1 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(routine);
                          setMenuOpen(false);
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-rose-500 text-white font-semibold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onEdit(routine);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-slate-400" />
                      <span>Edit Routine</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDuplicate(routine);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Duplicate</span>
                    </button>
                    {folders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowMoveSubmenu(true)}
                        className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <FolderInput className="w-3.5 h-3.5 text-slate-400" />
                        <span>Move to Folder</span>
                      </button>
                    )}
                    <div className="my-1 border-t border-slate-700/70" />
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Routine</span>
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Exercise Summary */}
      <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
        {previewNames.join(', ')}
        {overflowCount > 0 ? ` +${overflowCount} more` : ''}
      </p>

      {/* Start Routine CTA */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onStart(routine);
        }}
        className="w-full py-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500 border border-blue-500/30 hover:border-blue-500 text-blue-300 hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        <span>Start Routine</span>
      </button>
    </article>
  );
}
