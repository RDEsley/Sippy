/**
 * Keeping out of the user's way: while they type, the pet must not stand
 * over the window they're typing in (a chat box sits right where it walks).
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where the pet (`pet`, its feet at `petX`) should walk to get out of
 * `field`: just past its nearest side, inside `room`. Null when it isn't in
 * the way, or when there's no room on either side.
 */
export function escapeX(pet: Box, field: Box, petX: number, room: { left: number; right: number }): number | null {
  const inTheWay =
    pet.x < field.x + field.width &&
    pet.x + pet.width > field.x &&
    pet.y < field.y + field.height &&
    pet.y + pet.height > field.y;
  if (!inTheWay) return null;
  const clearance = pet.width / 2 + 12;
  const spots = [field.x - clearance, field.x + field.width + clearance].filter(
    (x) => x >= room.left && x <= room.right,
  );
  if (spots.length === 0) return null;
  return spots.reduce((best, x) => (Math.abs(x - petX) < Math.abs(best - petX) ? x : best));
}
