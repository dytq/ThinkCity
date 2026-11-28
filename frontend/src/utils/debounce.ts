export interface Debounced<A extends unknown[]> {
  (...args: A): void
  cancel(): void
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, delayMs: number): Debounced<A> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const wrapped = ((...args: A) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delayMs)
  }) as Debounced<A>
  wrapped.cancel = () => clearTimeout(timer)
  return wrapped
}
