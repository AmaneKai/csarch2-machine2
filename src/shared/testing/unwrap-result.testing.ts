import type { Result } from '../lib/result'

export function unwrapResult<Value>(result: Result<Value>): Value {
  if (!result.ok) throw new Error(`Expected success but got error: ${result.error}`)
  return result.value
}

export function errorOf<Value>(result: Result<Value>): string {
  if (result.ok) throw new Error('Expected an error but got success')
  return result.error
}
