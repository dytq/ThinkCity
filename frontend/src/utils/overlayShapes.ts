import type { DrawnElement } from '../types/creastreet.ts'
import { buildJunctionShapes, isJunction } from './junction.ts'
import { buildRoadProfileShapes } from './roadProfile.ts'
import type { ProfileShapes } from './roadProfile.ts'

/** Formes dessinées par les calques superposés : bandes d'une route, ou carrefour. */
export function buildOverlayShapes(el: DrawnElement): ProfileShapes {
  return isJunction(el) ? buildJunctionShapes(el) : buildRoadProfileShapes(el)
}
