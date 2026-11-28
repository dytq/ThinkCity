import { ref } from 'vue'

export function useToast(durationMs = 2500) {
  const message = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  function show(text: string): void {
    message.value = text
    clearTimeout(timer)
    timer = setTimeout(() => { message.value = '' }, durationMs)
  }
  return { message, show }
}
