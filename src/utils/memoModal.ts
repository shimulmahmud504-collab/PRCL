export function areModalPropsEqual<T extends { isOpen: boolean }>(
  prev: Readonly<T>,
  next: Readonly<T>
): boolean {
  if (!prev.isOpen && !next.isOpen) return true;
  if (prev.isOpen !== next.isOpen) return false;
  const keys = Object.keys(next) as Array<keyof T>;
  if (keys.length !== Object.keys(prev).length) return false;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!Object.is(prev[k], next[k])) return false;
  }
  return true;
}
