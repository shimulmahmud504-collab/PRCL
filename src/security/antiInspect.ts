let initialized = false;

export function initClientSecurityShield(): void {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  initialized = true;
}
