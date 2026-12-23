import { useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  LayoutList,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import { useActiveWorkoutStore } from '@/store/activeWorkoutStore';
import type { Routine, RoutineFolder } from '@/types/workout';
import {
  createStarterPplPack,
  duplicateRoutine,
} from '@/utils/routineHelpers';
import { RoutineCard } from './RoutineCard';
import { RoutineEditorModal } from './RoutineEditorModal';
import { RoutineDetailModal } from './RoutineDetailModal';

export function RoutinesView() {
  const folders = useLiveQuery(() => db.routineFolders.orderBy('order').toArray());
  const routines = useLiveQuery(() =>
    db.routines.orderBy('updatedAt').reverse().toArray()
  );
  const exercises = useLiveQuery(() => db.exercises.toArray());

  const activeWorkout = useActiveWorkoutStore((s) => s.activeWorkout);
  const startWorkoutFromRoutine = useActiveWorkoutStore(
    (s) => s.startWorkoutFromRoutine
  );
  const setExpanded = useActiveWorkoutStore((s) => s.setExpanded);

  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>(
    {}
  );
  const [editorState, setEditorState] = useState<{
    open: boolean;
    existing: Routine | null;
    initialFolderId: string | null;
  }>({ open: false, existing: null, initialFolderId: null });

  const [folderModal, setFolderModal] = useState<{
    open: boolean;
    editing: RoutineFolder | null;
  }>({ open: false, editing: null });
  const [folderNameInput, setFolderNameInput] = useState('');
  const [openFolderMenuId, setOpenFolderMenuId] = useState<string | null>(null);
  const [pendingStartRoutine, setPendingStartRoutine] = useState<Routine | null>(
    null
  );
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(null);
  const [loadingStarter, setLoadingStarter] = useState(false);

  const selectedRoutine = useMemo(
    () => (routines ?? []).find((r) => r.id === selectedRoutineId) ?? null,
    [routines, selectedRoutineId]
  );

  const folderNameById = useMemo(
    () => new Map((folders ?? []).map((f) => [f.id, f.name])),
    [folders]
  );

  const exerciseNameById = useMemo(
    () => new Map((exercises ?? []).map((e) => [e.id, e.name])),
    [exercises]
  );

  const routinesByFolder = useMemo(() => {
    const map = new Map<string, Routine[]>();
    const uncategorized: Routine[] = [];
    for (const r of routines ?? []) {
      if (r.folderId) {
        const list = map.get(r.folderId) ?? [];
        list.push(r);
        map.set(r.folderId, list);
      } else {
        uncategorized.push(r);
      }
    }
    return { map, uncategorized };
  }, [routines]);

  const handleStartRoutine = (routine: Routine) => {
    const started = startWorkoutFromRoutine(routine);
    if (!started) {
      setPendingStartRoutine(routine);
    }
  };

  const handleMoveToFolder = async (routine: Routine, folderId: string | null) => {
    await db.routines.update(routine.id, {
      folderId,
      updatedAt: Date.now(),
    });
  };

  const handleDeleteRoutine = async (routine: Routine) => {
    await db.routines.delete(routine.id);
  };

  const handleSaveFolder = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = folderNameInput.trim();
    if (!trimmed) return;

    if (folderModal.editing) {
      await db.routineFolders.update(folderModal.editing.id, { name: trimmed });
    } else {
      const count = await db.routineFolders.count();
      await db.routineFolders.put({
        id: crypto.randomUUID(),
        name: trimmed,
        order: count,
        createdAt: Date.now(),
      });
    }
    setFolderModal({ open: false, editing: null });
    setFolderNameInput('');
  };

  const handleDeleteFolder = async (folder: RoutineFolder) => {
    // Move contained routines out to "My Routines" so nothing is lost
    const inFolder = (routines ?? []).filter((r) => r.folderId === folder.id);
    await Promise.all(
      inFolder.map((r) => db.routines.update(r.id, { folderId: null }))
    );
    await db.routineFolders.delete(folder.id);
    setOpenFolderMenuId(null);
  };

  const handleLoadStarterPack = async () => {
    setLoadingStarter(true);
    try {
      await createStarterPplPack();
    } finally {
      setLoadingStarter(false);
    }
  };

  const toggleFolderCollapse = (id: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isEmpty =
    folders !== undefined &&
    routines !== undefined &&
    folders.length === 0 &&
    routines.length === 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Routines</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {routines
              ? `${routines.length} routine${routines.length === 1 ? '' : 's'} · Unlimited templates`
              : 'Loading routines...'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFolderNameInput('');
              setFolderModal({ open: true, editing: null });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#121927] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-slate-400" />
            <span className="hidden sm:inline">Folder</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setEditorState({ open: true, existing: null, initialFolderId: null })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold shadow-sm shadow-blue-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New</span>
          </button>
        </div>
      </header>

      {/* Empty State */}
      {isEmpty ? (
        <div className="bg-[#121927] border border-dashed border-slate-800 rounded-2xl p-7 sm:p-9 text-center space-y-4">
          <div className="w-13 h-13 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto">
            <LayoutList className="w-6.5 h-6.5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">
              Build Your Training Split
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              Create unlimited workout routines, group them into folders like Push / Pull
              / Legs or Upper / Lower, and start any session in one tap.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                setEditorState({ open: true, existing: null, initialFolderId: null })
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Create Routine</span>
            </button>
            <button
              type="button"
              disabled={loadingStarter}
              onClick={handleLoadStarterPack}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>
                {loadingStarter ? 'Loading...' : 'Load Sample PPL Split'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Folder Sections */}
          {(folders ?? []).map((folder) => {
            const folderRoutines = routinesByFolder.map.get(folder.id) ?? [];
            const collapsed = Boolean(collapsedFolders[folder.id]);

            return (
              <section key={folder.id} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFolderCollapse(folder.id)}
                    className="flex items-center gap-2 text-left min-w-0 group cursor-pointer"
                  >
                    {collapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-300 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 group-hover:text-slate-300 shrink-0" />
                    )}
                    <Folder className="w-4 h-4 text-blue-400 shrink-0" />
                    <h3 className="text-sm font-bold text-slate-200 truncate">
                      {folder.name}
                    </h3>
                    <span className="text-xs text-slate-500 font-medium">
                      ({folderRoutines.length})
                    </span>
                  </button>

                  <div className="relative flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditorState({
                          open: true,
                          existing: null,
                          initialFolderId: folder.id,
                        })
                      }
                      title="Add routine to folder"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenFolderMenuId((c) => (c === folder.id ? null : folder.id))
                      }
                      aria-label="Folder options"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {openFolderMenuId === folder.id && (
                      <>
                        <div
                          className="fixed inset-0 z-20"
                          onClick={() => setOpenFolderMenuId(null)}
                        />
                        <div className="absolute right-0 top-9 w-44 z-30 rounded-xl bg-[#182235] border border-slate-700/80 shadow-xl py-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setFolderNameInput(folder.name);
                              setFolderModal({ open: true, editing: folder });
                              setOpenFolderMenuId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-slate-400" />
                            <span>Rename Folder</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteFolder(folder)}
                            className="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Folder</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {!collapsed &&
                  (folderRoutines.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-800/90 px-4 py-5 text-center text-xs text-slate-500">
                      Empty folder — tap + to add a routine here.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {folderRoutines.map((routine) => (
                        <RoutineCard
                          key={routine.id}
                          routine={routine}
                          exerciseNameById={exerciseNameById}
                          folders={folders ?? []}
                          onOpen={(r) => setSelectedRoutineId(r.id)}
                          onStart={handleStartRoutine}
                          onEdit={(r) =>
                            setEditorState({
                              open: true,
                              existing: r,
                              initialFolderId: r.folderId ?? null,
                            })
                          }
                          onDuplicate={(r) => duplicateRoutine(r)}
                          onMoveToFolder={handleMoveToFolder}
                          onDelete={handleDeleteRoutine}
                        />
                      ))}
                    </div>
                  ))}
              </section>
            );
          })}

          {/* Uncategorized Routines */}
          {routinesByFolder.uncategorized.length > 0 && (
            <section className="space-y-2.5">
              {(folders ?? []).length > 0 && (
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  My Routines ({routinesByFolder.uncategorized.length})
                </h3>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {routinesByFolder.uncategorized.map((routine) => (
                  <RoutineCard
                    key={routine.id}
                    routine={routine}
                    exerciseNameById={exerciseNameById}
                    folders={folders ?? []}
                    onOpen={(r) => setSelectedRoutineId(r.id)}
                    onStart={handleStartRoutine}
                    onEdit={(r) =>
                      setEditorState({
                        open: true,
                        existing: r,
                        initialFolderId: r.folderId ?? null,
                      })
                    }
                    onDuplicate={(r) => duplicateRoutine(r)}
                    onMoveToFolder={handleMoveToFolder}
                    onDelete={handleDeleteRoutine}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Routine Detail Preview Modal */}
      {selectedRoutine && (
        <RoutineDetailModal
          routine={selectedRoutine}
          folderName={
            selectedRoutine.folderId
              ? folderNameById.get(selectedRoutine.folderId)
              : undefined
          }
          onClose={() => setSelectedRoutineId(null)}
          onStart={handleStartRoutine}
          onEdit={(r) =>
            setEditorState({
              open: true,
              existing: r,
              initialFolderId: r.folderId ?? null,
            })
          }
        />
      )}

      {/* Routine Editor Modal */}
      {editorState.open && (
        <RoutineEditorModal
          existing={editorState.existing}
          initialFolderId={editorState.initialFolderId}
          onClose={() =>
            setEditorState({ open: false, existing: null, initialFolderId: null })
          }
        />
      )}

      {/* Folder Create / Rename Modal */}
      {folderModal.open && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFolderModal({ open: false, editing: null })}
        >
          <form
            onSubmit={handleSaveFolder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#121927] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {folderModal.editing ? 'Rename Folder' : 'New Folder'}
              </h3>
              <button
                type="button"
                onClick={() => setFolderModal({ open: false, editing: null })}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <input
              type="text"
              value={folderNameInput}
              onChange={(e) => setFolderNameInput(e.target.value)}
              placeholder="e.g. Push / Pull / Legs, Upper / Lower"
              autoFocus
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setFolderModal({ open: false, editing: null })}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!folderNameInput.trim()}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white cursor-pointer"
              >
                {folderModal.editing ? 'Save' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Active Workout Conflict Dialog */}
      {pendingStartRoutine && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingStartRoutine(null)}
        >
          <div
            className="w-full max-w-sm bg-[#121927] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold text-white">Workout In Progress</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                You already have &ldquo;{activeWorkout?.title}&rdquo; running. Starting{' '}
                &ldquo;{pendingStartRoutine.name}&rdquo; will discard your current session.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setPendingStartRoutine(null);
                  setExpanded(true);
                }}
                className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold cursor-pointer"
              >
                Resume Current Workout
              </button>
              <button
                type="button"
                onClick={() => {
                  startWorkoutFromRoutine(pendingStartRoutine, {
                    replaceCurrent: true,
                  });
                  setPendingStartRoutine(null);
                }}
                className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-sm font-semibold cursor-pointer"
              >
                Discard &amp; Start Routine
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
