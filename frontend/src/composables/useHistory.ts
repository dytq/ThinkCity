import { computed, ref } from 'vue'
import { HISTORY_COALESCE_MS, HISTORY_LIMIT } from '../config/constants.ts'

/**
 * Historique annuler / rétablir générique, basé sur des instantanés.
 * Règle : appeler `record()` AVANT de modifier l'état.
 */
export function useHistory<T>(capture: () => T, restore: (snapshot: T) => void) {
  const undoStack: T[] = []
  const redoStack: T[] = []
  const undoSize = ref(0)
  const redoSize = ref(0)
  let lastKey: string | null = null
  let lastAt = 0

  const syncSizes = () => {
    undoSize.value = undoStack.length
    redoSize.value = redoStack.length
  }

  /** `coalesceKey` : regroupe les rafales (ex. frappe dans un champ) en une seule étape. */
  function record(coalesceKey?: string): void {
    const now = Date.now()
    const isBurst = !!coalesceKey && coalesceKey === lastKey && now - lastAt < HISTORY_COALESCE_MS
    lastKey = coalesceKey ?? null
    lastAt = now
    if (isBurst) return

    undoStack.push(capture())
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift()
    redoStack.length = 0
    syncSizes()
  }

  function undo(): void {
    const previous = undoStack.pop()
    if (!previous) return
    redoStack.push(capture())
    lastKey = null
    restore(previous)
    syncSizes()
  }

  function redo(): void {
    const next = redoStack.pop()
    if (!next) return
    undoStack.push(capture())
    lastKey = null
    restore(next)
    syncSizes()
  }

  function clear(): void {
    undoStack.length = 0
    redoStack.length = 0
    syncSizes()
  }

  return {
    record, undo, redo, clear,
    canUndo: computed(() => undoSize.value > 0),
    canRedo: computed(() => redoSize.value > 0),
  }
}
