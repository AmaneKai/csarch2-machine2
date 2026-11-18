/** Explicit success/failure outcome for expected boundary and domain errors. */
export type Result<Value> = { ok: true; value: Value } | { ok: false; error: string }

/** Wraps a valid value in a successful Result. */
export function succeed<Value>(value: Value): Result<Value> {
  return { ok: true, value }
}

/** Wraps a human-readable error message in a failed Result. */
export function fail<Value>(error: string): Result<Value> {
  return { ok: false, error }
}
