export const chunkFixture = 'fe001-v3';

export function fixtureLine(index: number): string {
  return `chunk-${index}@${String(index).padStart(13, '0')}\n`;
}

export function fixtureBody(count: number): string {
  return Array.from({ length: count }, (_, index) => fixtureLine(index + 1)).join('') + 'done\n';
}
