/**
 * Client de l'API Géo (API Découpage administratif : Etalab / Insee), données ouvertes, sans clé.
 * Couvre la France métropolitaine, les DROM et les COM. Limite annoncée : 50 appels/s/IP.
 */
const COMMUNES_URL = 'https://geo.api.gouv.fr/communes'

export interface Commune {
  code: string
  nom: string
  population: number
  lat: number
  lng: number
}

interface RawCommune {
  code?: string
  nom?: string
  population?: number
  codeDepartement?: string
  /** Point GeoJSON : [longitude, latitude]. */
  centre?: { coordinates?: [number, number] }
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`API Géo : HTTP ${response.status}`)
  return (await response.json()) as T
}

/** Code du département de la commune située en (lat, lng) ; null en mer ou hors du territoire couvert. */
export async function fetchDepartmentAt(lat: number, lng: number, signal: AbortSignal): Promise<string | null> {
  const list = await getJson<RawCommune[]>(`${COMMUNES_URL}?lat=${lat}&lon=${lng}&fields=codeDepartement`, signal)
  return list[0]?.codeDepartement ?? null
}

/** Toutes les communes d'un département (quelques centaines au plus), avec leur centre et leur population. */
export async function fetchDepartmentCommunes(code: string, signal: AbortSignal): Promise<Commune[]> {
  const url = `${COMMUNES_URL}?codeDepartement=${encodeURIComponent(code)}&fields=code,nom,population,centre`
  const list = await getJson<RawCommune[]>(url, signal)
  const communes: Commune[] = []
  for (const raw of list) {
    const coords = raw.centre?.coordinates
    if (!raw.nom || !coords) continue
    communes.push({ code: raw.code ?? raw.nom, nom: raw.nom, population: raw.population ?? 0, lng: coords[0], lat: coords[1] })
  }
  return communes
}
