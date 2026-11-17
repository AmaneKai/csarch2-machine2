export type Result<Value> = { ok: true; value: Value } | { ok: false; error: string }

export function succeed<Value>(value: Value): Result<Value> {
  return { ok: true, value }
}

export function fail<Value>(error: string): Result<Value> {
  return { ok: false, error }
}
