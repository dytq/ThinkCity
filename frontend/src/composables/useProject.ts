import { computed, ref } from 'vue'
import type { DrawnElement } from '../types/creastreet.ts'
import { computeIndicators } from '../utils/indicators.ts'
import { useHistory } from './useHistory.ts'

interface ProjectOptions {
  /** Appelé quand les éléments sont remplacés en bloc (annuler, rétablir, chargement). */
  onReplaced?: () => void
}

/**
 * Source de vérité unique des éléments dessinés.
 * `elements` reste un tableau simple (le moteur canvas le relit à chaque `draw()`) ;
 * la réactivité passe par `revision`, incrémenté à chaque modification.
 */
export function useProject(options: ProjectOptions = {}) {
  let elements: DrawnElement[] = []
  let idCounter = 1
  const revision = ref(0)

  const touch = (): void => { revision.value++ }

  const history = useHistory<DrawnElement[]>(
    () => structuredClone(elements),
    (snapshot) => { elements = snapshot; touch(); options.onReplaced?.() },
  )

  const indicators = computed(() => {
    void revision.value // dépendance réactive
    return computeIndicators(elements)
  })

  const nextId = (): number => idCounter++

  /** Modifie un élément existant (propriété, position, ordre Z) avec historique. */
  function mutate(coalesceKey: string | undefined, change: () => void): void {
    history.record(coalesceKey)
    change()
    touch()
  }

  function add(element: DrawnElement): void {
    history.record()
    elements.push(element)
    touch()
  }

  function remove(element: DrawnElement): void {
    history.record()
    elements = elements.filter(e => e !== element)
    touch()
  }

  /** « Nouveau projet » : annulable avec Ctrl+Z. */
  function reset(): void {
    if (elements.length === 0) return
    history.record()
    elements = []
    touch()
  }

  /** Chargement initial (sauvegarde locale ou lien) : repart avec un historique vierge. */
  function load(loaded: DrawnElement[]): void {
    elements = loaded
    idCounter = loaded.reduce((max, e) => Math.max(max, e.id), 0) + 1
    history.clear()
    touch()
    options.onReplaced?.()
  }

  return {
    get elements() { return elements },
    revision, indicators,
    canUndo: history.canUndo, canRedo: history.canRedo,
    nextId, add, remove, mutate, reset, load, touch,
    record: history.record, undo: history.undo, redo: history.redo,
  }
}

export type ProjectStore = ReturnType<typeof useProject>
