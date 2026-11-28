import { area } from '@turf/area'
import { length } from '@turf/length'
import type { LatLng, ToolMode, DrawnElement } from '../types/creastreet.ts'
import { geometryKind } from '../config/elementKinds.ts'

const toPosition = (c: LatLng): [number, number] => [c.lng, c.lat]

export function lengthMeters(coords: LatLng[]): number {
  if (coords.length < 2) return 0
  return length(
    { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords.map(toPosition) } },
    { units: 'meters' },
  )
}

export function areaSquareMeters(coords: LatLng[]): number {
  if (coords.length < 3) return 0
  const ring = coords.map(toPosition)
  ring.push(ring[0]!) // un anneau GeoJSON est fermé
  return area({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } })
}

/** Surface au sol d'un élément (m²) : polygone, disque (rayon) ou ligne × largeur. */
export function surfaceM2(el: DrawnElement): number {
  switch (geometryKind(el.type)) {
    case 'polygon': return areaSquareMeters(el.coords)
    case 'point': return el.radius ? Math.PI * el.radius ** 2 : 0
    case 'line': return el.width ? lengthMeters(el.coords) * el.width : 0
  }
}

/* ── Formatage ── */
const nf = (maxFractionDigits: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: maxFractionDigits })

export const formatLength = (m: number): string => (m >= 1000 ? `${nf(2).format(m / 1000)} km` : `${nf(m < 10 ? 1 : 0).format(m)} m`)
export const formatArea = (m2: number): string => `${nf(m2 < 10 ? 1 : 0).format(m2)} m²`

/** Mesure affichée pendant le tracé (points déjà posés + position du curseur). */
export function measureDrawing(mode: ToolMode, placed: LatLng[], cursor: LatLng | null): string | null {
  if (!cursor || mode === 'point' || mode === 'edit') return null
  const pts = [...placed, cursor]
  if (mode === 'polygon' && pts.length >= 3) return formatArea(areaSquareMeters(pts))
  return pts.length >= 2 ? formatLength(lengthMeters(pts)) : null
}

/** Mesure affichée au survol d'un élément déjà posé. */
export function measureElement(el: DrawnElement): string | null {
  switch (geometryKind(el.type)) {
    case 'polygon': return formatArea(areaSquareMeters(el.coords))
    case 'line': return formatLength(lengthMeters(el.coords))
    case 'point': return null
  }
}
