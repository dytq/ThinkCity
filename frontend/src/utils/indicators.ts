import type { DrawnElement, Indicators } from '../types/creastreet.ts'
import { geometryKind } from '../config/elementKinds.ts'
import { lengthMeters, surfaceM2 } from './measure.ts'
import {
  FRESHNESS_COEFF, FRESHNESS_FULL_SCALE_M2, PEDESTRIAN_ZONE_EQUIV_WIDTH_M,
  SOFT_MOBILITY_TYPES, UNIT_COST,
} from '../config/constants.ts'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Fonction pure (facile à tester) : éléments dessinés → 4 indicateurs. */
export function computeIndicators(elements: readonly DrawnElement[]): Indicators {
  let freshnessRawM2 = 0
  let softMobilityMeters = 0
  let treeCount = 0
  let budgetEuros = 0

  for (const el of elements) {
    const surface = surfaceM2(el)

    freshnessRawM2 += surface * (FRESHNESS_COEFF[el.type] ?? 0)

    if (SOFT_MOBILITY_TYPES.includes(el.type)) {
      softMobilityMeters += geometryKind(el.type) === 'line'
        ? lengthMeters(el.coords)
        : surface / PEDESTRIAN_ZONE_EQUIV_WIDTH_M
    }

    if (el.type === 'arbre') treeCount++

    const cost = UNIT_COST[el.type]
    if (cost) budgetEuros += cost.per === 'unit' ? cost.euros : cost.euros * surface
  }

  return {
    freshness: clamp(50 + (freshnessRawM2 / FRESHNESS_FULL_SCALE_M2) * 50, 0, 100),
    freshnessRawM2,
    softMobilityMeters,
    treeCount,
    budgetEuros,
  }
}
