import type { DrawnElement, LatLng } from '../types/creastreet.ts'
import { DEFAULT_ROAD_PROFILE, PARKING, PROFILE_COLORS } from '../config/roadProfile.ts'
import type { ParkingLayout, RoadProfile, Side } from '../config/roadProfile.ts'

/* ============================================================
   1. DESCRIPTION DU PROFIL (sans géométrie)
   Décalages en mètres depuis l'axe de la route : gauche > 0, droite < 0.
   Ordre vers l'extérieur : chaussée → stationnement → piste cyclable → trottoir
   (la piste est ainsi protégée de la circulation par les voitures garées).
   ============================================================ */
export type BandKind = 'median' | 'parking' | 'cycle' | 'sidewalk'
export type BandSide = 'left' | 'right' | 'center'

export interface ProfileBand {
  kind: BandKind
  side: BandSide
  /** Bord côté axe (m, signé). */
  inner: number
  /** Bord côté extérieur (m, signé). */
  outer: number
}

const sideEnabled = (setting: Side, side: 'left' | 'right'): boolean => setting === 'both' || setting === side

/** Complète les propriétés absentes (routes créées avant cette fonctionnalité) avec les valeurs par défaut. */
export function resolveProfile(source: Partial<RoadProfile>): RoadProfile {
  const profile: RoadProfile = { ...DEFAULT_ROAD_PROFILE }
  for (const key of Object.keys(DEFAULT_ROAD_PROFILE) as (keyof RoadProfile)[]) {
    const value = source[key]
    if (value !== undefined) (profile as unknown as Record<string, unknown>)[key] = value
  }
  return profile
}

export function layoutProfile(el: DrawnElement): ProfileBand[] {
  if (el.type !== 'route') return []
  const profile = resolveProfile(el)
  const roadWidth = el.width ?? 6
  const half = roadWidth / 2
  const bands: ProfileBand[] = []

  // Le terre-plein laisse toujours au moins 1 m de chaussée.
  const medianWidth = Math.min(profile.medianWidth, Math.max(0, roadWidth - 1))
  if (medianWidth > 0) bands.push({ kind: 'median', side: 'center', inner: -medianWidth / 2, outer: medianWidth / 2 })

  for (const side of ['right', 'left'] as const) {
    const sign = side === 'left' ? 1 : -1
    let edge = half
    const addBand = (kind: BandKind, width: number): void => {
      bands.push({ kind, side, inner: sign * edge, outer: sign * (edge + width) })
      edge += width
    }
    if (sideEnabled(profile.parkingSide, side)) addBand('parking', PARKING[profile.parkingLayout].depth)
    if (sideEnabled(profile.cycleSide, side)) addBand('cycle', profile.cycleWidth)
    if (sideEnabled(profile.sidewalkSide, side)) addBand('sidewalk', profile.sidewalkWidth)
  }
  return bands
}

/** Largeur totale du profil (chaussée + bandes latérales), pour l'affichage dans le panneau. */
export function profileTotalWidth(roadWidth: number, profile: RoadProfile): number {
  let total = roadWidth
  for (const side of ['left', 'right'] as const) {
    if (sideEnabled(profile.parkingSide, side)) total += PARKING[profile.parkingLayout].depth
    if (sideEnabled(profile.cycleSide, side)) total += profile.cycleWidth
    if (sideEnabled(profile.sidewalkSide, side)) total += profile.sidewalkWidth
  }
  return total
}

/* ============================================================
   2. GÉOMÉTRIE LOCALE (en mètres)
   ============================================================ */
export interface Vec { x: number; y: number }

export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y })
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
export const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k })
const unit = (a: Vec): Vec => { const n = Math.hypot(a.x, a.y) || 1; return { x: a.x / n, y: a.y / n } }
/** Normale à gauche d'une direction (x = est, y = nord). */
const leftNormal = (dir: Vec): Vec => ({ x: -dir.y, y: dir.x })

const METERS_PER_DEG_LAT = 110574
const METERS_PER_DEG_LNG_AT_EQUATOR = 111320

/** Projection plane locale : suffisante (erreur négligeable) à l'échelle d'une rue. */
export function localFrame(origin: LatLng) {
  const metersPerDegLng = METERS_PER_DEG_LNG_AT_EQUATOR * Math.cos((origin.lat * Math.PI) / 180)
  return {
    toLocal: (c: LatLng): Vec => ({ x: (c.lng - origin.lng) * metersPerDegLng, y: (c.lat - origin.lat) * METERS_PER_DEG_LAT }),
    toLatLng: (v: Vec): LatLng => ({ lat: origin.lat + v.y / METERS_PER_DEG_LAT, lng: origin.lng + v.x / metersPerDegLng }),
  }
}

export function dedupe(points: Vec[]): Vec[] {
  return points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y) > 0.01)
}

/** Polyligne parallèle à `distance` mètres (gauche > 0) ; angles raccordés en « onglet », plafonné pour éviter les pointes. */
export function offsetPolyline(points: Vec[], distance: number): Vec[] {
  const normals = points.slice(0, -1).map((p, i) => leftNormal(unit(sub(points[i + 1]!, p))))
  return points.map((p, i) => {
    const before = normals[i - 1] ?? normals[i]!
    const after = normals[i] ?? normals[i - 1]!
    const sum = add(before, after)
    const bisector = Math.hypot(sum.x, sum.y) > 1e-9 ? unit(sum) : after
    const miter = Math.min(1 / Math.max(bisector.x * after.x + bisector.y * after.y, 0.34), 3)
    return add(p, mul(bisector, distance * miter))
  })
}

/** Parcourt une polyligne tous les `spacing` mètres, en commençant à `start`. */
export function walk(points: Vec[], spacing: number, start: number, visit: (point: Vec, dir: Vec) => void): void {
  let next = start
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!
    const b = points[i + 1]!
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length === 0) continue
    const dir = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    while (next <= length) {
      visit(add(a, mul(dir, next)), dir)
      next += spacing
    }
    next -= length
  }
}

/* ============================================================
   3. FORMES À DESSINER (en latitude / longitude)
   ============================================================ */
export interface ProfileShape {
  kind: 'polygon' | 'line'
  points: LatLng[]
  fill?: string
  stroke?: string
  strokeWidthPx?: number
  dashPx?: [number, number]
}

export interface ProfileShapes {
  /** Sous le dessin principal (stationnement, piste, trottoir). */
  under: ProfileShape[]
  /** Au-dessus du dessin principal (terre-plein : il recouvre la chaussée). */
  over: ProfileShape[]
}

type VecShape = Omit<ProfileShape, 'points'> & { points: Vec[] }

const ARROW_SPACING_M = 12

function bandStyle(kind: BandKind, profile: RoadProfile): Pick<VecShape, 'fill' | 'stroke' | 'strokeWidthPx'> {
  switch (kind) {
    case 'median': return { fill: profile.medianGreen ? PROFILE_COLORS.medianGreen : PROFILE_COLORS.medianMineral, stroke: PROFILE_COLORS.curb, strokeWidthPx: 1 }
    case 'parking': return { fill: PROFILE_COLORS.parking }
    case 'cycle': return { fill: PROFILE_COLORS.cycle }
    case 'sidewalk': return { fill: PROFILE_COLORS.sidewalk, stroke: PROFILE_COLORS.curb, strokeWidthPx: 1 }
  }
}

/** Traits séparant les places (perpendiculaires, ou à 45° en épi). */
function stallLines(innerEdge: Vec[], sign: number, layout: ParkingLayout): VecShape[] {
  const { depth, spacing, slant } = PARKING[layout]
  const lines: VecShape[] = []
  walk(innerEdge, spacing, 0, (p, dir) => {
    const outward = mul(leftNormal(dir), sign)
    const end = add(add(p, mul(outward, depth)), mul(dir, depth * slant))
    lines.push({ kind: 'line', points: [p, end], stroke: PROFILE_COLORS.marking, strokeWidthPx: 1 })
  })
  return lines
}

/** Piste bidirectionnelle : ligne médiane en pointillés. Unidirectionnelle : flèches dans le sens de circulation. */
function cycleMarkings(center: Vec[], bidirectional: boolean, forward: boolean, laneWidth: number): VecShape[] {
  if (bidirectional) {
    return [{ kind: 'line', points: center, stroke: PROFILE_COLORS.marking, strokeWidthPx: 1, dashPx: [8, 8] }]
  }
  const arrows: VecShape[] = []
  const halfWidth = Math.min(0.45, laneWidth * 0.25)
  walk(center, ARROW_SPACING_M, ARROW_SPACING_M / 2, (p, axisDir) => {
    const dir = forward ? axisDir : mul(axisDir, -1)
    const side = leftNormal(dir)
    const base = add(p, mul(dir, -0.5))
    arrows.push({
      kind: 'polygon',
      fill: PROFILE_COLORS.marking,
      points: [add(p, mul(dir, 0.7)), add(base, mul(side, halfWidth)), add(base, mul(side, -halfWidth))],
    })
  })
  return arrows
}

export function buildRoadProfileShapes(el: DrawnElement): ProfileShapes {
  const shapes: ProfileShapes = { under: [], over: [] }
  const bands = layoutProfile(el)
  const origin = el.coords[0]
  if (bands.length === 0 || !origin) return shapes

  const frame = localFrame(origin)
  const axis = dedupe(el.coords.map(frame.toLocal))
  if (axis.length < 2) return shapes

  const profile = resolveProfile(el)
  const oneWay = (el.direction as string) === 'unidirectional'
  const emit = (target: ProfileShape[], list: VecShape[]): void => {
    for (const s of list) target.push({ ...s, points: s.points.map(frame.toLatLng) })
  }

  for (const band of bands) {
    const target = band.kind === 'median' ? shapes.over : shapes.under
    const inner = offsetPolyline(axis, band.inner)
    const outer = offsetPolyline(axis, band.outer)
    emit(target, [{ kind: 'polygon', points: [...inner, ...[...outer].reverse()], ...bandStyle(band.kind, profile) }])

    const sign = band.side === 'left' ? 1 : -1
    if (band.kind === 'parking') emit(target, stallLines(inner, sign, profile.parkingLayout))
    if (band.kind === 'cycle') {
      const center = offsetPolyline(axis, (band.inner + band.outer) / 2)
      // À droite du tracé on circule dans le sens du tracé ; à gauche, à contresens (sauf sens unique).
      const forward = band.side === 'right' || oneWay
      emit(target, cycleMarkings(center, profile.cycleKind === 'bi', forward, profile.cycleWidth))
    }
  }
  return shapes
}
