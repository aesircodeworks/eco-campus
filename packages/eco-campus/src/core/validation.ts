export function assertStep(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0)
    throw new RangeError('Expected non-negative seconds')
}

export function assertXY(x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y))
    throw new RangeError('Expected finite coordinates')
}
