import L from 'leaflet'
import { debounce } from '../utils/debounce.ts'
import { fetchDepartmentAt, fetchDepartmentCommunes } from '../utils/apiGeo.ts'
import type { Commune } from '../utils/apiGeo.ts'

const ATTRIBUTION = 'Communes : API Géo (Etalab, Insee)'
/** En dessous de ce zoom la vue couvre trop de départements : on n'affiche rien. */
const MIN_ZOOM = 9
const REFRESH_DEBOUNCE_MS = 400
const REQUEST_TIMEOUT_MS = 10_000
const MAX_LABELS = 120
/** Après un échec, on laisse le service tranquille avant de réessayer au déplacement suivant. */
const COOLDOWN_AFTER_FAILURE_MS = 30_000

/** Plus on zoome, plus on affiche de petites communes (évite d'encombrer la carte). */
function minPopulationForZoom(zoom: number): number {
  if (zoom < 10) return 20_000
  if (zoom < 11) return 8_000
  if (zoom < 12) return 3_000
  if (zoom < 13) return 1_000
  if (zoom < 14) return 300
  return 0
}

function labelSize(population: number): 'xl' | 'l' | 'm' | 's' {
  if (population >= 100_000) return 'xl'
  if (population >= 20_000) return 'l'
  if (population >= 3_000) return 'm'
  return 's'
}

function createLabelIcon(commune: Commune): L.DivIcon {
  const text = document.createElement('span')
  text.textContent = commune.nom // textContent : aucun HTML injectable
  return L.divIcon({ className: `city-label city-label-${labelSize(commune.population)}`, html: text, iconSize: [0, 0] })
}

/* Données déjà téléchargées, conservées tant que la page reste ouverte. */
const departmentCommunes = new Map<string, Promise<Commune[]>>()

function loadDepartment(code: string, signal: AbortSignal): Promise<Commune[]> {
  let pending = departmentCommunes.get(code)
  if (!pending) {
    // Pas de `signal` ici : le téléchargement d'un département sert à tout le monde, même si ce rafraîchissement est annulé.
    pending = fetchDepartmentCommunes(code, new AbortController().signal)
    departmentCommunes.set(code, pending)
    pending.catch(() => departmentCommunes.delete(code)) // un échec ne doit pas rester en cache
  }
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }))
    signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })), { once: true })
    pending!.then(resolve, reject)
  })
}

/** Points à interroger pour savoir quels départements recouvre la vue (grille 3×3, ou le centre si la vue est petite). */
function samplePoints(bounds: L.LatLngBounds, zoom: number): L.LatLng[] {
  if (zoom >= 13) return [bounds.getCenter()]
  const fractions = [0.1, 0.5, 0.9]
  const points: L.LatLng[] = []
  for (const fy of fractions) {
    for (const fx of fractions) {
      points.push(L.latLng(
        bounds.getSouth() + (bounds.getNorth() - bounds.getSouth()) * fy,
        bounds.getWest() + (bounds.getEast() - bounds.getWest()) * fx,
      ))
    }
  }
  return points
}

/**
 * Affiche seulement les noms des communes sur la carte, à la demande (France).
 * `onError` est appelé (au plus une fois par période de repos) si l'API Géo ne répond pas.
 */
export function useCityLabels(onError: () => void) {
  let map: L.Map | null = null
  let enabled = false
  let controller: AbortController | null = null
  let blockedUntil = 0
  /** Zone pour laquelle la liste des départements est connue : tant qu'on y reste, aucun appel réseau. */
  let resolved: { bounds: L.LatLngBounds; communes: Commune[] } | null = null
  const group = L.layerGroup()

  function render(communes: Commune[], view: L.LatLngBounds, zoom: number): void {
    const minPopulation = minPopulationForZoom(zoom)
    const area = view.pad(0.1)
    const visible = communes
      .filter(c => c.population >= minPopulation && area.contains([c.lat, c.lng]))
      .sort((a, b) => b.population - a.population)
      .slice(0, MAX_LABELS)
    group.clearLayers()
    for (const commune of visible) {
      L.marker([commune.lat, commune.lng], { icon: createLabelIcon(commune), interactive: false, keyboard: false }).addTo(group)
    }
  }

  async function refresh(): Promise<void> {
    if (!map || !enabled || Date.now() < blockedUntil) return
    const zoom = map.getZoom()
    if (zoom < MIN_ZOOM) { group.clearLayers(); resolved = null; return }

    const view = map.getBounds()
    if (resolved && resolved.bounds.contains(view)) {
      render(resolved.communes, view, zoom) // simple changement de zoom ou petit déplacement : pas de réseau
      return
    }

    controller?.abort()
    const current = new AbortController()
    controller = current
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; current.abort() }, REQUEST_TIMEOUT_MS)
    try {
      const codes = await Promise.all(samplePoints(view, zoom).map(p => fetchDepartmentAt(p.lat, p.lng, current.signal)))
      const departments = [...new Set(codes.filter((c): c is string => c !== null))]
      const communes = (await Promise.all(departments.map(code => loadDepartment(code, current.signal)))).flat()
      resolved = { bounds: view.pad(0.3), communes }
      render(communes, view, zoom)
    } catch (error) {
      if ((error as Error).name === 'AbortError' && !timedOut) return // remplacé par un rafraîchissement plus récent
      blockedUntil = Date.now() + COOLDOWN_AFTER_FAILURE_MS
      onError()
    } finally {
      clearTimeout(timer)
    }
  }

  const refreshSoon = debounce(() => { void refresh() }, REFRESH_DEBOUNCE_MS)

  function attach(leafletMap: L.Map): void {
    map = leafletMap
    leafletMap.on('moveend', refreshSoon)
  }

  function setEnabled(value: boolean): void {
    enabled = value
    if (!map) return
    if (value) {
      blockedUntil = 0 // réactiver le bouton = nouvel essai immédiat
      group.addTo(map)
      map.attributionControl.addAttribution(ATTRIBUTION)
      void refresh()
    } else {
      controller?.abort()
      refreshSoon.cancel()
      group.clearLayers()
      group.remove()
      resolved = null
      map.attributionControl.removeAttribution(ATTRIBUTION)
    }
  }

  function detach(): void {
    refreshSoon.cancel()
    controller?.abort()
    if (map) {
      map.off('moveend', refreshSoon)
      group.remove()
    }
    map = null
  }

  return { attach, detach, setEnabled }
}
