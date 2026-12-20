import { useReducer } from 'react'

/** Force a render after mutating a plain engine object held in a ref. */
export function useRerender(): () => void {
  const [, bump] = useReducer((n: number) => n + 1, 0)
  return bump as () => void
}
