import type { FeatureCollection, Geometry } from 'geojson'
import type { MapElement } from '../render.ts'
import type { RoadProfile } from '../config/roadProfile.ts'
import type { JunctionProfile } from '../config/junction.ts'

/** Élément dessiné sur la carte : un MapElement + un identifiant unique. */
export interface DrawnElement extends MapElement, Partial<RoadProfile>, Partial<JunctionProfile> {
  id: number
}

/** Façon dont l'utilisateur dessine un outil. */
export type ToolMode = 'line' | 'polygon' | 'point' | 'twopoint' | 'edit' | 'branch'

/** Forme géométrique stockée dans le GeoJSON. */
export type GeometryKind = 'point' | 'line' | 'polygon'

export interface LatLng {
  lat: number
  lng: number
}

export interface ProjectView {
  center: LatLng
  zoom: number
}

/** Les 4 jauges du panneau d'impact (ticket 07). */
export interface Indicators {
  /** Score 0–100 (50 = neutre) pour la jauge. */
  freshness: number
  /** Surface « équivalente fraîcheur » brute, en m² (peut être négative). */
  freshnessRawM2: number
  /** Mètres linéaires de voies douces (pistes, chemins, zones piétonnes ramenées en ml). */
  softMobilityMeters: number
  treeCount: number
  budgetEuros: number
}

export type FeatureProperties = Record<string, unknown>

/**
 * Schéma JSON unique (ticket 01) : sauvegarde locale, export .geojson,
 * lien de partage et futur tableau de bord collectivités lisent tous ce format.
 */
export interface ProjetCreaStreet {
  schemaVersion: 1
  meta: {
    name: string
    createdAt: string
    updatedAt: string
    view: ProjectView
  }
  indicators: Indicators
  features: FeatureCollection<Geometry, FeatureProperties>
}
