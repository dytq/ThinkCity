import { onBeforeUnmount, ref } from 'vue'
import { MOBILE_BREAKPOINT_PX } from '../config/constants.ts'

export function useIsNarrowScreen() {
  const query = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX - 1}px)`)
  const isNarrow = ref(query.matches)
  const update = (e: MediaQueryListEvent) => { isNarrow.value = e.matches }
  query.addEventListener('change', update)
  onBeforeUnmount(() => query.removeEventListener('change', update))
  return isNarrow
}
