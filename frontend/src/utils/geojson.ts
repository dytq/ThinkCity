import type { Feature, FeatureCollection, Geometry, Position } from 'geojson'
import type {
  DrawnElement, FeatureProperties, Indicators, LatLng, ProjectView, ProjetCreaStreet,
} from '../types/creastreet.ts'
import { geometryKind } from '../config/elementKinds.ts'

/** 7 décimales ≈ 1 cm : assez précis, et les liens de partage restent courts. */
const round7 = (n: number) => Math.round(n * 1e7) / 1e7
const toPosition = (c: LatLng): Position => [round7(c.lng), round7(c.lat)]
const toLatLng = ([lng, lat]: Position): LatLng => ({ lat: lat!, lng: lng! })

/* ── Éléments → GeoJSON ── */
function toGeometry(el: DrawnElement): Geometry {
  const positions = el.coords.map(toPosition)
  switch (geometryKind(el.type)) {
    case 'point': return { type: 'Point', coordinates: positions[0]! }
    case 'polygon': return { type: 'Polygon', coordinates: [[...positions, positions[0]!]] }
    case 'line': return { type: 'LineString', coordinates: positions }
  }
}

export function elementsToFeatureCollection(elements: readonly DrawnElement[]): FeatureCollection<Geometry, FeatureProperties> {
  const features = elements.map((el): Feature<Geometry, FeatureProperties> => {
    const { coords: _coords, ...properties } = el // tout le reste (type, z, largeur…) voyage en propriétés
    return { type: 'Feature', geometry: toGeometry(el), properties }
  })
  return { type: 'FeatureCollection', features }
}

/* ── GeoJSON → éléments ── */
function toCoords(geometry: Geometry): LatLng[] | null {
  switch (geometry.type) {
    case 'Point': return [toLatLng(geometry.coordinates)]
    case 'LineString': return geometry.coordinates.map(toLatLng)
    case 'Polygon': return geometry.coordinates[0]?.slice(0, -1).map(toLatLng) ?? null // retire le point de fermeture
    default: return null
  }
}

export function featureCollectionToElements(fc: FeatureCollection): DrawnElement[] {
  const result: DrawnElement[] = []
  let fallbackId = 1
  for (const feature of fc.features) {
    const props = feature.properties as Partial<DrawnElement> | null
    const coords = feature.geometry ? toCoords(feature.geometry) : null
    if (!props?.type || !coords?.length) continue // feature inconnue ou corrompue : on l'ignore
    result.push({ ...props, id: props.id ?? fallbackId++, type: props.type, coords } as DrawnElement)
  }
  return result
}

/* ── Projet complet ── */
export function buildProject(
  elements: readonly DrawnElement[], indicators: Indicators, view: ProjectView,
): ProjetCreaStreet {
  const now = new Date().toISOString()
  return {
    schemaVersion: 1,
    meta: { name: 'Ma rue', createdAt: now, updatedAt: now, view },
    indicators,
    features: elementsToFeatureCollection(elements),
  }
}

/** Valide un JSON inconnu (localStorage, lien, fichier) ; renvoie null si inexploitable. */
export function parseProject(raw: unknown): { elements: DrawnElement[]; view: ProjectView | null } | null {
  const p = raw as Partial<ProjetCreaStreet> | null
  if (p?.schemaVersion !== 1 || p.features?.type !== 'FeatureCollection') return null
  return { elements: featureCollectionToElements(p.features), view: p.meta?.view ?? null }
}
