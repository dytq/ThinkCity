import type { CycleKind } from './roadProfile.ts'

/**
 * Propriétés d'un carrefour, stockées sur l'élément (donc sauvegardées / exportées / partagées).
 * Réutilise aussi `width` (largeur des branches), `cycleKind` et `cycleWidth` déjà portés par DrawnElement.
 * « Haut / droite / bas / gauche » sont les directions AVANT rotation.
 */
export interface JunctionProfile {
  junctionNorth: boolean
  junctionEast: boolean
  junctionSouth: boolean
  junctionWest: boolean
  junctionArmLength: number
  /** Rayon des bordures arrondies entre deux branches voisines (m). */
  junctionCornerRadius: number
  /** Degrés, dans le sens horaire (0 = branche « haut » vers le nord). */
  junctionRotation: number
  junctionCrosswalks: boolean
  junctionCrosswalkWidth: number
  junctionCycle: boolean
}

export type ResolvedJunction = JunctionProfile & { width: number; cycleKind: CycleKind; cycleWidth: number }

export const DEFAULT_JUNCTION: ResolvedJunction = {
  junctionNorth: true,
  junctionEast: true,
  junctionSouth: true,
  junctionWest: true,
  junctionArmLength: 15,
  junctionCornerRadius: 4,
  junctionRotation: 0,
  junctionCrosswalks: true,
  junctionCrosswalkWidth: 3,
  junctionCycle: false,
  width: 6,
  cycleKind: 'uni',
  cycleWidth: 2,
}

export const JUNCTION_COLORS = {
  asphalt: '#2c2c2c',
  curb: '#8d877a',
  cycle: '#3c8a3c',
  marking: '#ffffff',
} as const
