import type { DrawnElement, Indicators } from '../types/creastreet.ts'
import { geometryKind } from '../config/elementKinds.ts'
import { lengthMeters, surfaceM2 } from './measure.ts'
import { layoutProfile, resolveProfile } from './roadProfile.ts'
import { isJunction, junctionImpact } from './junction.ts'
import {
  FRESHNESS_COEFF, FRESHNESS_FULL_SCALE_M2, PEDESTRIAN_ZONE_EQUIV_WIDTH_M,
  PROFILE_COST_PER_M2, PROFILE_FRESHNESS_COEFF,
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

    /* Carrefour : chaussée comptée comme une route, pistes cyclables comme celles des routes */
    if (isJunction(el)) {
      const impact = junctionImpact(el)
      freshnessRawM2 += impact.asphaltM2 * (FRESHNESS_COEFF.route ?? 0) + impact.cycleM2 * PROFILE_FRESHNESS_COEFF.cycle
      budgetEuros += impact.asphaltM2 * (UNIT_COST.route?.euros ?? 0) + impact.cycleM2 * PROFILE_COST_PER_M2.cycle
      softMobilityMeters += impact.cycleLengthM
    }

    /* Bandes du profil de route (terre-plein, stationnement, piste, trottoir) */
    const bands = layoutProfile(el)
    if (bands.length > 0) {
      const routeLength = lengthMeters(el.coords)
      const profile = resolveProfile(el)
      const routeFreshness = FRESHNESS_COEFF.route ?? 0
      const routeCostPerM2 = UNIT_COST.route?.euros ?? 0

      for (const band of bands) {
        const area = routeLength * Math.abs(band.outer - band.inner)
        if (band.kind === 'median') {
          // Le terre-plein REMPLACE de l'enrobé déjà compté dans la surface de la route.
          const coeff = profile.medianGreen ? PROFILE_FRESHNESS_COEFF.medianGreen : PROFILE_FRESHNESS_COEFF.medianMineral
          freshnessRawM2 += area * (coeff - routeFreshness)
          budgetEuros += area * (PROFILE_COST_PER_M2.median - routeCostPerM2)
        } else {
          freshnessRawM2 += area * PROFILE_FRESHNESS_COEFF[band.kind]
          budgetEuros += area * PROFILE_COST_PER_M2[band.kind]
          if (band.kind === 'cycle' || band.kind === 'sidewalk') softMobilityMeters += routeLength
        }
      }
    }
  }

  return {
    freshness: clamp(50 + (freshnessRawM2 / FRESHNESS_FULL_SCALE_M2) * 50, 0, 100),
    freshnessRawM2,
    softMobilityMeters,
    treeCount,
    budgetEuros,
  }
}
