// With the ES2023 compile target, every property declared on a DTO class
// exists on the instance ValidationPipe builds — set to undefined when the
// client didn't send it. Spreading or Object.assign-ing such a DTO onto an
// entity would overwrite real values with undefined, so strip those keys
// first.
export function omitUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}
