import LZString from 'lz-string'
import type { ProjetCreaStreet } from '../types/creastreet.ts'
import { SHARE_HASH_PARAM } from '../config/constants.ts'

/** Lien partageable : tout le projet, compressé, dans le hash (aucun serveur). */
export function buildShareUrl(project: ProjetCreaStreet): string {
  const { indicators: _recomputed, ...light } = project // les indicateurs se recalculent à l'ouverture
  const packed = LZString.compressToEncodedURIComponent(JSON.stringify(light))
  return `${location.origin}${location.pathname}#${SHARE_HASH_PARAM}=${packed}`
}

/** Lit un projet depuis `#p=…` ; null s'il n'y en a pas ou s'il est illisible. */
export function readSharedProject(): unknown | null {
  const prefix = `#${SHARE_HASH_PARAM}=`
  if (!location.hash.startsWith(prefix)) return null
  try {
    const json = LZString.decompressFromEncodedURIComponent(location.hash.slice(prefix.length))
    return json ? JSON.parse(json) : null
  } catch {
    return null
  }
}

export const clearShareHash = (): void =>
  history.replaceState(null, '', location.pathname + location.search)
