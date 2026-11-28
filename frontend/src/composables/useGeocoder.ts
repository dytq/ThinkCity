import { ref, watch } from 'vue'
import { NOMINATIM_URL, SEARCH_DEBOUNCE_MS, SEARCH_MIN_CHARS } from '../config/constants.ts'
import { debounce } from '../utils/debounce.ts'

export interface GeocodeResult {
  id: number
  label: string
  lat: number
  lng: number
}

interface NominatimItem { place_id: number; display_name: string; lat: string; lon: string }

/** Autocomplétion d'adresses via Nominatim (OpenStreetMap), limitée à la France. */
export function useGeocoder() {
  const query = ref('')
  const results = ref<GeocodeResult[]>([])
  const loading = ref(false)
  const error = ref(false)
  let controller: AbortController | null = null

  async function fetchResults(text: string): Promise<void> {
    controller?.abort() // seule la dernière frappe compte
    controller = new AbortController()
    loading.value = true
    error.value = false
    try {
      const params = new URLSearchParams({
        q: text, format: 'jsonv2', countrycodes: 'fr', limit: '5', 'accept-language': 'fr',
      })
      const response = await fetch(`${NOMINATIM_URL}?${params}`, { signal: controller.signal })
      if (!response.ok) throw new Error(String(response.status))
      const items: NominatimItem[] = await response.json()
      results.value = items.map(i => ({ id: i.place_id, label: i.display_name, lat: Number(i.lat), lng: Number(i.lon) }))
      loading.value = false
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // remplacée par une requête plus récente
      results.value = []
      error.value = true
      loading.value = false
    }
  }

  const debouncedFetch = debounce(fetchResults, SEARCH_DEBOUNCE_MS)

  watch(query, (text) => {
    const trimmed = text.trim()
    if (trimmed.length < SEARCH_MIN_CHARS) {
      debouncedFetch.cancel()
      controller?.abort()
      results.value = []
      loading.value = false
      return
    }
    debouncedFetch(trimmed)
  })

  function clearResults(): void {
    debouncedFetch.cancel()
    results.value = []
  }

  return { query, results, loading, error, clearResults }
}
