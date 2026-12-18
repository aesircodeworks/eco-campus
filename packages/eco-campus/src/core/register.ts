export type Frozen<T> = T extends (...args: never[]) => unknown
  ? T
  : { readonly [K in keyof T]: Frozen<T[K]> }

// Only for plain records and arrays owned by the model. Freeze shared coordinates once.
export function freezeData<T>(data: T): Frozen<T> {
  if (data && typeof data === 'object' && !Object.isFrozen(data)) {
    Object.freeze(data)
    for (const value of Object.values(data)) freezeData(value)
  }
  return data as Frozen<T>
}
