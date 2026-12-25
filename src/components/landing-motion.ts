export const BELT_SPACING = 1.9;
export function nextBeltPosition(positions: number[], extent: number) {
  return Math.max(extent + 1.2, ...positions.map(x => x + BELT_SPACING));
}
