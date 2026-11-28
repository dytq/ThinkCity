import { watch } from 'vue'
import type { ProjectView } from '../types/creastreet.ts'
import type { ProjectStore } from './useProject.ts'
import { AUTOSAVE_DEBOUNCE_MS, SHARE_URL_WARN_LENGTH, STORAGE_KEY } from '../config/constants.ts'
import { buildProject, parseProject } from '../utils/geojson.ts'
import { buildShareUrl, clearShareHash, readSharedProject } from '../utils/share.ts'
import { debounce } from '../utils/debounce.ts'
import { safeStorage } from '../utils/safeStorage.ts'

function readStoredProject(): unknown {
  try { return JSON.parse(safeStorage.get(STORAGE_KEY) ?? 'null') } catch { return null }
}

/** Sauvegarde locale, export GeoJSON et lien de partage (ticket 08). */
export function usePersistence(project: ProjectStore, getView: () => ProjectView) {
  const snapshot = () => buildProject(project.elements, project.indicators.value, getView())

  function saveNow(): void {
    safeStorage.set(STORAGE_KEY, JSON.stringify(snapshot()))
  }

  /** Démarre la sauvegarde automatique à chaque modification. */
  function startAutosave(): void {
    watch(project.revision, debounce(saveNow, AUTOSAVE_DEBOUNCE_MS))
  }

  /**
   * Restaure le projet. Un lien de partage prime sur la sauvegarde locale ;
   * son hash est ensuite retiré pour qu'un F5 ne l'écrase pas par la version d'origine.
   * @returns la vue (centre, zoom) à appliquer à la carte, ou null.
   */
  function restoreInitial(): ProjectView | null {
    const shared = readSharedProject()
    const parsed = parseProject(shared ?? readStoredProject())
    if (shared) clearShareHash()
    if (!parsed) return null
    project.load(parsed.elements)
    return parsed.view
  }

  function exportGeoJson(): void {
    const blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/geo+json' })
    const url = URL.createObjectURL(blob)
    const link = Object.assign(document.createElement('a'), {
      href: url,
      download: `creastreet-${new Date().toISOString().slice(0, 10)}.geojson`,
    })
    link.click()
    URL.revokeObjectURL(url)
  }

  /** `tooLong` signale un lien risquant d'être tronqué par certaines messageries. */
  async function copyShareLink(): Promise<{ ok: boolean; tooLong: boolean }> {
    const url = buildShareUrl(snapshot())
    try {
      await navigator.clipboard.writeText(url)
      return { ok: true, tooLong: url.length > SHARE_URL_WARN_LENGTH }
    } catch {
      return { ok: false, tooLong: false }
    }
  }

  return { saveNow, startAutosave, restoreInitial, exportGeoJson, copyShareLink }
}
