import type { GeometryKind } from '../types/creastreet.ts'

/** Types dont la géométrie est un point unique. */
export const POINT_TYPES: readonly string[] = [
  'arbre', 'feu_tricolore', 'feu_clignotant', 'rond_point',
  'entree_metro', 'eclairage_public', 'fontaine', 'carrefour',
]
/** Types dont la géométrie est un polygone. */
export const POLYGON_TYPES: readonly string[] = [
  'espace_vert', 'massif', 'hachures', 'eau', 'zone_pietonne', 'chaussee', 'batiment',
]

export function geometryKind(type: string): GeometryKind {
  if (POINT_TYPES.includes(type)) return 'point'
  if (POLYGON_TYPES.includes(type)) return 'polygon'
  return 'line' // routes, pistes, marquages, objets « 2 points »…
}
