// Contract: exact opaque ASCII material from the current candidate challenge.
export function isPairingMaterial(value: unknown): value is string {
  return typeof value === 'string' && value.length === 192 && /^[A-Za-z0-9_-]{192}$/.test(value);
}

export const onsiteWindowMs = 30_000;
