import type { ElementType } from '../render.ts'
import type { DrawnElement } from '../types/creastreet.ts'
import { DEFAULT_JUNCTION, JUNCTION_COLORS } from '../config/junction.ts'
import type { ResolvedJunction } from '../config/junction.ts'
import { add, dedupe, localFrame, mul, offsetPolyline, walk } from './roadProfile.ts'
import type { ProfileShape, ProfileShapes, Vec } from './roadProfile.ts'

/**
 * Type d'élément « carrefour ». ElementType (render.ts) ne le connaît pas : le moteur de dessin principal
 * n'en reçoit donc jamais (voir EditorView), et le carrefour est dessiné par useRoadProfileLayers.
 */
export const JUNCTION_TYPE = 'carrefour' as unknown as ElementType

export const isJunction = (el: { type: string } | null | undefined): boolean => el?.type === (JUNCTION_TYPE as string)

/** Complète les propriétés absentes avec les valeurs par défaut. */
export function resolveJunction(el: DrawnElement): ResolvedJunction {
  const junction: ResolvedJunction = { ...DEFAULT_JUNCTION }
  for (const key of Object.keys(DEFAULT_JUNCTION)) {
    const value = (el as unknown as Record<string, unknown>)[key]
    if (value !== undefined) (junction as unknown as Record<string, unknown>)[key] = value
  }
  return junction
}

/** Mètres par pixel à une latitude et un zoom donnés (tuiles de 256 px). */
export const metersPerPixelAt = (lat: number, zoom: number): number =>
  (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom

/** Rayon approximatif du carrefour, utilisé pour le sélectionner en cliquant dessus. */
export function junctionExtentMeters(el: DrawnElement): number {
  const j = resolveJunction(el)
  return j.width / 2 + j.junctionArmLength + (j.junctionCycle ? j.cycleWidth : 0)
}

/* ============================================================
   1. GÉOMÉTRIE (repère local en mètres : x = est, y = nord, avant rotation)
   ============================================================ */
const ARM_DIRECTIONS: readonly { key: 'junctionNorth' | 'junctionEast' | 'junctionSouth' | 'junctionWest'; dir: Vec }[] = [
  { key: 'junctionNorth', dir: { x: 0, y: 1 } },
  { key: 'junctionEast', dir: { x: 1, y: 0 } },
  { key: 'junctionSouth', dir: { x: 0, y: -1 } },
  { key: 'junctionWest', dir: { x: -1, y: 0 } },
]

interface Arm {
  /** 0 = haut, 1 = droite, 2 = bas, 3 = gauche (sens horaire). */
  index: number
  dir: Vec
  leftFar: Vec
  rightFar: Vec
}

interface JunctionGeometry {
  /** Contour de la chaussée, dans le sens horaire (l'extérieur est à gauche du sens de parcours). */
  outline: Vec[]
  /** Tronçons du contour entre deux bouts de branches : c'est là que courent les pistes cyclables. */
  runs: Vec[][]
  arms: Arm[]
  half: number
  radius: number
}

/** Arc de cercle arrondissant le coin concave entre deux branches voisines. */
function fillet(corner: Vec, dirA: Vec, dirB: Vec, radius: number): Vec[] {
  const center = add(corner, mul(add(dirA, dirB), radius))
  const start = add(corner, mul(dirA, radius))
  const end = add(corner, mul(dirB, radius))
  const startAngle = Math.atan2(start.y - center.y, start.x - center.x)
  let delta = Math.atan2(end.y - center.y, end.x - center.x) - startAngle
  while (delta > Math.PI) delta -= 2 * Math.PI
  while (delta < -Math.PI) delta += 2 * Math.PI
  const steps = 10
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = startAngle + (delta * i) / steps
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
  })
}

function junctionGeometry(j: ResolvedJunction): JunctionGeometry {
  const half = j.width / 2
  const length = j.junctionArmLength
  const radius = Math.min(j.junctionCornerRadius, length * 0.8)
  // Coins du carré central, dans le sens horaire : haut-droite, bas-droite, bas-gauche, haut-gauche.
  const corners: Vec[] = [{ x: half, y: half }, { x: half, y: -half }, { x: -half, y: -half }, { x: -half, y: half }]

  const arms: Arm[] = []
  ARM_DIRECTIONS.forEach(({ key, dir }, index) => {
    if (!j[key]) return
    const right = { x: dir.y, y: -dir.x }
    const left = { x: -dir.y, y: dir.x }
    const far = mul(dir, half + length)
    arms.push({ index, dir, leftFar: add(far, mul(left, half)), rightFar: add(far, mul(right, half)) })
  })
  if (arms.length === 0) return { outline: corners, runs: [], arms, half, radius }

  /** Chemin entre le bord droit de la branche `a` et le bord gauche de la branche suivante `b`. */
  const connection = (a: Arm, b: Arm): Vec[] => {
    const from = a.index
    const to = (b.index + 3) % 4
    const steps = (to - from + 4) % 4
    if (steps === 0) {
      // Branches voisines : le coin est concave, on l'arrondit.
      return radius > 0 ? fillet(corners[from]!, a.dir, b.dir, radius) : [corners[from]!]
    }
    return Array.from({ length: steps + 1 }, (_, k) => corners[(from + k) % 4]!)
  }

  const outline: Vec[] = []
  const runs: Vec[][] = []
  arms.forEach((arm, i) => {
    const next = arms[(i + 1) % arms.length]!
    const link = connection(arm, next)
    outline.push(arm.leftFar, arm.rightFar, ...link)
    runs.push([arm.rightFar, ...link, next.leftFar])
  })
  return { outline, runs, arms, half, radius }
}

const polygonArea = (points: Vec[]): number => {
  let sum = 0
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!
    sum += p.x * q.y - q.x * p.y
  })
  return Math.abs(sum) / 2
}

const polylineLength = (points: Vec[]): number =>
  points.reduce((total, p, i) => (i === 0 ? 0 : total + Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y)), 0)

/** Surfaces et longueurs utiles au calcul d'impact (fraîcheur, mobilité douce, budget). */
export function junctionImpact(el: DrawnElement): { asphaltM2: number; cycleM2: number; cycleLengthM: number } {
  const j = resolveJunction(el)
  const geometry = junctionGeometry(j)
  const cycleLengthM = j.junctionCycle ? geometry.runs.reduce((sum, run) => sum + polylineLength(run), 0) : 0
  return { asphaltM2: polygonArea(geometry.outline), cycleM2: cycleLengthM * j.cycleWidth, cycleLengthM }
}

/* ============================================================
   2. FORMES À DESSINER
   ============================================================ */
type VecShape = Omit<ProfileShape, 'points'> & { points: Vec[] }

const rotateClockwise = (v: Vec, degrees: number): Vec => {
  const a = (degrees * Math.PI) / 180
  return { x: v.x * Math.cos(a) + v.y * Math.sin(a), y: -v.x * Math.sin(a) + v.y * Math.cos(a) }
}

/** Petit triangle indiquant un sens. */
function arrow(position: Vec, dir: Vec, halfWidth: number): VecShape {
  const side = { x: -dir.y, y: dir.x }
  const base = add(position, mul(dir, -0.5))
  return {
    kind: 'polygon',
    fill: JUNCTION_COLORS.marking,
    points: [add(position, mul(dir, 0.7)), add(base, mul(side, halfWidth)), add(base, mul(side, -halfWidth))],
  }
}

/** Piste cyclable le long d'un tronçon du contour, avec ses flèches (ou sa ligne médiane si double sens). */
function cycleTrack(run: Vec[], j: ResolvedJunction): VecShape[] {
  const edge = dedupe(run)
  if (edge.length < 2) return []
  const outer = offsetPolyline(edge, j.cycleWidth) // à gauche du contour horaire = vers l'extérieur
  const shapes: VecShape[] = [{ kind: 'polygon', points: [...edge, ...[...outer].reverse()], fill: JUNCTION_COLORS.cycle, stroke: JUNCTION_COLORS.curb, strokeWidthPx: 1 }]
  const middle = offsetPolyline(edge, j.cycleWidth / 2)
  if (j.cycleKind === 'bi') {
    shapes.push({ kind: 'line', points: middle, stroke: JUNCTION_COLORS.marking, strokeWidthPx: 1, dashPx: [8, 8] })
  } else {
    // On roule à droite : le sens est l'inverse du contour horaire (sens inverse des aiguilles d'une montre).
    walk(middle, 8, 4, (p, dir) => { shapes.push(arrow(p, mul(dir, -1), Math.min(0.45, j.cycleWidth * 0.25))) })
  }
  return shapes
}

/** Traversées d'une branche : traversée cyclable (côté carrefour) puis passage piéton juste après. */
function crossings(arm: Arm, j: ResolvedJunction, half: number, radius: number): VecShape[] {
  const shapes: VecShape[] = []
  const point = (u: number, v: number): Vec => ({ x: arm.dir.x * u - arm.dir.y * v, y: arm.dir.y * u + arm.dir.x * v })
  const start = half + radius + 0.5 // après la zone arrondie : la branche y a sa largeur normale
  const cycle = j.cycleWidth
  let pedestrianStart = start

  if (j.junctionCycle) {
    const reach = half + cycle // la traversée relie les pistes de part et d'autre de la branche
    shapes.push({ kind: 'polygon', fill: JUNCTION_COLORS.cycle, points: [point(start, -reach), point(start + cycle, -reach), point(start + cycle, reach), point(start, reach)] })
    for (const u of [start, start + cycle]) {
      shapes.push({ kind: 'line', points: [point(u, -half), point(u, half)], stroke: JUNCTION_COLORS.marking, strokeWidthPx: 1, dashPx: [6, 6] })
    }
    pedestrianStart = start + cycle + 0.3
  }

  if (j.junctionCrosswalks) {
    const bar = 0.5
    for (let v = -half + 0.3; v + bar <= half - 0.3 + 1e-9; v += 2 * bar) {
      const u0 = pedestrianStart
      const u1 = pedestrianStart + j.junctionCrosswalkWidth
      shapes.push({ kind: 'polygon', fill: JUNCTION_COLORS.marking, points: [point(u0, v), point(u1, v), point(u1, v + bar), point(u0, v + bar)] })
    }
  }
  return shapes
}

export function buildJunctionShapes(el: DrawnElement): ProfileShapes {
  const shapes: ProfileShapes = { under: [], over: [] }
  const origin = el.coords[0]
  if (!origin) return shapes

  const j = resolveJunction(el)
  const geometry = junctionGeometry(j)
  const frame = localFrame(origin)
  // Le carrefour recouvre les routes qui y arrivent : il est dessiné au-dessus du dessin principal.
  const emit = (list: VecShape[]): void => {
    for (const s of list) shapes.over.push({ ...s, points: s.points.map(p => frame.toLatLng(rotateClockwise(p, j.junctionRotation))) })
  }

  emit([{ kind: 'polygon', points: geometry.outline, fill: JUNCTION_COLORS.asphalt, stroke: JUNCTION_COLORS.curb, strokeWidthPx: 1 }])
  if (j.junctionCycle) for (const run of geometry.runs) emit(cycleTrack(run, j))
  if (j.junctionCycle || j.junctionCrosswalks) for (const arm of geometry.arms) emit(crossings(arm, j, geometry.half, geometry.radius))
  return shapes
}
