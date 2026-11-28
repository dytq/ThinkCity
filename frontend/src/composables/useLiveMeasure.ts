import { ref } from 'vue'

/** État de l'infobulle de mesure qui suit le curseur (ticket 05). */
export function useLiveMeasure() {
  const label = ref('')
  const x = ref(0)
  const y = ref(0)

  function show(text: string, point: { x: number; y: number }): void {
    label.value = text
    x.value = point.x
    y.value = point.y
  }
  const hide = (): void => { label.value = '' }

  return { label, x, y, show, hide }
}
