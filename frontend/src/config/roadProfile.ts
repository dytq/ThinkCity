/** Profil en travers d'une route : bandes ajoutées de part et d'autre de la chaussée. */
export type Side = 'none' | 'left' | 'right' | 'both'
export type CycleKind = 'uni' | 'bi'
export type ParkingLayout = 'creneau' | 'epi' | 'bataille'

/**
 * Propriétés stockées directement sur l'élément « route » (donc sauvegardées,
 * exportées en GeoJSON et partagées sans rien changer d'autre).
 * « left » / « right » : à gauche / à droite du sens de tracé de la route.
 */
export interface RoadProfile {
  /** 0 = pas de terre-plein. Dessiné AU CENTRE de la largeur de route (il n'élargit pas la route). */
  medianWidth: number
  medianGreen: boolean
  cycleSide: Side
  /** uni : une piste par côté, dans le sens de la circulation ; bi : piste à double sens. */
  cycleKind: CycleKind
  cycleWidth: number
  parkingSide: Side
  parkingLayout: ParkingLayout
  sidewalkSide: Side
  sidewalkWidth: number
}

export const DEFAULT_ROAD_PROFILE: RoadProfile = {
  medianWidth: 0,
  medianGreen: true,
  cycleSide: 'none',
  cycleKind: 'uni',
  cycleWidth: 2,
  parkingSide: 'none',
  parkingLayout: 'creneau',
  sidewalkSide: 'none',
  sidewalkWidth: 2,
}

/** depth : profondeur de la bande (m) ; spacing : écart entre les traits de places ; slant : inclinaison (1 = 45°). */
export const PARKING: Record<ParkingLayout, { depth: number; spacing: number; slant: number }> = {
  creneau: { depth: 2.2, spacing: 5.5, slant: 0 },
  epi: { depth: 4.5, spacing: 3, slant: 1 },
  bataille: { depth: 5, spacing: 2.5, slant: 0 },
}

export const PROFILE_COLORS = {
  medianGreen: '#4a7c3a',
  medianMineral: '#9a948a',
  parking: '#3a3a3a',
  cycle: '#3c8a3c',
  sidewalk: '#b9b2a3',
  curb: '#8d877a',
  marking: '#ffffff',
} as const
