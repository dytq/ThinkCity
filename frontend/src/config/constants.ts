import type { ElementType } from '../render.ts'

/* ── Recherche d'adresse (ticket 02) ── */
export const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
export const SEARCH_DEBOUNCE_MS = 300
export const SEARCH_MIN_CHARS = 3
export const SEARCH_FLY_ZOOM = 17

/* ── Responsive (ticket 03) ── */
export const MOBILE_BREAKPOINT_PX = 768

/* ── Historique (ticket 06) ── */
export const HISTORY_LIMIT = 100
/** Les modifications d'un même champ en moins de 600 ms forment une seule étape d'annulation. */
export const HISTORY_COALESCE_MS = 600

/* ── Persistance (ticket 08) ── */
export const STORAGE_KEY = 'creastreet:project:v1'
export const SHARE_HASH_PARAM = 'p'
export const AUTOSAVE_DEBOUNCE_MS = 400
export const SHARE_URL_WARN_LENGTH = 8000

/* ── Onboarding (ticket 09) ── */
export const TUTORIAL_SEEN_KEY = 'creastreet:tutorial-seen'
export const FEEDBACK_URL: string = import.meta.env.VITE_FEEDBACK_URL ?? '#'

/* ── Moteur d'impact (ticket 07) ──
   Chaque coefficient s'applique à la surface de l'élément en m².
   > 0 : rafraîchit  |  < 0 : îlot de chaleur. Valeurs fictives, à affiner. */
export const FRESHNESS_COEFF: Partial<Record<ElementType, number>> = {
  espace_vert: 1,
  massif: 1,
  eau: 0.8,
  arbre: 1.5, // surface = houppier (π·r²) ; 1,5 = bonus d'ombrage
  fontaine: 0.8,
  zone_pietonne: -0.2,
  chemin_pieton: -0.2,
  route: -1,
  chaussee: -1,
  rond_point: -1,
  piste_cyclable: -0.6,
  voie_bus: -1,
}

/** La jauge sature à ±2 000 m² équivalents. */
export const FRESHNESS_FULL_SCALE_M2 = 2000

/** Types comptés dans l'indice de mobilité douce. */
export const SOFT_MOBILITY_TYPES: readonly ElementType[] = [
  'piste_cyclable', 'bande_cyclable', 'rue_cyclable', 'chemin_pieton', 'zone_pietonne',
]
/** Une zone piétonne (m²) est ramenée en mètres linéaires en la divisant par cette largeur. */
export const PEDESTRIAN_ZONE_EQUIV_WIDTH_M = 4

/* ── Profil de route : coefficients par m² de bande (valeurs fictives) ── */
export const PROFILE_FRESHNESS_COEFF = {
  medianGreen: 1,
  medianMineral: -0.2,
  parking: -0.6,
  cycle: -0.6,
  sidewalk: -0.2,
} as const

export const PROFILE_COST_PER_M2 = {
  median: 60,
  parking: 70,
  cycle: 120,
  sidewalk: 90,
} as const

export interface UnitCost {
  per: 'm2' | 'unit'
  euros: number
}
/** Barème fictif en €. Un type absent du barème coûte 0 €. */
export const UNIT_COST: Partial<Record<ElementType, UnitCost>> = {
  route: { per: 'm2', euros: 60 },
  chaussee: { per: 'm2', euros: 60 },
  rond_point: { per: 'm2', euros: 60 },
  piste_cyclable: { per: 'm2', euros: 120 },
  chemin_pieton: { per: 'm2', euros: 90 },
  zone_pietonne: { per: 'm2', euros: 110 },
  voie_bus: { per: 'm2', euros: 80 },
  espace_vert: { per: 'm2', euros: 40 },
  massif: { per: 'm2', euros: 50 },
  eau: { per: 'm2', euros: 150 },
  arbre: { per: 'unit', euros: 800 },
  banc_public: { per: 'unit', euros: 600 },
  eclairage_public: { per: 'unit', euros: 3500 },
  parking_velo: { per: 'unit', euros: 400 },
  fontaine: { per: 'unit', euros: 15000 },
  feu_tricolore: { per: 'unit', euros: 25000 },
}
